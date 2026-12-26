import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { calls, net } from './sandbox.js';

const { default: operation } = await import('../src/api.js');
const { forget } = await import('../src/registry.js');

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
    [['kg'], ['http://rdap.kg.test/']],
  ],
};
let answers;

beforeEach(() => {
  forget();
  calls.length = 0;
  answers = { 'https://data.iana.org/rdap/dns.json': LIST };
  net.answer = url => (url.startsWith('https://down.test/') ? 503 : answers[url] ?? 404);
});

const run = options => operation.handler(options);
const reason = async options => {
  const text = await run(options).then(() => assert.fail('it did not fail'), error => error);
  assert.equal(typeof text, 'string');
  return JSON.parse(text);
};

test('one domain with time left', async () => {
  answers['https://rdap.test/com/domain/example.com'] = domain(200);
  const result = await run({ domains: 'https://www.example.com/' });
  assert.deepEqual(result, {
    due: false,
    message: `example.com expires on ${in_(200).slice(0, 10)}, in 200 days (registrar: Example Registrar, Inc).`,
    domains: [{ domain: 'example.com', status: 'ok', due: false, expires_on: in_(200).slice(0, 10), days_left: 200, registrar: 'Example Registrar, Inc.' }],
  });
  assert.match(calls[1].options.headers['User-Agent'], /^directus-extension-domain-expiry/);
});

test('the last day of the warning is part of it', async () => {
  answers['https://rdap.test/com/domain/a.com'] = domain(30);
  answers['https://rdap.test/com/domain/b.com'] = domain(31);
  const { due, domains, message } = await run({ domains: 'b.com, a.com' });
  assert.equal(due, true);
  assert.deepEqual(domains.map(d => [d.domain, d.status, d.due]), [['a.com', 'expires_soon', true], ['b.com', 'ok', false]]);
  assert.equal(message.split('\n').length, 1);
  assert.equal((await run({ domains: 'b.com', days: 31 })).due, true);
  assert.equal((await run({ domains: 'a.com, b.com', days: '7' })).message, 'No domain expires in the next 7 days.');
});

test('today, expired, and a domain in trouble', async () => {
  answers['https://rdap.test/com/domain/today.com'] = domain(0);
  answers['https://rdap.test/com/domain/late.com'] = domain(-3);
  answers['https://rdap.test/com/domain/held.com'] = domain(300, { status: ['Client Hold', 'client transfer prohibited'] });
  answers['https://rdap.test/com/domain/back.com'] = domain(300, { status: ['redemption period', 'server hold'] });
  answers['https://rdap.test/com/domain/gone.com'] = domain(300, { status: ['pending delete', 'redemption period'] });
  const { domains, message } = await run({ domains: 'today.com late.com held.com back.com gone.com' });
  const status = Object.fromEntries(domains.map(d => [d.domain, d.status]));
  assert.deepEqual(status, { 'late.com': 'expired', 'today.com': 'expires_soon', 'held.com': 'on_hold', 'back.com': 'redemption', 'gone.com': 'pending_delete' });
  assert.ok(domains.every(d => d.due));
  assert.match(message, /^late\.com expired on .*\. {2}\ntoday\.com expires on .*, today /);
});

test('a name under a public ending is read as its domain, once', async () => {
  answers['https://rdap.test/uk/domain/co.uk'] = domain(null);
  answers['https://rdap.test/uk/domain/example.co.uk'] = domain(100);
  const { domains } = await run({ domains: 'shop.example.co.uk, www.example.co.uk' });
  assert.deepEqual(domains.map(d => d.domain), ['example.co.uk']);
});

test('names in other alphabets keep their letters', async () => {
  answers['https://rdap.test/shabaka/domain/xn--mgbh0fb.xn--ngbc5azd'] = domain(10);
  const { domains, message } = await run({ domains: 'مثال.شبكة', language: 'ar' });
  assert.equal(domains[0].domain, 'مثال.شبكة');
  assert.equal(message, `\u200fمثال.شبكة ينتهي في ${in_(10).slice(0, 10)}، بعد 10 أيام (المسجل: Example Registrar, Inc).`);
});

