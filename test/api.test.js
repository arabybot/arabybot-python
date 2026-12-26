import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { phone, rows, text } from '../src/values.js';
import { calls, net } from './sandbox.js';

const { default: operation } = await import('../src/api.js');

const SENT = { success: true, id: 512, message_id: 'wamid.x', status: 'accepted', to: '201001234567' };
const TEMPLATES = {
  success: true,
  templates: [
    { name: 'order_shipped', language: 'ar', status: 'APPROVED', body: 'مرحبًا {{1}}، شحنا طلبك {{2}}', example: { variables: ['…', '…'] } },
    { name: 'order_shipped', language: 'en', status: 'APPROVED', body: 'Hello {{1}}, order {{2}} is on its way', example: { variables: ['…', '…'] } },
    { name: 'new_offer', language: 'en', status: 'PENDING', body: 'Hi', example: {} },
    { name: 'photo', language: 'en', status: 'APPROVED', body: 'Look', example: { variables: [], header: 'https://…' } },
  ],
};
const TEMPLATE = { key: ' abk_test ', to: '+20 100 123 4567', template: 'order_shipped', template_language: 'en', variables: [{ value: 'Sara' }, { value: 1042 }] };
const TEXT = { key: 'abk_test', to: '201001234567', kind: 'text', text: 'Your order is ready.\nSee you!' };

beforeEach(() => {
  calls.length = 0;
  net.answer = () => SENT;
});

const refused = status => { net.answer = (url, { method }) => (method === 'POST' ? status : TEMPLATES); };
const reason = async options => {
  const thrown = await operation.handler(options).then(() => assert.fail('it did not fail'), error => error);
  assert.equal(typeof thrown, 'string');
  assert.ok(!thrown.includes('abk_test'));
  return JSON.parse(thrown);
};

test('sends a template', async () => {
  const result = await operation.handler({ ...TEMPLATE, header: ' https://example.com/a.png ', buttons: ['1042'], reference: 'order-1042', from: '00201112223334' });
  assert.deepEqual(result, { status: 'accepted', id: 512, message_id: 'wamid.x', to: '201001234567', duplicate: false });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://app.arabybot.com/api/v1/messages/template');
  assert.equal(calls[0].headers.Authorization, 'Bearer abk_test');
  assert.deepEqual(calls[0].body, { to: '201001234567', from: '201112223334', reference: 'order-1042', template: 'order_shipped', language: 'en', variables: ['Sara', '1042'], header: 'https://example.com/a.png', buttons: ['1042'] });
});

test('sends only what was filled in', async () => {
  await operation.handler({ key: 'abk_test', to: 201001234567, template: 'hello', template_language: null, variables: null, buttons: undefined, reference: '', from: '', text: 'left over' });
  assert.deepEqual(calls[0].body, { to: '201001234567', template: 'hello', variables: [] });
});

test('sends a text and keeps its lines', async () => {
  net.answer = () => ({ ...SENT, duplicate: true });
  const result = await operation.handler({ ...TEXT, template: 'left_over' });
  assert.equal(result.duplicate, true);
  assert.equal(calls[0].url, 'https://app.arabybot.com/api/v1/messages/text');
  assert.deepEqual(calls[0].body, { to: '201001234567', text: 'Your order is ready.\nSee you!' });
});

test('cleans phone numbers', () => {
  for (const [given, want] of [
    ['+20 100-123 (4567)', '201001234567'], ['0020 100 123 4567', '201001234567'], ['٠٠٢٠١٠٠١٢٣٤٥٦٧', '201001234567'], ['+۹۶۶۵۰۱۲۳۴۵۶۷', '966501234567'], ['\u200e+201001234567\u202c', '201001234567'], [201001234567, '201001234567'],
    ['01001234567', null], ['1234567', null], ['1234567890123456', null], ['undefined', null], [null, null], ['', null], ['me@example.com', null],
  ]) assert.equal(phone(given), want, String(given));
});

test('reads the values of a list', () => {
  assert.deepEqual(rows([{ value: ' two\n words ' }, 'plain', 7, { value: 'undefined' }, null]), ['two words', 'plain', '7', '', '']);
  assert.deepEqual(rows('undefined'), []);
  assert.equal(text('null'), '');
});

