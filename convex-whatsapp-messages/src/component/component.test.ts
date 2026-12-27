/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api.js";
import schema from "./schema.js";

const modules = import.meta.glob("./**/*.*s");
const KEY = "a-key-for-the-tests";
const MINUTE = 60_000;

type Call = { method: string; path: string; body: any };
let calls: Call[];
let reply: (call: Call) => Response | Promise<Response>;
/** The messages ArabyBot has, by reference: it sends each reference once. */
let taken: Map<string, number>;
let state: string;

const json = (body: object, status = 200, headers = {}) => Response.json(body, { status, headers });
const arabybot = ({ method, body }: Call) => {
  if (method === "GET") {
    const error = state === "failed" ? { error: { meta_code: "131026", message: "…", meta_message: "Message undeliverable" } } : {};
    return json({ success: true, id: 513, status: state, ...error });
  }
  const duplicate = taken.has(body.reference);
  if (!duplicate) taken.set(body.reference, 513 + taken.size);
  return json({ success: true, id: taken.get(body.reference), message_id: "wamid.x", status: "accepted", duplicate });
};

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2027-01-10T09:00:00Z") });
  vi.stubEnv("ARABYBOT_SEND_KEY", KEY);
  calls = [];
  taken = new Map();
  state = "delivered";
  reply = arabybot;
  vi.stubGlobal("fetch", async (url: string, { method, headers, body }: any) => {
    expect(url).toMatch(/^https:\/\/app\.arabybot\.com\/api\/v1\/messages\//);
    expect(headers.Authorization).toBe(`Bearer ${KEY}`);
    const call = { method, path: url.split("/v1/")[1], body: body && JSON.parse(body) };
    calls.push(call);
    return await reply(call);
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const setup = () => {
  const t = convexTest(schema, modules);
  return {
    t,
    send: (message: object) => t.mutation(api.messages.send, { to: "+20 100 123 4567", ...message } as any),
    get: (id: string) => t.query(api.messages.get, { id }),
    /** Lets time pass, with everything that was scheduled in it. */
    pass: async (time: number) => {
      vi.advanceTimersByTime(time);
      await t.finishInProgressScheduledFunctions();
    },
    settle: () => t.finishAllScheduledFunctions(vi.runAllTimers),
  };
};

test("a template goes, and its status follows", async () => {
  const { send, get, pass, settle } = setup();
  const id = await send({ template: "order_shipped", language: "en", variables: ["Sara\n Ali ", "1042"], reference: "order-1042" });
  expect(await get(id)).toMatchObject({ to: "201001234567", template: "order_shipped", reference: "order-1042", status: "queued", error: null });
  await pass(0);
  expect(calls).toEqual([{ method: "POST", path: "messages/template", body: { to: "201001234567", reference: "order-1042", template: "order_shipped", language: "en", variables: ["Sara Ali", "1042"] } }]);
  expect((await get(id))?.status).toBe("accepted");
  await pass(11_000);
  expect((await get(id))?.status).toBe("delivered");
  expect(calls[1]).toMatchObject({ method: "GET", path: "messages/513" });
  state = "read";
  await settle();
  expect((await get(id))?.status).toBe("read");
  expect(calls).toHaveLength(3);
});

test("a text goes without a reference of the app, under one of its own", async () => {
  const { send, settle } = setup();
  const id = await send({ text: "Your order is on its way.", from: "0020 111 111 1111", to: "٢٠١٠٠١٢٣٤٥٦٧" });
  await settle();
  expect(calls[0]).toEqual({ method: "POST", path: "messages/text", body: { to: "201001234567", reference: `convex-${id}`, text: "Your order is on its way.", from: "201111111111" } });
});

test("a reference is sent once", async () => {
  const { send, settle } = setup();
  const first = await send({ template: "a", reference: "x" });
  expect(await send({ template: "a", reference: "x" })).toBe(first);
  expect(await send({ template: "a", reference: "y" })).not.toBe(first);
  await settle();
  expect(calls.filter((call) => call.method === "POST")).toHaveLength(2);
});

test("messages that cannot go are refused where they are written", async () => {
  const { send } = setup();
  const refused = async (message: object, why: string) => await expect(send(message)).rejects.toThrow(why);
  await refused({ text: "Hi", to: "0100 123 4567" }, "country code");
  await refused({ text: "Hi", to: "call me" }, "country code");
  await refused({}, "a template or a text");
  await refused({ text: "Hi", template: "a" }, "a template or a text");
  await refused({ text: "  " }, "1 to 4,096");
  await refused({ template: "a", variables: ["ok", " \n"] }, "Variable 2 of the template is empty");
  await refused({ template: "a", reference: "" }, "1 to 100");
});

test("no answer: it is tried again under the same reference, and goes once", async () => {
  const { send, get, pass, settle } = setup();
  let lost = 3;
  // The first one reached ArabyBot, and only its answer was lost.
  reply = (call) => {
    const answer = arabybot(call);
    if (lost-- > 0) throw new TypeError("fetch failed");
    return answer;
  };
  const id = await send({ text: "Hi" });
  await pass(0);
  expect(await get(id)).toMatchObject({ status: "queued", error: { code: "NO_ANSWER" } });
  await settle();
  expect(await get(id)).toMatchObject({ status: "delivered", error: null });
  expect(calls.filter((call) => call.method === "POST").map((call) => call.body.reference)).toEqual(Array(4).fill(`convex-${id}`));
  expect(taken.size).toBe(1);
});

test("too many requests: it waits as long as ArabyBot asks", async () => {
  const { send, get, pass } = setup();
  reply = () => json({ success: false, error_code: "RATE_LIMIT", message_en: "Slow down." }, 429, { "Retry-After": "90" });
  const id = await send({ text: "Hi" });
  await pass(0);
  reply = arabybot;
  await pass(80_000);
  expect(calls).toHaveLength(1);
  expect(await get(id)).toMatchObject({ status: "queued", error: { code: "RATE_LIMIT", text: "Slow down." } });
  await pass(11_000);
  expect((await get(id))?.status).toBe("accepted");
});

test("it gives up after a few hours and says why", async () => {
  const { send, get, settle } = setup();
  reply = () => json({ success: false, error_code: "DOWN", message_en: "Back soon." }, 503);
  const id = await send({ text: "Hi" });
  await settle();
  expect(await get(id)).toMatchObject({ status: "failed", error: { code: "DOWN", text: "Back soon." } });
  expect(calls).toHaveLength(7);
});

test("an attempt that never reports back is followed by another", async () => {
  const { t, send, get, pass } = setup();
  const id = await send({ text: "Hi" });
  // The first attempt began and its machine went away.
  await t.mutation(internal.delivery.begin, { id: id as any, attempt: 0 });
  await pass(0);
  expect(calls).toHaveLength(0);
  await pass(2 * MINUTE + 1000);
  expect(calls).toHaveLength(1);
  expect((await get(id))?.status).toBe("accepted");
});

test("a refusal is not tried again", async () => {
  const { send, get, settle } = setup();
  reply = () => json({ success: false, error_code: "TEMPLATE_NOT_FOUND", message: "…", message_en: "No template with this name." }, 404);
  const id = await send({ template: "nope" });
  await settle();
  expect(await get(id)).toMatchObject({ status: "failed", error: { code: "TEMPLATE_NOT_FOUND", text: "No template with this name." } });
  expect(calls).toHaveLength(1);
});

test("a message WhatsApp could not deliver", async () => {
  const { send, get, settle } = setup();
  state = "failed";
  const id = await send({ text: "Hi" });
  await settle();
  expect(await get(id)).toMatchObject({ status: "failed", error: { code: "131026", text: "Message undeliverable" } });
});

test("lists, and clears what is old", async () => {
  const { t, send, get, settle } = setup();
  const old = await send({ text: "1" });
  await settle();
  vi.setSystemTime(Date.now() + 40 * 24 * 60 * MINUTE);
  await send({ text: "2" });
  await send({ text: "3", to: "966501234567" });
  const list = (args: object) => t.query(api.messages.list, { limit: 50, ...args });
  expect((await list({})).map((one) => one.to)).toEqual(["966501234567", "201001234567", "201001234567"]);
  expect(await list({ to: "+20 100 123 4567" })).toHaveLength(2);
  expect(await list({ limit: 1 })).toHaveLength(1);
  expect(await t.mutation(api.messages.clear, { olderThanDays: 30 })).toBe(1);
  expect(await get(old)).toBeNull();
  expect(await get("not an id")).toBeNull();
});
