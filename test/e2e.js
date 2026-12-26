// node test/e2e.js 12.8.0: the built extension in a running Directus, with a stand-in for ArabyBot. Needs Docker and openssl.
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { api, flow, log, once, pictures, run, start, wait, work } from './directus.js';

const TYPE = 'arabybot-whatsapp-message';
const HOST = 'app.arabybot.com';
const file = name => join(work, name);

// A certificate for the stand-in, from an authority that only this Directus trusts.
const openssl = (...args) => run('openssl', ...args);
openssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', file('ca.key'), '-out', file('ca.pem'), '-days', '2', '-subj', '/CN=Test');
openssl('req', '-newkey', 'rsa:2048', '-nodes', '-keyout', file('key.pem'), '-out', file('request.pem'), '-subj', `/CN=${HOST}`);
writeFileSync(file('names'), `subjectAltName=DNS:${HOST}`);
openssl('x509', '-req', '-in', file('request.pem'), '-CA', file('ca.pem'), '-CAkey', file('ca.key'), '-CAcreateserial', '-days', '2', '-extfile', file('names'), '-out', file('cert.pem'));
copyFileSync(new URL('./arabybot.js', import.meta.url), file('arabybot.mjs'));
run('chmod', '-R', 'a+rX', work);

try { run('docker', 'rm', '-f', 'arabybot', 'directus'); } catch {}
try { run('docker', 'network', 'create', 'whatsapp-test'); } catch {}
run('docker', 'run', '-d', '--name', 'arabybot', '--network', 'whatsapp-test', '--network-alias', HOST, '-v', `${work}:/work`, 'node:24-alpine', 'node', '/work/arabybot.mjs');
const calls = () => (existsSync(file('calls')) ? readFileSync(file('calls'), 'utf8').trim().split('\n').map(line => JSON.parse(line)) : []);

const version = await start(process.argv[2] ?? 'latest', 'directus-extension-whatsapp-message', [
  '--network', 'whatsapp-test', '-v', `${file('ca.pem')}:/ca.pem`, '-e', 'NODE_EXTRA_CA_CERTS=/ca.pem',
  '-e', 'ARABYBOT_SEND_KEY=abk_test', '-e', 'FLOWS_ENV_ALLOW_LIST=ARABYBOT_SEND_KEY',
]);
console.log('Directus', version);

const [extension] = (await api('GET', '/extensions')).filter(one => one.schema?.name === 'directus-extension-whatsapp-message');
assert.equal(extension.meta.enabled, true);
assert.equal(extension.schema.sandbox.enabled, true);

const key = '{{ $env.ARABYBOT_SEND_KEY }}';
const template = { key, to: '{{ $trigger.body.phone }}', kind: 'template', template: 'order_shipped', template_language: 'en', variables: [{ value: '{{ $trigger.body.name }}' }, { value: '{{ $trigger.body.id }}' }] };
const order = { phone: '+20 100 123 4567', name: 'Sara', id: 1042 };

// Values from the flow, a key from the environment.
const sent = await once(TYPE, { ...template, reference: 'order-{{ $trigger.body.id }}' }, order);
assert.deepEqual(sent, { status: 'accepted', id: 512, message_id: 'wamid.test', to: '201001234567', duplicate: false });
assert.deepEqual(calls().at(-1), { method: 'POST', url: '/api/v1/messages/template', body: { to: '201001234567', reference: 'order-1042', template: 'order_shipped', language: 'en', variables: ['Sara', '1042'] } });
assert.equal((await once(TYPE, { ...template, reference: 'order-{{ $trigger.body.id }}' }, order)).duplicate, true);

const text = { key, to: order.phone, kind: 'text', text: 'Your order is ready.\nطلبك جاهز' };
assert.equal((await once(TYPE, text)).status, 'accepted');
assert.equal(calls().at(-1).body.text, text.text);

