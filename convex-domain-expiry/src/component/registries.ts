import type { Infer } from "convex/values";
import type { status } from "./schema.js";

// The list, kept by IANA, of the registry that answers for each ending.
const LIST = "https://data.iana.org/rdap/dns.json";
const HEADERS = {
  Accept: "application/rdap+json, application/json",
  "User-Agent": "convex-domain-expiry (+https://github.com/arabyhost/convex-domain-expiry)",
};
const PATIENCE = 10_000;

// What a registry says about a domain that does not work or is about to be lost. The worst comes first.
const TROUBLE = [
  ["pending_delete", ["pending delete"]],
  ["redemption", ["redemption period", "pending restore"]],
  ["on_hold", ["client hold", "server hold"]],
] as const;

export type Answer = {
  /** How many parts of the name are the registered domain. */
  parts: number | null;
  status: Infer<typeof status>;
  expiresOn: string | null;
  registrar: string | null;
};

const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);
const nothing = (status: Answer["status"]): Answer => ({ parts: null, status, expiresOn: null, registrar: null });

/** Asks each domain's own registry, over RDAP, the public service that replaced WHOIS. One of these serves one round. */
export class Registries {
  private servers: Promise<Map<string, string> | null> | undefined;
  private readonly silent = new Set<string>();

  async read(name: string): Promise<Answer> {
    this.servers ??= readList();
    const servers = await this.servers;
    if (!servers) return nothing("unreachable");
    const labels = name.split(".");
    const ending = labels.at(-1)!;
    const server = servers.get(ending);
    // Many countries, and .edu, publish nothing over RDAP. An ending of any other kind that is not in the list does not exist.
    if (!server) return nothing(/^(?:[a-z]{2}|xn--.+|edu|mil)$/.test(ending) ? "no_date" : "not_found");

    let found = nothing("not_found");
    // shop.example.co.uk: first co.uk, which is nobody's domain, then example.co.uk. Some registries answer for co.uk
    // too, without a date, so such an answer is only taken when no longer name has one.
    for (let take = 2; take <= Math.min(labels.length, 4); take++) {
      if (this.silent.has(server)) return nothing("unreachable");
      const { code, data } = await get(`${server}domain/${labels.slice(-take).join(".")}`);
      if ([400, 404, 422].includes(code)) continue;
      if (code !== 200) {
        this.silent.add(server);
        return nothing("unreachable");
      }
      if (data.objectClassName !== "domain") continue;
      found = { ...details(data), parts: take };
      if (found.expiresOn) break;
    }
    return found;
  }
}

async function readList() {
  const { code, data } = await get(LIST);
  if (code !== 200) return null;
  const servers = new Map<string, string>();
  for (const service of list(data.services)) {
    const address = list(service?.[1]).find((one) => typeof one === "string" && one.startsWith("https://"));
    if (address) for (const ending of list(service[0])) servers.set(String(ending).toLowerCase(), address.replace(/\/*$/, "/"));
  }
  return servers.size ? servers : null;
}

function details(answer: Record<string, any>): Omit<Answer, "parts"> {
  const time = Date.parse(list(answer.events).find((event) => event?.eventAction === "expiration")?.eventDate ?? "");
  const states = list(answer.status).map((state) => String(state).toLowerCase());
  const trouble = TROUBLE.find(([, words]) => words.some((word) => states.includes(word)))?.[0];
  const dated = !Number.isNaN(time);
  const entity = list(answer.entities).find((one) => list(one?.roles).includes("registrar"));
  const called = list(entity?.vcardArray?.[1]).find((line) => line?.[0] === "fn")?.[3];
  return {
    status: trouble ?? (dated ? "ok" : "no_date"),
    expiresOn: dated ? new Date(time).toISOString().slice(0, 10) : null,
    registrar: typeof called === "string" && called.trim() ? called.trim().slice(0, 100) : null,
  };
}

async function get(url: string): Promise<{ code: number; data: Record<string, any> }> {
  try {
    const answer = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(PATIENCE) });
    const data = answer.ok ? await answer.json() : null;
    return { code: answer.ok && typeof data !== "object" ? 0 : answer.status, data: data ?? {} };
  } catch {
    return { code: 0, data: {} };
  }
}
