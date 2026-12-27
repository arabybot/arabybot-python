import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { beforeEach, test } from 'node:test';
import { build } from 'esbuild';

const load = async contents => {
  const { outputFiles } = await build({ stdin: { contents, resolveDir: 'server/src' }, bundle: true, format: 'esm', platform: 'node', write: false });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
};
const { service, namesIn, forget } = await load("export { default as service } from './domains.js'; export { namesIn } from './names.js'; export { forget } from './registries.js';");

const in_ = days => new Date(Date.now() + days * 86_400_000).toISOString();
const domain = (days, { status = ['active'], registrar = 'Example Registrar, Inc.' } = {}) => ({
  objectClassName: 'domain',
  status,
  events: [{ eventAction: 'registration', eventDate: '2020-01-01T00:00:00Z' }, ...(days === null ? [] : [{ eventAction: 'expiration', eventDate: in_(days) }])],
  entities: [{ roles: ['technical'] }, { roles: ['registrar'], vcardArray: ['vcard', [['version', {}, 'text', '4.0'], ['fn', {}, 'text', registrar]]] }],
});
const LIST = {
  services: [
    [['com', 'net'], ['http://old.test/', 'https://rdap.test/com']],
    [['uk'], ['https://rdap.test/uk/']],
    [['org'], ['https://down.test/']],
    [['xn--ngbc5azd'], ['https://rdap.test/shabaka/']],
  ],
};

let answers;
let calls;
let kept;
let domains;
globalThis.fetch = async (url, { headers }) => {
  calls.push(url);
  assert.match(headers['User-Agent'], /^strapi-plugin-domain-expiry/);
  if (url.startsWith('https://down.test/') && !answers[url]) throw new TypeError('fetch failed');
  return url in answers ? Response.json(answers[url]) : new Response('{}', { status: 404 });
};

beforeEach(() => {
  forget();
  calls = [];
  kept = {};
  answers = { 'https://data.iana.org/rdap/dns.json': LIST };
  const store = { get: async ({ key }) => structuredClone(kept[key] ?? null), set: async ({ key, value }) => void (kept[key] = structuredClone(value)) };
  domains = service({ strapi: { store: () => store } });
});

const later = hours => { kept.dates.checked_at = new Date(Date.now() - hours * 3_600_000).toISOString(); };
const refused = async (settings, details) => assert.rejects(domains.save(settings), error => { assert.deepEqual(error.details, details); return true; });

test('names are read from links and lists, and what is not a name is said', () => {
  assert.deepEqual(namesIn('https://www.Example.com/shop?a=b\n example.org., مثال.شبكة\nhttp://a.com:8080/').names.map(name => name.ascii), ['www.example.com', 'example.org', 'xn--mgbh0fb.xn--ngbc5azd', 'a.com']);
  assert.deepEqual(namesIn('localhost, 192.0.2.1 -a.com me@example.com ok.com').wrong, ['localhost', '192.0.2.1', '-a.com', 'me@example.com']);
  assert.equal(namesIn('a.com A.com http://a.com').names.length, 1);
});

test('settings that make no sense are refused', async () => {
  await refused({ names: 'example', days: 30 }, { field: 'names', reason: 'wrong', values: ['example'] });
  await refused({ names: Array.from({ length: 51 }, (_, i) => `a${i}.com`).join('\n'), days: 30 }, { field: 'names', reason: 'many', values: [50] });
  for (const days of [0, 366, 1.5, 'x', undefined, null]) await refused({ names: 'a.com', days }, { field: 'days', reason: 'days', values: [] });
  assert.deepEqual(kept, {});
});

