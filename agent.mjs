import { generateText, isStepCount } from 'ai';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { ArabyBot } from '@arabybot/sdk';
import { arabyBotTools, phoneTool } from '@arabybot/ai-sdk';
const model = createOpenAICompatible({ name: 'local', baseURL: 'http://127.0.0.1:11434/v1' })(process.env.MODEL);
const sent = [];
const fetch = async (url, { body }) => { const p = new URL(url).pathname; const s = body ? JSON.parse(body) : null; if (s) sent.push(s);
  return new Response(JSON.stringify(p.endsWith('/templates') ? { success: true, templates: [{ name: 'order_shipped', language: 'ar', category: 'UTILITY', status: 'APPROVED', body: 'أهلًا {{1}}، طلبك {{2}} في الطريق إليك.' }] } : { success: true, id: 9183, status: 'accepted', to: s?.to }), { status: 200, headers: { 'Content-Type': 'application/json' } }); };
const tools = arabyBotTools({ client: new ArabyBot({ sendKey: 'abk_example', fetch }), recipients: ['966501234567'] });
const show = (q, r, t) => {
  console.log('Q:', q, `(${Math.round((Date.now() - t) / 1000)} s)`);
  for (const s of r.steps) { for (const c of s.toolCalls) console.log('   call', c.toolName, JSON.stringify(c.input)); for (const o of s.toolResults) console.log('   got', JSON.stringify(o.output).slice(0, 300)); }
  console.log('   says:', r.text.slice(0, 400).replace(/\n/g, ' '));
};
const { streamText, ToolLoopAgent } = await import('ai');
{ const s = streamText({ model, temperature: 0, prompt: 'Write "The shop is open until 11 tonight." to 966501234567 on WhatsApp.', tools, stopWhen: isStepCount(5) }); let n = 0; for await (const c of s.textStream) n += c.length; console.log('STREAM', (await s.steps).flatMap(x => x.toolResults).map(r => JSON.stringify(r.output)).join(' '), 'letters', n); }
{ const agent = new ToolLoopAgent({ model, tools: { readPhoneNumber: phoneTool() } }); console.log('AGENT', (await agent.generate({ prompt: 'Write 0100 123 4567 from Egypt in its international form.' })).text.slice(0, 160)); }
// A person says yes first.
const before = sent.length; const toolApproval = { sendWhatsappTemplate: 'user-approval', sendWhatsappText: 'user-approval' };
const messages = [{ role: 'user', content: 'Write "Your order is ready." to 966501234567 on WhatsApp.' }];
const paused = await generateText({ model, temperature: 0, messages, tools, toolApproval, stopWhen: isStepCount(5) });
const asks = paused.content.filter(p => p.type === 'tool-approval-request');
console.log('PAUSED', JSON.stringify(asks.map(a => [a.toolCall.toolName, a.toolCall.input])), 'sent since:', sent.length - before);
messages.push(...paused.responseMessages, { role: 'tool', content: asks.map(a => ({ type: 'tool-approval-response', approvalId: a.approvalId, approved: true })) });
const done = await generateText({ model, temperature: 0, messages, tools, toolApproval, stopWhen: isStepCount(5) });
console.log('AFTER YES sent since:', sent.length - before, '|', done.text.slice(0, 200));
