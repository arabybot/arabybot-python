'use strict';

// The list, kept by IANA, of the registry that answers for each ending.
const LIST = 'https://data.iana.org/rdap/dns.json';
const PATIENCE = 15000;
const PAUSE = 400;
const DAY = 86400000;

// What a registry says about a domain that does not work or is about to be lost. The worst comes first.
const TROUBLE = {
  pending_delete: ['pending delete'],
  redemption: ['redemption period', 'pending restore'],
  on_hold: ['client hold', 'server hold'],
};

const list = value => (Array.isArray(value) ? value : []);
const nothing = status => ({ status, name: '', expires: 0, registrar: '', servers: [] });

/** Asks each domain's own registry, over RDAP, the public service that replaced WHOIS. One of these serves one run. */
class Registries {
  constructor(get = download) {
    this.get = get;
    this.silent = new Set();
    this.servers = null;
  }

  /** { status, name: the registered part, expires: a time or 0, registrar, servers } */
  async read(name) {
    this.servers = this.servers || this.load();
    const servers = await this.servers;
    if (!servers) return nothing('unreachable');
    const parts = name.split('.');
    const server = servers.get(parts[parts.length - 1]);
    // Many countries, and .edu, publish nothing over RDAP. An ending of any other kind that is not in the list does not exist.
    if (!server) return nothing(/^(?:[a-z]{2}|xn--.+|edu|mil)$/.test(parts[parts.length - 1]) ? 'no_date' : 'not_found');
    if (this.silent.has(server)) return nothing('unreachable');

    let found = nothing('not_found');
    // shop.example.co.uk: first co.uk, which is nobody's domain, then example.co.uk. Some registries answer for co.uk
    // too, without a date, so such an answer is only taken when no longer name has one.
    for (let take = 2; take <= Math.min(parts.length, 4); take++) {
      const part = parts.slice(-take).join('.');
      const { status, data } = await this.get(`${server}domain/${part}`);
      if ([400, 404, 422].includes(status)) continue;
      if (status !== 200) {
        this.silent.add(server);
        return nothing('unreachable');
      }
      if (!data || data.objectClassName !== 'domain') continue;
      found = { ...details(data), name: part };
      if (found.expires) break;
    }
    return found;
  }

  async load() {
    const { status, data } = await this.get(LIST);
    if (status !== 200 || !data) return null;
    const servers = new Map();
    for (const service of list(data.services)) {
      const address = list(service && service[1]).find(one => typeof one === 'string' && one.startsWith('https://'));
      if (address) for (const ending of list(service[0])) servers.set(String(ending).toLowerCase(), address.replace(/\/*$/, '/'));
    }
    return servers.size ? servers : null;
  }
}

function details(answer) {
  const event = list(answer.events).find(one => one && one.eventAction === 'expiration');
  const time = Date.parse((event && event.eventDate) || '');
  const states = list(answer.status).map(state => String(state).toLowerCase());
  const trouble = Object.keys(TROUBLE).find(key => TROUBLE[key].some(state => states.includes(state)));
  const expires = Number.isNaN(time) ? 0 : time;
  return {
    status: trouble || (expires ? (expires < Date.now() ? 'expired' : 'ok') : 'no_date'),
    expires,
    registrar: registrar(answer),
    servers: list(answer.nameservers).map(one => String((one && one.ldhName) || '').toLowerCase().replace(/\.$/, '')).filter(Boolean).sort(),
  };
}

function registrar(answer) {
  const entity = list(answer.entities).find(one => list(one && one.roles).includes('registrar'));
  const line = list(entity && entity.vcardArray && entity.vcardArray[1]).find(one => one && one[0] === 'fn');
  return line && typeof line[3] === 'string' ? line[3].trim().slice(0, 100) : '';
}

const headers = { Accept: 'application/rdap+json, application/json' };

/** { status, data }; the status is 0 when there was no answer */
async function download(url) {
  await new Promise(go => setTimeout(go, PAUSE)); // registries slow down who asks too fast
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), PATIENCE);
  try {
    const answer = await fetch(url, { headers, signal: stop.signal, referrerPolicy: 'no-referrer', credentials: 'omit' });
    return { status: answer.status, data: answer.status === 200 ? await answer.json() : null };
  } catch {
    // Some registries, .de among them, do not allow pages to read their answer, and to the page that looks like no answer
    return stop.signal.aborted ? { status: 0, data: null } : direct(url);
  } finally {
    clearTimeout(timer);
  }
}

function direct(url, hops = 3) {
  return new Promise(resolve => {
    const failed = () => resolve({ status: 0, data: null });
    let https;
    try { https = require('https'); } catch { failed(); return; }
    const request = https.get(url, { headers, timeout: PATIENCE }, answer => {
      const to = answer.headers.location;
      if (answer.statusCode >= 300 && answer.statusCode < 400 && to && hops) {
        answer.resume();
        const next = new URL(to, url);
        if (next.protocol === 'https:') resolve(direct(next.href, hops - 1));
        else failed();
        return;
      }
      let text = '';
      answer.setEncoding('utf8');
      answer.on('data', part => { text += part; if (text.length > 5000000) request.destroy(); });
      answer.on('end', () => {
        try { resolve({ status: answer.statusCode, data: answer.statusCode === 200 ? JSON.parse(text) : null }); } catch { failed(); }
      });
      answer.on('error', failed);
    });
    request.on('timeout', () => request.destroy());
    request.on('error', failed);
  });
}

module.exports = { Registries, DAY };