test('the domains that need a look come first', async () => {
  for (const [name, answer] of Object.entries({ fine: domain(300), soon: domain(30), week: domain(5), late: domain(-3), held: domain(200, { status: ['client hold'] }), gone: domain(100, { status: ['pending delete', 'redemption period'] }), quiet: domain(null) })) {
    answers[`https://rdap.test/com/domain/${name}.com`] = answer;
  }
  await domains.save({ names: 'fine.com soon.com week.com late.com held.com gone.com quiet.com free.com example.eg x.org', days: 30 });
  const { days, checked_at, domains: rows } = await domains.dates();
  assert.equal(days, 30);
  assert.ok(Date.now() - Date.parse(checked_at) < 5000);
  assert.deepEqual(rows.map(({ domain, status, due }) => [domain, status, due]), [
    ['late.com', 'expired', true],
    ['week.com', 'expires_soon', true],
    ['soon.com', 'expires_soon', true],
    ['gone.com', 'pending_delete', true],
    ['held.com', 'on_hold', true],
    ['free.com', 'not_found', true],
    ['fine.com', 'ok', false],
    ['quiet.com', 'no_date', false],
    ['example.eg', 'no_date', false],
    ['x.org', 'unreachable', false],
  ]);
  assert.equal(rows[1].days_left, 5);
  assert.equal(rows[1].registrar, 'Example Registrar, Inc.');
});

test('a name inside a domain is read as the domain, once', async () => {
  answers['https://rdap.test/uk/domain/co.uk'] = domain(null);
  answers['https://rdap.test/uk/domain/example.co.uk'] = domain(100);
  answers['https://rdap.test/shabaka/domain/xn--mgbh0fb.xn--ngbc5azd'] = domain(10);
  await domains.save({ names: 'shop.example.co.uk, www.example.co.uk, www.مثال.شبكة', days: 30 });
  assert.deepEqual((await domains.dates()).domains.map(one => one.domain), ['مثال.شبكة', 'example.co.uk']);
});

test('the registries are asked twice a day, and at once for new names', async () => {
  answers['https://rdap.test/com/domain/a.com'] = domain(100);
  answers['https://rdap.test/com/domain/b.com'] = domain(50);
  await domains.save({ names: 'a.com', days: 30 });
  await Promise.all([domains.dates(), domains.dates(), domains.dates()]);
  assert.equal(calls.length, 2);
  await domains.dates({ now: true });
  assert.equal(calls.length, 2, 'not again within a minute');
  later(1);
  await domains.dates();
  assert.equal(calls.length, 2);
  await domains.dates({ now: true });
  assert.equal(calls.length, 3);
  later(13);
  await domains.dates();
  assert.equal(calls.length, 4);
  await domains.save({ names: 'a.com b.com', days: 60 });
  assert.deepEqual((await domains.dates()).domains.map(one => [one.domain, one.status]), [['b.com', 'expires_soon'], ['a.com', 'ok']]);
});

test('a registry that is silent today does not wipe out the date of yesterday', async () => {
  answers['https://down.test/domain/a.org'] = domain(100);
  await domains.save({ names: 'a.org', days: 30 });
  const first = (await domains.dates()).domains[0];
  delete answers['https://down.test/domain/a.org'];
  later(13);
  const second = await domains.dates();
  assert.deepEqual(second.domains[0], first);
  assert.ok(Date.parse(second.checked_at) >= Date.parse(first.read_at));
});

test('without names nothing is asked', async () => {
  assert.deepEqual(await domains.dates(), { days: 30, checked_at: null, domains: [] });
  assert.equal(calls.length, 0);
  answers['https://rdap.test/com/domain/a.com'] = domain(100);
  await domains.save({ names: 'a.com', days: 30 });
  await domains.dates();
  await domains.save({ names: '', days: 30 });
  assert.deepEqual(await domains.dates(), { days: 30, checked_at: null, domains: [] });
});

test('every language has every word', () => {
  const words = file => JSON.parse(readFileSync(`admin/src/translations/${file}`, 'utf8'));
  const english = words('en.json');
  const holes = text => [...text.matchAll(/\{\w+\}/g)].map(String).sort();
  for (const file of readdirSync('admin/src/translations')) {
    assert.deepEqual(Object.keys(words(file)), Object.keys(english), file);
    for (const [id, text] of Object.entries(words(file))) assert.deepEqual(holes(text), holes(english[id]), `${file} ${id}`);
  }
});