test('registries without a date, names nobody has, and endings that do not exist', async () => {
  answers['https://rdap.test/com/domain/nodate.com'] = domain(null);
  const { due, domains } = await run({ domains: 'example.eg nodate.com example.kg free.com example.nosuchending' });
  assert.deepEqual(Object.fromEntries(domains.map(d => [d.domain, d.status])), { 'example.eg': 'no_date', 'nodate.com': 'no_date', 'example.kg': 'no_date', 'free.com': 'not_found', 'example.nosuchending': 'not_found' });
  assert.equal(due, true);
  assert.equal((await run({ domains: 'example.eg' })).due, false);
});

test('a registry that does not answer is asked once in a run and does not hide the others', async () => {
  answers['https://rdap.test/com/domain/a.com'] = domain(5);
  const { domains, message } = await run({ domains: 'x.org y.org a.com' });
  assert.deepEqual(domains.map(d => d.status), ['expires_soon', 'unreachable', 'unreachable']);
  assert.equal(calls.filter(call => call.url.startsWith('https://down.test/')).length, 1);
  assert.match(message, /x\.org: its registry did not answer\./);
});

test('the list of registries is read once a day, and kept when IANA does not answer later', async () => {
  answers['https://rdap.test/com/domain/a.com'] = domain(5);
  await run({ domains: 'a.com' });
  await run({ domains: 'a.com' });
  assert.equal(calls.filter(call => call.url.includes('iana')).length, 1);
});

test('answers that come as text are read too', async () => {
  answers['https://data.iana.org/rdap/dns.json'] = JSON.stringify(LIST);
  answers['https://rdap.test/com/domain/a.com'] = JSON.stringify(domain(5));
  assert.equal((await run({ domains: 'a.com' })).domains[0].days_left, 5);
});

test('does not wait for a registry forever', async () => {
  answers['https://rdap.test/com/domain/a.com'] = domain(5);
  const { sleep } = globalThis.__sandbox;
  const quick = net.answer;
  net.answer = url => (url.startsWith('https://down.test/') ? new Promise(() => {}) : quick(url));
  globalThis.__sandbox.sleep = ms => new Promise(done => { setTimeout(done, ms / 1000); });
  assert.deepEqual((await run({ domains: 'x.org a.com' })).domains.map(d => d.status), ['expires_soon', 'unreachable']);
  globalThis.__sandbox.sleep = sleep;
});

test('says why it cannot run', async () => {
  assert.equal((await reason({ domains: 'undefined' })).code, 'NO_DOMAIN');
  assert.equal((await reason({})).code, 'NO_DOMAIN');
  assert.equal((await reason({ domains: 'a.com', days: '0' })).code, 'BAD_DAYS');
  assert.equal((await reason({ domains: 'a.com', days: 'x' })).code, 'BAD_DAYS');
  assert.equal((await reason({ domains: Array.from({ length: 201 }, (_, i) => `a${i}.com`) })).code, 'TOO_MANY');
  assert.equal((await reason({ domains: 'x.org' })).code, 'UNREACHABLE');
  net.answer = () => 0;
  forget();
  assert.equal((await reason({ domains: 'a.com' })).code, 'UNREACHABLE');
});

test('Arabic counts', async () => {
  const said = async days => {
    answers['https://rdap.test/com/domain/a.com'] = domain(days);
    return (await run({ domains: 'a.com', language: 'ar', days: 400 })).message.split('، ')[1].split(' (')[0];
  };
  assert.equal(await said(0), 'اليوم');
  assert.equal(await said(1), 'غدًا');
  assert.equal(await said(2), 'بعد يومين');
  assert.equal(await said(7), 'بعد 7 أيام');
  assert.equal(await said(11), 'بعد 11 يومًا');
  assert.equal(await said(100), 'بعد 100 يوم');
  assert.equal(await said(103), 'بعد 103 أيام');
});
