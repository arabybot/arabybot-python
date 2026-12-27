import test from 'node:test';
import assert from 'node:assert/strict';
import { chatLink, whatsappLinkGuard } from '../index.js';

const post = (fields, headers = {}) => new Request('https://shop.example/whatsapp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', ...headers }, body: JSON.stringify(fields) });
const says = (result, log = []) => async (url, init) => { log.push({ url, body: typeof init.body === 'string' ? JSON.parse(init.body) : Object.fromEntries(init.body) }); return Response.json(result); };
const base = { secret: 'S', phone: '+20 100 123 4567', text: 'مرحبًا & أهلًا' };

test('the link: digits only, text encoded, Arabic digits and 00 understood', () => {
  assert.deepEqual(chatLink(base), { number: '+201001234567', url: 'https://wa.me/201001234567?text=' + encodeURIComponent('مرحبًا & أهلًا') });
  assert.equal(chatLink({ phone: '٠٠٢٠١٠٠١٢٣٤٥٦٧' }).url, 'https://wa.me/201001234567');
  for (const phone of ['01001234567', '', undefined, '123']) assert.throws(() => chatLink({ phone }), /international/);
});

test('an accepted visitor gets the number, and the service got the token', async () => {
  const log = [], r = await whatsappLinkGuard({ ...base, fetch: says({ success: true, hostname: 'shop.example' }, log) })(post({ token: 'T' }));
  assert.equal(r.status, 200); assert.equal((await r.json()).number, '+201001234567'); assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.deepEqual(log, [{ url: 'https://challenges.cloudflare.com/turnstile/v0/siteverify', body: { secret: 'S', response: 'T' } }]);
});

test('a plain form without any script is redirected to WhatsApp', async () => {
  const guard = whatsappLinkGuard({ ...base, service: 'hcaptcha', fetch: says({ success: true }) });
  const r = await guard(new Request('https://shop.example/w', { method: 'POST', body: new URLSearchParams({ 'h-captcha-response': 'T' }) }));
  assert.equal(r.status, 303); assert.match(r.headers.get('location'), /^https:\/\/wa\.me\/201001234567\?/);
});

test('nobody else gets it', async () => {
  const cases = [
    [new Request('https://shop.example/w'), { success: true }, 405, 'method'],
    [post({}), { success: true }, 400, 'missing-token'],
    [post({ token: 'x'.repeat(9000) }), { success: true }, 400, 'missing-token'],
    [post({ token: { a: 1 } }), { success: true }, 400, 'missing-token'],
    [post({ token: 'T', contact: 'constructor' }), { success: true }, 400, 'unknown-contact'],
    [post({ token: 'T' }), { success: false, 'error-codes': ['invalid-input-response'] }, 403, 'refused'],
    [post({ token: 'T' }), { success: 'true' }, 403, 'refused'],
    [post({ token: 'T' }), null, 403, 'refused'],
    [post({ token: 'T' }), { success: true, hostname: 'evil.example' }, 403, 'other-site'],
  ];
  for (const [request, result, status, error] of cases) {
    const r = await whatsappLinkGuard({ ...base, hostnames: ['shop.example'], fetch: says(result) })(request), text = await r.text();
    assert.equal(r.status, status, error); assert.ok(text.includes(error)); assert.ok(!text.includes('1001234567') && !r.headers.get('location'));
  }
});

test('a broken body and a silent service are answered, not thrown', async () => {
  const guard = whatsappLinkGuard({ ...base, fetch: async () => { throw new Error('down'); } });
  assert.equal((await guard(new Request('https://shop.example/w', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' }))).status, 400);
  assert.equal((await guard(post({ token: 'T' }))).status, 502);
});

test('several numbers', async () => {
  const guard = whatsappLinkGuard({ secret: 'S', contacts: { sales: { phone: '201001234567' }, help: { phone: '966501234567' } }, fetch: says({ success: true }) });
  assert.equal((await (await guard(post({ token: 'T', contact: 'help' }))).json()).number, '+966501234567');
  assert.equal((await (await guard(post({ token: 'T' }))).json()).number, '+201001234567');
});

test('Cap is asked at its own address, in JSON', async () => {
  const log = [], cap = { ...base, service: 'cap', endpoint: 'https://cap.example.com/0123456789/' };
  const r = await whatsappLinkGuard({ ...cap, fetch: says({ success: true }, log) })(post({ 'cap-token': '0123456789:a:b' }));
  assert.equal((await r.json()).number, '+201001234567');
  assert.deepEqual(log, [{ url: 'https://cap.example.com/0123456789/siteverify', body: { secret: 'S', response: '0123456789:a:b' } }]);
  assert.equal((await whatsappLinkGuard({ ...cap, fetch: says({ success: false, error: 'Token not found' }) })(post({ token: 'T' }))).status, 403);
  for (const endpoint of [undefined, '', 'cap.example.com/0123456789', 'https://cap.example.com/']) assert.throws(() => whatsappLinkGuard({ ...cap, endpoint }), /endpoint/);
  assert.throws(() => whatsappLinkGuard({ ...cap, hostnames: ['shop.example'] }), /host names/);
});

test('wrong settings are found when the program starts', () => {
  assert.throws(() => whatsappLinkGuard({ phone: '201001234567' }), /secret/);
  assert.throws(() => whatsappLinkGuard({ ...base, service: 'x' }), /service/);
  assert.throws(() => whatsappLinkGuard({ secret: 'S', phone: '0100' }), /international/);
});

test('the visitor address is sent only when asked for', async () => {
  const log = [];
  await whatsappLinkGuard({ ...base, ip: (r) => r.headers.get('cf-connecting-ip'), fetch: says({ success: true }, log) })(post({ token: 'T' }, { 'cf-connecting-ip': '192.0.2.7' }));
  assert.equal(log[0].body.remoteip, '192.0.2.7');
});

// The public test keys of both services, answered by the services themselves.
test('the real services', { skip: !process.env.LIVE }, async () => {
  const ask = async (service, secret, token) => (await whatsappLinkGuard({ service, secret, phone: '201001234567' })(post({ token }))).status;
  assert.equal(await ask('turnstile', '1x0000000000000000000000000000000AA', 'XXXX.DUMMY.TOKEN.XXXX'), 200);
  assert.equal(await ask('turnstile', '2x0000000000000000000000000000000AA', 'XXXX.DUMMY.TOKEN.XXXX'), 403);
  assert.equal(await ask('turnstile', '3x0000000000000000000000000000000AA', 'XXXX.DUMMY.TOKEN.XXXX'), 403);
  assert.equal(await ask('hcaptcha', '0x0000000000000000000000000000000000000000', '10000000-aaaa-bbbb-cccc-000000000001'), 200);
  assert.equal(await ask('hcaptcha', '0x0000000000000000000000000000000000000000', 'made-up'), 403);
});
