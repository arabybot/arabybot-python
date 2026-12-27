// The list, kept by IANA, of the registry that answers for each ending.
const LIST = 'https://data.iana.org/rdap/dns.json';
const HEADERS = {
  Accept: 'application/rdap+json, application/json',
  'User-Agent': 'strapi-plugin-domain-expiry (+https://github.com/arabyhost/strapi-plugin-domain-expiry)',
};
const DAY = 86_400_000;
const PATIENCE = 10_000;

// What a registry says about a domain that does not work or is about to be lost. The worst comes first.
const TROUBLE = {
  pending_delete: ['pending delete'],
  redemption: ['redemption period', 'pending restore'],
  on_hold: ['client hold', 'server hold'],
};

const list = value => (Array.isArray(value) ? value : []);

// Kept while Strapi runs, so that IANA is asked once a day.
let known = null;

/** Asks each domain's own registry, over RDAP, the public service that replaced WHOIS. One of these serves one check. */
export class Registries {
  silent = new Set();

  /** Gives { parts, status, expires_on, registrar }; parts is how many parts of the name are the domain. */
  async read(name) {
    const servers = await this.servers();
    if (!servers) return nothing('unreachable');
    const labels = name.split('.');
    const server = servers.get(labels.at(-1));
    // Many countries, and .edu, publish nothing over RDAP. An ending of any other kind that is not in the list does not exist.
    if (!server) return nothing(/^(?:[a-z]{2}|xn--.+|edu|mil)$/.test(labels.at(-1)) ? 'no_date' : 'not_found');

    let found = nothing('not_found');
    // shop.example.co.uk: first co.uk, which is nobody's domain, then example.co.uk. Some registries answer for co.uk
    // too, without a date, so such an answer is only taken when no longer name has one.
    for (let take = 2; take <= Math.min(labels.length, 4); take++) {
      if (this.silent.has(server)) return nothing('unreachable');
      const { status, data } = await get(`${server}domain/${labels.slice(-take).join('.')}`);
      if ([400, 404, 422].includes(status)) continue;
      if (status !== 200) {
        this.silent.add(server);
        return nothing('unreachable');
      }
      if (data.objectClassName !== 'domain') continue;
      found = { ...details(data), parts: take };
      if (found.expires_on) break;
    }
    return found;
  }

  servers() {
    this.asked ??= this.ask();
    return this.asked;
  }

  async ask() {
    if (known && Date.now() - known.at < DAY) return known.servers;
    const { status, data } = await get(LIST);
    if (status !== 200) return known?.servers;
    const servers = new Map();
    for (const service of list(data.services)) {
      const address = list(service?.[1]).find(one => typeof one === 'string' && one.startsWith('https://'));
      if (address) for (const ending of list(service[0])) servers.set(String(ending).toLowerCase(), address.replace(/\/*$/, '/'));
    }
    if (servers.size) known = { at: Date.now(), servers };
    return known?.servers;
  }
}

/** Forgets IANA's list. For the tests. */
export function forget() {
  known = null;
}

function nothing(status) {
  return { parts: null, status, expires_on: null, registrar: null };
}

function details(answer) {
  const time = Date.parse(list(answer.events).find(event => event?.eventAction === 'expiration')?.eventDate ?? '');
  const states = list(answer.status).map(state => String(state).toLowerCase());
  const trouble = Object.keys(TROUBLE).find(key => TROUBLE[key].some(state => states.includes(state)));
  const dated = !Number.isNaN(time);
  return {
    status: trouble ?? (dated ? 'ok' : 'no_date'),
    expires_on: dated ? new Date(time).toISOString().slice(0, 10) : null,
    registrar: registrar(answer),
  };
}

function registrar(answer) {
  const entity = list(answer.entities).find(one => list(one?.roles).includes('registrar'));
  const line = list(entity?.vcardArray?.[1]).find(one => one?.[0] === 'fn');
  return typeof line?.[3] === 'string' && line[3].trim() ? line[3].trim().slice(0, 100) : null;
}

async function get(url) {
  try {
    const answer = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(PATIENCE) });
    if (!answer.ok) {
      await answer.body?.cancel();
      return { status: answer.status };
    }
    const data = await answer.json();
    return data && typeof data === 'object' ? { status: 200, data } : { status: 0 };
  } catch {
    return { status: 0 };
  }
}
