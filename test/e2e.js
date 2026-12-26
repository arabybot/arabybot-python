// node test/e2e.js 12.8.0: the built extension in a running Directus, asking the real registries. Needs Docker.
import assert from 'node:assert/strict';
import { api, flow, log, once, pictures, run, start } from './directus.js';

const TYPE = 'domain-expiry';
const version = await start(process.argv[2] ?? 'latest', 'directus-extension-domain-expiry');
console.log('Directus', version);

const [extension] = (await api('GET', '/extensions')).filter(one => one.schema?.name === 'directus-extension-domain-expiry');
assert.equal(extension.meta.enabled, true);
assert.equal(extension.schema.sandbox.enabled, true);

const one = await once(TYPE, { domains: '{{ $trigger.body.website }}', days: 1 }, { website: 'https://www.iana.org/domains' });
console.log(one);
assert.equal(one.domains[0].domain, 'iana.org');
assert.match(one.domains[0].expires_on, /^20\d\d-\d\d-\d\d$/);
assert.ok(one.domains[0].days_left > 0 && one.domains[0].registrar);
assert.match(one.message, /^iana\.org expires on 20/);

// Nobody can register a domain for more than ten years, so all of them are due.
const many = await once(TYPE, { domains: 'example.com\niana.org\nexample.eg\nno-such-name-4f1c9d27ab.com', days: 3660, language: 'ar' });
console.log(many);
assert.equal(many.due, true);
assert.deepEqual(Object.fromEntries(many.domains.map(d => [d.domain, d.status])), { 'example.com': 'expires_soon', 'iana.org': 'expires_soon', 'example.eg': 'no_date', 'no-such-name-4f1c9d27ab.com': 'not_found' });

assert.equal((await once(TYPE, { domains: '{{ $trigger.body.nothing }}' })).code, 'NO_DOMAIN');

// The flow of the README: a list of domains in a collection, and a message when one needs a look.
const field = (name, more = {}) => ({ field: name, type: 'string', meta: { interface: 'input' }, schema: {}, ...more });
await api('POST', '/collections', { collection: 'domains', meta: { icon: 'language' }, schema: {}, fields: [field('id', { type: 'integer', meta: { hidden: true }, schema: { is_primary_key: true, has_auto_increment: true } }), field('domain'), field('owner')] });
await api('POST', '/items/domains', [{ domain: 'example.com', owner: 'Web team' }, { domain: 'iana.org', owner: 'Omar' }]);
const steps = days => [
  { key: 'domains', name: 'Our domains', type: 'item-read', options: { collection: 'domains', permissions: '$full', query: { limit: -1 } }, x: 20, y: 1, resolve: 'expiry' },
  { key: 'expiry', name: 'When do they expire?', type: TYPE, options: { domains: '{{ $last }}', field: 'domain', days, language: 'en' }, x: 39, y: 1, resolve: 'is_due' },
  { key: 'is_due', name: 'Does one need a look?', type: 'condition', options: { filter: { $last: { due: { _eq: true } } } }, x: 20, y: 18, resolve: 'tell' },
  { key: 'tell', name: 'Tell the team', type: 'log', options: { message: 'Domains: {{ expiry.message }}' }, x: 39, y: 18 },
];
const story = await flow('Domains that expire soon', 'webhook', { method: 'POST', async: false, return: 'expiry' }, steps(3660));
const result = await api('POST', `/flows/trigger/${story.id}`, {});
assert.deepEqual(result.domains.map(d => d.id).toSorted(), [1, 2]);
assert.match(run('docker', 'logs', 'directus'), /Domains: \S+ expires on 20/);
assert.match(JSON.stringify(await log(story.id)), /"due":true/);
console.log('Every step passed.');

const picture = await flow('Domains that expire soon', 'schedule', { cron: '0 7 * * *' }, steps(30).map(step => (step.key === 'tell'
  ? { ...step, type: 'mail', options: { to: ['team@example.com'], subject: 'Domain names that need a look', type: 'wysiwyg', body: '{{ expiry.message }}' } }
  : step)));
await pictures(version, [
  { name: 'flow', language: 'en-US', flow: picture.id, height: 760 },
  { name: 'options', language: 'en-US', flow: picture.id, step: picture.steps.expiry, height: 1100 },
  { name: 'options-ar', language: 'ar-SA', flow: picture.id, step: picture.steps.expiry, height: 1100 },
  { name: 'new', language: 'en-US', flow: picture.id, step: '+', height: 1000 },
]);
