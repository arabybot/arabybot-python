// Runs the connector on a real Camunda against the stand-in API. See README, "Tests".
import { readFileSync, readdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';

const camunda = process.env.CAMUNDA_URL || 'http://localhost:8080';
const mock = 'http://localhost:8099';
const mockForCamunda = process.env.MOCK_URL || mock; // the stand-in as the connector runtime reaches it
const run = randomUUID().slice(0, 8);
const here = new URL('.', import.meta.url);
const json = async (r) => { const t = await r.text(); if (!r.ok) throw new Error(`HTTP ${r.status} ${t.slice(0, 400)}`); return t ? JSON.parse(t) : null; };
const api = (path, body, limit = 30000) => fetch(camunda + path, { signal: AbortSignal.timeout(limit), method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(json);
const calls = async (reference) => (await (await fetch(mock + '/calls')).json()).filter((c) => c.body?.reference === reference);

// The tests call the stand-in and do not wait minutes between retries.
const local = (xml) => xml.replaceAll('https://app.arabybot.com', mockForCamunda).replaceAll('PT1M', 'PT1S').replaceAll('PT10M', 'PT1S');
const form = new FormData();
for (const f of readdirSync(new URL('processes/', here))) form.append('resources', new Blob([local(readFileSync(new URL('processes/' + f, here), 'utf8'))]), f);
form.append('resources', new Blob([local(readFileSync(new URL('../examples/order-confirmation.bpmn', here), 'utf8'))]), 'order-confirmation.bpmn');
await json(await fetch(camunda + '/v2/deployments', { method: 'POST', body: form }));

const start = (id, variables, wait = 45000) => api('/v2/process-instances', { processDefinitionId: id, variables, awaitCompletion: true, requestTimeout: wait, fetchVariables: ['whatsapp', 'path'] }, wait + 5000).then((r) => r.variables);
let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed += 1; console.log('ok   ' + name); } catch (e) { failed += 1; console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n').slice(0, 12).join('\n     ')); }
}

await test('a template goes out with its variables, language and reference', async () => {
  const ref = `${run}-1`;
  const v = await start('test-template', { phone: '966500000001', orderNumber: 1042, ref });
  assert.equal(v.path, 'sent'); assert.equal(v.whatsapp.status, 'accepted'); assert.equal(v.whatsapp.duplicate, false); assert.ok(v.whatsapp.id > 0);
  const [c, ...rest] = await calls(ref);
  assert.equal(rest.length, 0); assert.equal(c.url, '/api/v1/messages/template');
  assert.deepEqual(c.body, { to: '966500000001', template: 'order_confirmed', language: 'en', reference: ref, variables: ['Sara', '1042'] });
});
await test('a recipient that is a number, not a text, is sent as text', async () => {
  const ref = `${run}-1b`;
  await start('test-template', { phone: 966500000001, orderNumber: 7, ref });
  assert.equal((await calls(ref))[0].body.to, '966500000001');
});
await test('the same reference is not sent twice', async () => {
  const ref = `${run}-1`;
  const v = await start('test-template', { phone: '966500000001', orderNumber: 1042, ref });
  assert.equal(v.path, 'sent'); assert.equal(v.whatsapp.duplicate, true);
});
await test('header, buttons and the sending number', async () => {
  const ref = `${run}-2`;
  await start('test-template-full', { phone: '966500000001', orderNumber: 1042, ref });
  assert.deepEqual((await calls(ref))[0].body, { to: '966500000001', template: 'order_confirmed', language: 'ar', reference: ref, variables: ['Sara', '1042'], header: { link: 'https://example.com/invoice.pdf', filename: 'Invoice 1042.pdf' }, buttons: ['1042'], from: '966500000999' });
});
await test('a text message', async () => {
  const ref = `${run}-3`;
  const v = await start('test-text', { phone: '966500000001', guests: 4, ref });
  assert.equal(v.path, 'sent');
  const [c] = await calls(ref);
  assert.equal(c.url, '/api/v1/messages/text'); assert.deepEqual(c.body, { to: '966500000001', text: 'Your table for 4 is ready', reference: ref });
});
await test('the status of a message', async () => {
  const v = await start('test-status', { messageId: 512 });
  assert.equal(v.path, 'sent'); assert.equal(v.whatsapp.id, 512); assert.equal(v.whatsapp.status, 'delivered');
});
await test('no answer from WhatsApp takes its own path, with the ID, and is not repeated', async () => {
  const ref = `${run}-4`;
  const v = await start('test-template', { phone: '966500000002', orderNumber: 1, ref });
  assert.equal(v.path, 'uncertain'); assert.equal(v.whatsapp.id, 602); assert.equal((await calls(ref)).length, 1);
});
for (const [phone, code] of [['966500000003', 'BAD_PHONE'], ['966500000004', 'OPTED_OUT']]) {
  await test(`${code} takes the "not sent" path at once`, async () => {
    const ref = `${run}-${code}`;
    const v = await start('test-template', { phone, orderNumber: 1, ref });
    assert.equal(v.path, 'not sent'); assert.equal(v.whatsapp.errorCode, code); assert.equal((await calls(ref)).length, 1);
  });
}
await test('a busy moment is retried until it works', async () => {
  const ref = `${run}-5`;
  const v = await start('test-template', { phone: '966500000005', orderNumber: 1, ref });
  assert.equal(v.path, 'sent'); assert.equal((await calls(ref)).length, 3);
});
await test('a template that is not approved stops at once and does not retry', async () => {
  const ref = `${run}-7`;
  await assert.rejects(start('test-template', { phone: '966500000007', orderNumber: 1, ref }, 9000));
  assert.equal((await calls(ref)).length, 1);
});
await test('the example process ends when the message was delivered', async () => {
  const v = await start('order-confirmation-whatsapp', { customerPhone: '966500000001', customerName: 'Sara', orderNumber: `${run}-9` });
  assert.equal(v.whatsapp.status, 'delivered');
});
await test('the example process waits and reads the status when WhatsApp did not answer', async () => {
  const v = await start('order-confirmation-whatsapp', { customerPhone: '966500000002', customerName: 'Sara', orderNumber: `${run}-10` });
  assert.equal(v.whatsapp.id, 602); assert.equal(v.whatsapp.status, 'delivered');
});
console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
