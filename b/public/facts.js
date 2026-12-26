// Asks Google Public DNS, from the designer's own browser and only after a click, whether a domain exists.
// It is sent the domain name and nothing else. https://developers.google.com/speed/public-dns/docs/doh/json
const ASK = "https://dns.google/resolve";

async function ask(name, type) {
  const r = await fetch(`${ASK}?name=${encodeURIComponent(name)}&type=${type}`, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
/** Arabic and other non-Latin names go to the DNS in their xn-- form */
export function ascii(host) { try { return new URL(`https://${host}`).hostname; } catch { return host; } }
const has = (answer, type) => (answer.Answer ?? []).some((a) => a.type === type && !(type === 15 && /^\d+ \.$/.test(a.data)));

/** { state: "missing" | "broken" | "nosite" | "ok", mail: true | false | null } */
export async function lookup({ domain, hosts, mail }) {
  const name = ascii(domain);
  const first = await ask(name, "A");
  if (first.Status === 3) return { state: "missing", mail: null };
  if (first.Status !== 0) return { state: "broken", mail: null };
  let site = has(first, 1);
  for (const host of [`www.${domain}`, ...hosts].map(ascii)) { if (site) break; if (host !== name) site = has(await ask(host, "A"), 1); }
  if (!site) site = has(await ask(name, "AAAA"), 28);
  return { state: site ? "ok" : "nosite", mail: mail ? has(await ask(name, "MX"), 15) : null };
}
