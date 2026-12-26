import { message } from './message.js';
import { namesIn } from './names.js';
import { Registries } from './registry.js';

const MOST = 200;
const DUE = ['expires_soon', 'expired', 'on_hold', 'redemption', 'pending_delete', 'not_found'];

export default {
  id: 'domain-expiry',

  /** Gives { due, message, domains: [{ domain, status, due, expires_on, days_left, registrar }] }, the nearest date first. */
  handler: async ({ domains: given, field, days, language }) => {
    const before = days === '' || days === null || days === undefined ? 30 : Number(days);
    if (!Number.isInteger(before) || before < 1) fail('"Warn before" must be a whole number of days, 1 or more.', 'BAD_DAYS');
    const names = namesIn(given, String(field || 'domain').trim());
    if (!names.length) fail('There is no domain name in "Domain names". Check that the step before this one gives one.', 'NO_DOMAIN');
    if (names.length > MOST) fail(`One run reads up to ${MOST} domain names, and this one has ${names.length}.`, 'TOO_MANY');

    const registries = new Registries();
    const domains = [];
    for (const { shown, ascii, id } of names) {
      const { labels, ...answer } = await registries.read(ascii);
      if (answer.status === 'ok' && answer.days_left <= before) answer.status = 'expires_soon';
      const domain = labels ? shown.split('.').slice(-labels).join('.') : shown;
      // shop.example.com and www.example.com are one domain.
      if (labels && domains.some(one => one.domain === domain)) continue;
      domains.push({ ...(id === undefined ? {} : { id }), domain, status: answer.status, due: DUE.includes(answer.status), expires_on: answer.expires_on, days_left: answer.days_left, registrar: answer.registrar });
    }
    if (domains.every(one => one.status === 'unreachable')) fail('No registry answered. Check that this server may open HTTPS connections, then run the flow again.', 'UNREACHABLE');

    domains.sort((a, b) => (a.expires_on ?? '9999').localeCompare(b.expires_on ?? '9999'));
    return { due: domains.some(one => one.due), message: message(domains, before, language), domains };
  },
};

/** Directus reads a thrown JSON text into the flow's log; of a thrown Error in the sandbox, nothing would be left there. */
function fail(text, code) {
  throw JSON.stringify({ message: text, code });
}
