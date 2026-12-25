import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asSchema, generateText, streamText } from 'ai';
import * as mocks from 'ai/test';
import { ArabyBot } from '@arabybot/sdk';
import { arabyBotTools, phoneTool } from '../index.js';

const TEMPLATES = [
  { name: 'order_shipped', language: 'ar', category: 'UTILITY', status: 'APPROVED', body: 'أهلًا {{1}}، طلبك {{2}} في الطريق.', example: {} },
  { name: 'eid_offer', language: 'ar', category: 'MARKETING', status: 'APPROVED', body: 'عرض العيد', example: {} },
  { name: 'draft', language: 'ar', category: 'UTILITY', status: 'PENDING', body: '…', example: {} },
];

/** ArabyBot's API as its documentation describes it. */
function api() {
  const calls = [];
  const seen = new Map();
  const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const fetch = async (url, { method, body }) => {
    const path = new URL(url).pathname.replace('/api/v1', '');
    const sent = body ? JSON.parse(body) : null;
    calls.push({ method, path, sent });
    if (path === '/templates') return answer(200, { success: true, templates: TEMPLATES });
    if (path === '/messages/77') return answer(200, { success: true, id: 77, message_id: 'wamid', to: '966501234567', status: 'read', reference: null, created_at: 'x', updated_at: '2026-12-25 03:00:00' });
    if (path === '/messages/text' && sent.text === 'late') return answer(422, { success: false, error_code: 'WINDOW_CLOSED', message: 'مرّت 24 ساعة', message_en: 'More than 24 hours have passed since the customer\'s last message.' });
    const duplicate = seen.has(sent.reference);
    if (!duplicate) seen.set(sent.reference, 9000 + seen.size);
    return answer(200, { success: true, id: seen.get(sent.reference), message_id: 'wamid', status: 'accepted', to: sent.to, ...(duplicate ? { duplicate: true } : {}) });
  };
  return { calls, client: new ArabyBot({ sendKey: 'abk_example', fetch, maxRetries: 0 }) };
}

const kit = (options = {}) => {
  const { calls, client } = api();
  const tools = arabyBotTools({ client, recipients: ['+966 50 123 4567'], ...options });
  return { calls, tools, run: (name, args, toolCallId = 'call_1') => tools[name].execute(args, { toolCallId, messages: [] }) };
};

test('says who the agent may write to, or does not start', () => {
  assert.throws(() => arabyBotTools({ key: 'abk_example' }), /recipients/);
  assert.throws(() => arabyBotTools({ key: 'abk_example', recipients: 'everyone' }), /recipients/);
});

test('every tool has a description and a schema a model can read', async () => {
  const { tools } = kit();
  assert.deepEqual(Object.keys(tools), ['whatsappTemplates', 'sendWhatsappTemplate', 'sendWhatsappText', 'whatsappMessageStatus', 'readPhoneNumber']);
  for (const t of Object.values(tools)) {
    assert.ok(t.description.length > 30 && t.description.length < 400);
    assert.equal((await asSchema(t.inputSchema).jsonSchema).type, 'object');
  }
});

test('lists approved templates only, and only the ones allowed', async () => {
  assert.deepEqual((await kit().run('whatsappTemplates', {})).templates.map(t => t.name), ['order_shipped', 'eid_offer']);
  assert.deepEqual((await kit({ templates: ['order_shipped'] }).run('whatsappTemplates', {})).templates.map(t => t.name), ['order_shipped']);
});

test('sends a template with its variables', async () => {
  const { calls, run } = kit();
  const answer = await run('sendWhatsappTemplate', { to: '00966 50 123 4567', template: 'order_shipped', language: 'ar', variables: ['سارة', '1042'] });
  assert.equal(answer.status, 'accepted');
  const { reference, ...rest } = calls.at(-1).sent;
  assert.deepEqual(rest, { to: '966501234567', template: 'order_shipped', language: 'ar', variables: ['سارة', '1042'] });
  assert.match(reference, /^ai-[0-9a-f]{40}$/);
});

test('the same tool call never sends twice', async () => {
  const { run } = kit();
  const message = { to: '966501234567', text: 'Hello' };
  const first = await run('sendWhatsappText', message);
  const again = await run('sendWhatsappText', message);
  assert.equal(again.duplicate, true);
  assert.equal(again.id, first.id);
  assert.equal((await run('sendWhatsappText', message, 'call_2')).duplicate, undefined);
});

test('refuses numbers and templates outside the lists before calling ArabyBot', async () => {
  const { calls, run } = kit({ templates: ['order_shipped'] });
  assert.equal((await run('sendWhatsappText', { to: '201001234567', text: 'Hi' })).code, 'recipient_not_allowed');
  assert.equal((await run('sendWhatsappText', { to: 'Sara', text: 'Hi' })).code, 'invalid_number');
  assert.equal(calls.length, 0);
  assert.equal((await run('sendWhatsappTemplate', { to: '966501234567', template: 'eid_offer' })).code, 'no_such_template');
  assert.deepEqual(calls.map(c => c.path), ['/templates']);
});