test('stops before asking ArabyBot when something is missing', async () => {
  const codes = [];
  for (const options of [
    { ...TEMPLATE, key: 'undefined' }, { ...TEMPLATE, to: 'undefined' }, { ...TEMPLATE, to: '01001234567' }, { ...TEMPLATE, from: '123' }, { ...TEMPLATE, template: '' },
    { ...TEMPLATE, variables: [{ value: 'Sara' }, { value: 'undefined' }] }, { ...TEMPLATE, buttons: [{ value: '' }] }, { ...TEMPLATE, reference: 'x'.repeat(101) }, { ...TEMPLATE, reference: 'order-undefined-shipped' },
    { ...TEXT, text: ' ' }, { ...TEXT, text: 'x'.repeat(4097) },
  ]) codes.push((await reason(options)).code);
  assert.deepEqual(codes, ['NO_KEY', 'BAD_PHONE', 'BAD_PHONE', 'BAD_PHONE', 'NO_TEMPLATE', 'EMPTY_VALUE', 'EMPTY_VALUE', 'BAD_REFERENCE', 'BAD_REFERENCE', 'NO_TEXT', 'TEXT_TOO_LONG']);
  assert.equal(calls.length, 0);
  assert.match((await reason({ ...TEMPLATE, variables: ['a', ''] })).message, /^Variable 2 is empty/);
  await operation.handler({ ...TEMPLATE, reference: 'nullable-undefined1' });
});

test('says what is wrong with the template', async () => {
  refused(404);
  assert.deepEqual(await reason({ ...TEMPLATE, template: 'order_shiped' }), { message: 'There is no template "order_shiped" in the language "en" on this number. Approved ones: order_shipped, photo.', code: 'TEMPLATE_NOT_FOUND', http_status: 404 });
  assert.match((await reason({ ...TEMPLATE, template_language: 'fr' })).message, /It exists in: ar, en\./);
  refused(409);
  assert.match((await reason({ ...TEMPLATE, template: 'new_offer' })).message, /its state is PENDING/);
  refused(422);
  assert.match((await reason({ ...TEMPLATE, variables: ['Sara'] })).message, /has 2 variable\(s\), and the options give 1\. Its text: Hello/);
  assert.equal((await reason({ ...TEMPLATE, template: 'photo', variables: [] })).code, 'BAD_VALUES');
  assert.equal((await reason(TEMPLATE)).code, 'HTTP_422');
});

test('says when the number to send from is not there', async () => {
  net.answer = () => 409;
  assert.equal((await reason({ ...TEMPLATE, from: '201112223334' })).message, '"Send from" is not a number of this ArabyBot account.');
  assert.equal(calls[1].url, 'https://app.arabybot.com/api/v1/templates?from=201112223334');
  assert.match((await reason(TEMPLATE)).message, /^No WhatsApp number is connected/);
});

test('says why for every other refusal', async () => {
  for (const [status, words] of [[401, /does not know this send key/], [402, /subscription/], [403, /Developer tools/], [429, /in a minute/], [500, /in a minute/], [503, /in a minute/], [418, /HTTP 418/], [0, /may or may not have gone/]]) {
    refused(status);
    const { message, http_status, code } = await reason(TEMPLATE);
    assert.match(message, words);
    assert.equal(http_status, status || null);
    assert.equal(code, status ? `HTTP_${status}` : 'NO_ANSWER');
  }
  refused(422);
  assert.match((await reason(TEXT)).message, /within 24 hours/);
  refused('<html>');
  assert.equal((await reason(TEXT)).code, 'NO_ANSWER');
});

test('does not wait for ArabyBot forever', async () => {
  const { sleep } = globalThis.__sandbox;
  net.answer = () => new Promise(() => {});
  globalThis.__sandbox.sleep = async ms => assert.equal(ms, 30_000);
  assert.equal((await reason(TEXT)).code, 'NO_ANSWER');
  globalThis.__sandbox.sleep = sleep;
});