// The reasons people meet, in the flow's data and in its log.
const code = async (options, body = order) => (await once(TYPE, options, body)).code;
assert.equal(await code({ ...template, key: 'abk_other' }), 'HTTP_401');
assert.equal(await code({ ...template, key: '{{ $env.SOMETHING_ELSE }}' }), 'NO_KEY');
assert.equal(await code({ ...template, template: 'order_shiped' }), 'TEMPLATE_NOT_FOUND');
assert.equal(await code({ ...template, template: 'new_offer' }), 'TEMPLATE_NOT_APPROVED');
assert.equal(await code({ ...template, variables: [] }), 'BAD_VALUES');
assert.equal(await code(template, { ...order, name: undefined }), 'EMPTY_VALUE');
assert.equal(await code(template, { ...order, phone: '01001234567' }), 'BAD_PHONE');
assert.match((await once(TYPE, { ...text, text: 'too late' })).message, /within 24 hours/);
const began = Date.now();
assert.equal(await code({ ...text, text: 'nobody answers' }), 'NO_ANSWER');
assert.ok(Date.now() - began > 29_000 && Date.now() - began < 35_000);

// The flow of the README: an order becomes shipped, and its customer hears about it.
const string = (field, more = {}) => ({ field, type: 'string', meta: { interface: 'input', width: 'half' }, schema: {}, ...more });
await api('POST', '/collections', { collection: 'orders', meta: { icon: 'local_shipping' }, schema: {}, fields: [string('id', { type: 'integer', meta: { hidden: true }, schema: { is_primary_key: true, has_auto_increment: true } }), string('customer'), string('phone'), string('status')] });
await api('POST', '/items/orders', { customer: 'Sara', phone: '0020 100 123 4567', status: 'new' });
const story = await flow('Order shipped', 'event', { type: 'action', scope: ['items.update'], collections: ['orders'] }, [
  { key: 'is_shipped', name: 'Is it shipped?', type: 'condition', options: { filter: { $trigger: { payload: { status: { _eq: 'shipped' } } } } }, x: 20, y: 1, resolve: 'order' },
  { key: 'order', name: 'The order', type: 'item-read', options: { collection: 'orders', permissions: '$full', key: ['{{ $trigger.keys[0] }}'] }, x: 39, y: 1, resolve: 'whatsapp' },
  { key: 'whatsapp', name: 'Tell the customer', type: TYPE, options: { ...template, to: '{{ order.phone }}', variables: [{ value: '{{ order.customer }}' }, { value: '{{ order.id }}' }], reference: 'order-{{ order.id }}-shipped' }, x: 20, y: 18, reject: 'reason' },
  { key: 'reason', name: 'Not sent', type: 'log', options: { message: 'WhatsApp: {{ $last.message }}' }, x: 39, y: 18 },
]);
const count = calls().length;
await api('PATCH', '/items/orders/1', { customer: 'Sara' });
await api('PATCH', '/items/orders/1', { status: 'shipped' });
for (let left = 20; calls().length === count && left; left--) await wait(500);
await wait(1000);
assert.deepEqual(calls().slice(count).map(call => call.body), [{ to: '201001234567', reference: 'order-1-shipped', template: 'order_shipped', language: 'en', variables: ['Sara', '1'] }]);
const kept = JSON.stringify(await log(story.id));
assert.match(kept, /wamid\.test/);
assert.ok(!kept.includes('abk_test'), 'the key is in the log');

// The failure path: a number without a country code.
await api('POST', '/items/orders', { customer: 'Omar', phone: '01001234567', status: 'new' });
await api('PATCH', '/items/orders/2', { status: 'shipped' });
for (let left = 20; !run('docker', 'logs', 'directus').includes('WhatsApp: The WhatsApp number') && left; left--) await wait(500);
assert.match(run('docker', 'logs', 'directus'), /WhatsApp: The WhatsApp number has no country code/);
console.log('Every step passed.');

await pictures(version, [
  { name: 'flow', language: 'en-US', flow: story.id, height: 760 },
  { name: 'options', language: 'en-US', flow: story.id, step: story.steps.whatsapp, height: 1500 },
  { name: 'options-ar', language: 'ar-SA', flow: story.id, step: story.steps.whatsapp, height: 1500 },
  { name: 'new', language: 'en-US', flow: story.id, step: '+', height: 1000 },
]);