test('an invented template or a missing variable is answered with the real ones, and nothing is sent', async () => {
  const { calls, run } = kit();
  const invented = await run('sendWhatsappTemplate', { to: '966501234567', template: 'order_status', variables: ['1042'] });
  assert.equal(invented.code, 'no_such_template');
  assert.match(invented.error, /order_shipped.*طلبك/s);
  assert.doesNotMatch(invented.error, /draft/);
  const short = await run('sendWhatsappTemplate', { to: '966501234567', template: 'order_shipped', variables: ['1042'] });
  assert.equal(short.code, 'variables_do_not_fit');
  assert.match(short.error, /needs 2 variables and got 1/);
  assert.equal((await run('sendWhatsappTemplate', { to: '966501234567', template: 'order_shipped', language: 'fr' })).code, 'no_such_template');
  assert.equal(calls.filter(c => c.sent).length, 0);
  assert.equal(calls.length, 1); // the list was read once for three tries
});

test('a function can decide, and texts can be turned off', async () => {
  const asked = [];
  const { run, tools } = kit({ texts: false, recipients: async number => { asked.push(number); return number.startsWith('20'); } });
  assert.equal(tools.sendWhatsappText, undefined);
  assert.equal((await run('sendWhatsappTemplate', { to: '+20 100 123 4567', template: 'order_shipped', variables: ['سارة', '1042'] })).status, 'accepted');
  assert.equal((await run('sendWhatsappTemplate', { to: '966501234567', template: 'order_shipped' })).code, 'recipient_not_allowed');
  assert.deepEqual(asked, ['201001234567', '966501234567']);
});

test('a refusal from ArabyBot reaches the model as an answer', async () => {
  const answer = await kit().run('sendWhatsappText', { to: '966501234567', text: 'late' });
  assert.equal(answer.code, 'WINDOW_CLOSED');
  assert.ok(answer.error.length > 10);
});

test('reads a message\'s status', async () => {
  assert.deepEqual(await kit().run('whatsappMessageStatus', { id: 77 }), { id: 77, to: '966501234567', status: 'read', updated_at: '2026-12-25 03:00:00' });
});

test('generateText runs a tool, and a call without its text never reaches it', async () => {
  const Model = mocks.MockLanguageModelV4 ?? mocks.MockLanguageModelV3 ?? mocks.MockLanguageModelV2;
  const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } };
  const ask = async input => {
    const { tools, calls } = kit();
    const model = new Model({
      doGenerate: async () => ({
        content: [{ type: 'tool-call', toolCallId: 'call_9', toolName: 'sendWhatsappText', input: JSON.stringify(input) }],
        finishReason: Model === mocks.MockLanguageModelV2 ? 'tool-calls' : { unified: 'tool-calls', raw: 'tool_calls' },
        usage: Model === mocks.MockLanguageModelV2 ? { inputTokens: 1, outputTokens: 1, totalTokens: 2 } : usage,
        warnings: [],
      }),
    });
    return { calls, result: await generateText({ model, tools, prompt: 'Say hello to Sara' }) };
  };
  const good = await ask({ to: '966501234567', text: 'أهلًا سارة' });
  assert.equal(good.result.toolResults[0].output.status, 'accepted');
  assert.equal(good.calls.length, 1);
  assert.equal((await ask({ to: '966501234567' })).calls.length, 0);
});

test('streamText runs a tool too', async () => {
  const Model = mocks.MockLanguageModelV4 ?? mocks.MockLanguageModelV3 ?? mocks.MockLanguageModelV2;
  const old = Model === mocks.MockLanguageModelV2;
  const parts = [
    { type: 'stream-start', warnings: [] },
    { type: 'tool-call', toolCallId: 'call_7', toolName: 'sendWhatsappText', input: JSON.stringify({ to: '966501234567', text: 'أهلًا سارة' }) },
    old
      ? { type: 'finish', finishReason: 'tool-calls', usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 } }
      : { type: 'finish', finishReason: { unified: 'tool-calls', raw: 'tool_calls' }, usage: { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } } },
  ];
  const model = new Model({ doStream: async () => ({ stream: new ReadableStream({ start(c) { parts.forEach(p => c.enqueue(p)); c.close(); } }) }) });
  const result = streamText({ model, tools: kit().tools, prompt: 'Go' });
  await result.consumeStream();
  const [answer] = await result.toolResults;
  assert.equal(answer.output.status, 'accepted');
});

test('reads a phone number as people type it (live)', { skip: !process.env.LIVE }, async () => {
  const read = args => phoneTool().execute(args, { toolCallId: 'x', messages: [] });
  assert.deepEqual(await read({ number: '٠١٠٠ ١٢٣ ٤٥٦٧', country: 'EG' }), { valid: true, type: 'mobile', country: 'Egypt', e164: '+201001234567', international: '+20 10 01234567' });
  assert.equal((await read({ number: '0100', country: 'EG' })).valid, false);
  assert.equal((await read({ number: '0501234567' })).reason, 'country_needed');
});
