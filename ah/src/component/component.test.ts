/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "./_generated/api.js";
import { asciiOf, hostIn } from "./names.js";
import schema from "./schema.js";
import { daysLeft, warnDays, warningFor } from "./warnings.js";

const modules = import.meta.glob("./**/*.*s");
const DAY = 86_400_000;
const START = Date.parse("2027-01-10T09:00:00Z");
const on = (days: number) => new Date(START + days * DAY).toISOString();
const day = (days: number) => on(days).slice(0, 10);

const answered = (days: number | null, states = ["active"]) => ({
  objectClassName: "domain",
  status: states,
  events: [{ eventAction: "registration", eventDate: "2020-01-01T00:00:00Z" }, ...(days === null ? [] : [{ eventAction: "expiration", eventDate: on(days) }])],
  entities: [{ roles: ["technical"] }, { roles: ["registrar"], vcardArray: ["vcard", [["version", {}, "text", "4.0"], ["fn", {}, "text", "Example Registrar"]]] }],
});

let answers: Record<string, unknown>;
let calls: string[];

beforeEach(() => {
  vi.useFakeTimers({ now: START });
  calls = [];
  answers = {
    "https://data.iana.org/rdap/dns.json": {
      services: [
        [["com"], ["http://old.test/", "https://rdap.test/com"]],
        [["uk"], ["https://rdap.test/uk/"]],
        [["org"], ["https://down.test/"]],
        [["xn--ngbc5azd"], ["https://rdap.test/shabaka/"]],
      ],
    },
  };
  vi.stubGlobal("fetch", async (url: string, { headers }: { headers: Record<string, string> }) => {
    calls.push(url);
    expect(headers["User-Agent"]).toMatch(/^convex-domain-expiry/);
    if (url in answers) return Response.json(answers[url]);
    if (url.startsWith("https://down.test/")) throw new TypeError("fetch failed");
    return new Response("{}", { status: 404 });
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const setup = () => {
  const t = convexTest(schema, modules);
  const settle = () => t.finishAllScheduledFunctions(vi.runAllTimers);
  return {
    t,
    settle,
    watch: (name: string, owner = "") => t.mutation(api.domains.watch, { name, owner }),
    list: (owner = "", limit = 100) => t.query(api.domains.list, { owner, limit }),
    get: (name: string, owner = "") => t.query(api.domains.get, { name, owner }),
  };
};

test("a watched name is read at once and shown", async () => {
  answers["https://rdap.test/com/domain/example.com"] = answered(200);
  const { watch, settle, get } = setup();
  expect(await watch("https://Shop.Example.com/x?y")).toMatchObject({ name: "shop.example.com", status: "checking", checkedAt: null });
  await settle();
  expect(await get("shop.example.com")).toEqual({
    name: "shop.example.com",
    owner: "",
    domain: "example.com",
    status: "ok",
    expiresOn: day(200),
    registrar: "Example Registrar",
    checkedAt: expect.any(Number),
  });
  await watch("shop.example.com");
  await settle();
  expect(calls).toHaveLength(2);
});

test("what is not a name is refused", async () => {
  const { watch } = setup();
  for (const name of ["localhost", "192.0.2.1", "-a.com", "", "me@example.com", "a b.com"]) await expect(watch(name), name).rejects.toThrow("Not a domain name");
});

test("each owner has a list of their own, the nearest date first", async () => {
  for (const [name, days] of [["a", 90], ["b", 10], ["c", null], ["d", 40]] as const) answers[`https://rdap.test/com/domain/${name}.com`] = answered(days);
  const { watch, settle, list, t } = setup();
  for (const name of ["a.com", "b.com", "c.com", "d.com"]) await watch(name, "team");
  await watch("a.com", "other");
  await settle();
  expect((await list("team")).map((one) => one.name)).toEqual(["b.com", "d.com", "a.com", "c.com"]);
  expect((await list("team", 2)).map((one) => one.name)).toEqual(["b.com", "d.com"]);
  expect((await list("other")).map((one) => one.name)).toEqual(["a.com"]);
  expect(await list()).toEqual([]);
  expect(await t.mutation(api.domains.unwatch, { name: "a.com", owner: "team" })).toBe(true);
  expect(await t.mutation(api.domains.unwatch, { name: "a.com", owner: "team" })).toBe(false);
  expect((await list("other")).length).toBe(1);
});

test("what registries say", async () => {
  Object.assign(answers, {
    "https://rdap.test/uk/domain/co.uk": answered(null),
    "https://rdap.test/uk/domain/example.co.uk": answered(100),
    "https://rdap.test/shabaka/domain/xn--mgbh0fb.xn--ngbc5azd": answered(100),
    "https://rdap.test/com/domain/late.com": answered(-3),
    "https://rdap.test/com/domain/held.com": answered(100, ["Client Hold"]),
    "https://rdap.test/com/domain/gone.com": answered(-40, ["redemption period", "pending delete"]),
    "https://rdap.test/com/domain/back.com": answered(-40, ["redemption period", "server hold"]),
  });
  const { watch, settle, get } = setup();
  const names = { "www.example.co.uk": "ok", "متجر.مثال.شبكة": "ok", "late.com": "expired", "held.com": "on_hold", "gone.com": "pending_delete", "back.com": "redemption", "free.com": "not_found", "example.eg": "no_date", "example.nosuchending": "not_found", "a.org": "unreachable", "b.org": "unreachable" };
  for (const name of Object.keys(names)) await watch(name);
  await settle();
  for (const [name, status] of Object.entries(names)) expect((await get(name))?.status, name).toBe(status);
  expect((await get("www.example.co.uk"))?.domain).toBe("example.co.uk");
  expect((await get("متجر.مثال.شبكة"))?.domain).toBe("مثال.شبكة");
});

test("a registry that is silent later does not wipe out the date", async () => {
  answers["https://down.test/domain/a.org"] = answered(20);
  const { t, watch, settle, get } = setup();
  await watch("a.org");
  await settle();
  const before = await get("a.org");
  delete answers["https://down.test/domain/a.org"];
  vi.setSystemTime(START + DAY);
  expect(await t.mutation(api.domains.check, { name: "a.org", owner: "" })).toBe(true);
  await settle();
  expect(await get("a.org")).toEqual(before);
});

test("a check asked twice in a minute is done once", async () => {
  answers["https://rdap.test/com/domain/a.com"] = answered(20);
  const { t, watch, settle } = setup();
  await watch("a.com");
  await settle();
  const check = () => t.mutation(api.domains.check, { name: "a.com", owner: "" });
  expect(await check()).toBe(false);
  vi.setSystemTime(Date.now() + 2 * 60_000);
  expect(await check()).toBe(true);
  expect(await t.mutation(api.domains.check, { name: "b.com", owner: "" })).toBe(false);
});

describe("warnings", () => {
  const read = { status: "ok", expiresOn: "2027-02-09", checkedAt: 1 };

  test("each step is its own warning, and a new date starts again", () => {
    const steps = warnDays(" 7, 30,1");
    expect(steps).toEqual([1, 7, 30]);
    const given = [31, 30, 29, 8, 7, 1, 0].map((left) => warningFor(read, left, steps));
    expect(given).toEqual([null, "30 2027-02-09", "30 2027-02-09", "30 2027-02-09", "7 2027-02-09", "1 2027-02-09", "1 2027-02-09"]);
    expect(warningFor({ ...read, expiresOn: "2028-02-09" }, 395, steps)).toBeNull();
  });

  test("trouble is a warning, no date is not", () => {
    expect(warningFor({ ...read, status: "on_hold" }, 200, [30])).toBe("on_hold 2027-02-09");
    expect(warningFor({ status: "not_found", expiresOn: null, checkedAt: 1 }, null, [30])).toBe("not_found null");
    expect(warningFor({ status: "no_date", expiresOn: null, checkedAt: 1 }, null, [30])).toBeNull();
    expect(warningFor({ status: "unreachable", expiresOn: null, checkedAt: null }, null, [30])).toBeNull();
  });

  test("WARN_DAYS that is not a list of days is said", () => {
    expect(warnDays()).toEqual([1, 7, 30]);
    for (const text of ["", "a", "30,", "-1", "1.5"]) expect(() => warnDays(text), text).toThrow("WARN_DAYS");
  });

  test("days are counted in UTC", () => {
    expect(daysLeft("2027-01-11", Date.parse("2027-01-10T23:59:59Z"))).toBe(1);
    expect(daysLeft("2027-01-10", Date.parse("2027-01-10T23:59:59Z"))).toBe(0);
    expect(daysLeft("2027-01-09", Date.parse("2027-01-10T00:00:00Z"))).toBe(-1);
    expect(daysLeft(null, 0)).toBeNull();
  });
});

test("names in other alphabets", () => {
  expect(hostIn("http://مثال.شبكة/")).toBe("مثال.شبكة");
  expect(asciiOf("مثال.شبكة")).toBe("xn--mgbh0fb.xn--ngbc5azd");
  expect(hostIn("example.com.")).toBe("example.com");
});
