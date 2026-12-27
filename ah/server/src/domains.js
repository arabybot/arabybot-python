import { namesIn } from './names.js';
import { Registries } from './registries.js';

export const MOST = 50;
const DAY = 86_400_000;
const FRESH = DAY / 2;
const PAUSE = 60_000;
const AT_ONCE = 5;

/** Settings that cannot be saved: `details` says which field, why, and the values the page shows. */
export class Refused extends Error {
  constructor(field, reason, values = []) {
    super(`The ${field} cannot be saved: ${reason}`);
    this.details = { field, reason, values };
  }
}

/** The service: which names to watch, and what their registries say about them. */
export default ({ strapi }) => {
  const store = strapi.store({ type: 'plugin', name: 'domain-expiry' });
  let running = null;

  const settings = async () => ({ names: [], days: 30, ...(await store.get({ key: 'settings' })) });
  const last = async () => ({ checked_at: null, for: '', domains: [], ...(await store.get({ key: 'dates' })) });

  const check = async names => {
    const before = new Map((await last()).domains.map(one => [one.ascii, one]));
    const registries = new Registries();
    const answers = new Map();
    const queue = [...names];
    const now = new Date().toISOString();
    await Promise.all(
      Array.from({ length: AT_ONCE }, async () => {
        for (let name = queue.shift(); name; name = queue.shift()) {
          const { parts, ...answer } = await registries.read(name.ascii);
          const cut = text => (parts ? text.split('.').slice(-parts).join('.') : text);
          const ascii = cut(name.ascii);
          const old = before.get(ascii) ?? before.get(name.ascii);
          // A registry that is silent today does not wipe out the date it gave yesterday.
          const kept = answer.status === 'unreachable' && old?.read_at ? old : { ...answer, read_at: answer.status === 'unreachable' ? null : now };
          answers.set(name.ascii, { ...kept, ascii, domain: cut(name.shown) });
        }
      }),
    );
    // shop.example.com and www.example.com are one domain. The order is the one of the settings.
    const domains = [...new Map(names.map(name => answers.get(name.ascii)).map(one => [one.ascii, one])).values()];
    await store.set({ key: 'dates', value: { checked_at: now, for: names.map(name => name.ascii).join(' '), domains } });
  };

  return {
    settings,

    async save({ names: text, days }) {
      const { names, wrong } = namesIn(Array.isArray(text) ? text.join('\n') : (text ?? ''));
      if (wrong.length) throw new Refused('names', 'wrong', wrong);
      if (names.length > MOST) throw new Refused('names', 'many', [MOST]);
      const before = Number(days);
      if (!Number.isInteger(before) || before < 1 || before > 365) throw new Refused('days', 'days');
      await store.set({ key: 'settings', value: { names, days: before } });
      return settings();
    },

    /** Reads the registries when the last answers are old, are for other names, or when asked to. */
    async dates({ now = false } = {}) {
      const { names, days } = await settings();
      let { checked_at, for: names_then } = await last();
      const age = checked_at ? Date.now() - Date.parse(checked_at) : Infinity;
      const same = names_then === names.map(name => name.ascii).join(' ');
      if (names.length && (!same || age > (now ? PAUSE : FRESH))) {
        running ??= check(names).finally(() => { running = null; });
        await running;
      }
      const dates = await last();
      const domains = names.length ? dates.domains.map(one => due(one, days)) : [];
      domains.sort((a, b) => Number(b.due) - Number(a.due) || (a.expires_on ?? '9999').localeCompare(b.expires_on ?? '9999'));
      return { days, checked_at: names.length ? dates.checked_at : null, domains };
    },
  };
};

function due({ domain, status, expires_on, registrar, read_at }, days) {
  // Whole days between today and that day, both in UTC as registries count.
  const left = expires_on ? Math.round(Date.parse(expires_on) / DAY) - Math.floor(Date.now() / DAY) : null;
  const now = status === 'ok' && left < 0 ? 'expired' : status === 'ok' && left <= days ? 'expires_soon' : status;
  return { domain, status: now, due: !['ok', 'no_date', 'unreachable'].includes(now), expires_on, days_left: left, registrar, read_at };
}
