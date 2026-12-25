import { createAgent } from 'langchain';
import { ChatOllama } from '@langchain/ollama';
import { ArabyBot } from '@arabybot/sdk';
import { ArabyBotToolkit } from '@arabybot/langchain';
const sent = [];
const fetch = async (url, { body }) => { const p = new URL(url).pathname; const s = body ? JSON.parse(body) : null; if (s) sent.push(s);
  return new Response(JSON.stringify(p.endsWith('/templates') ? { success: true, templates: [{ name: 'order_shipped', language: 'ar', category: 'UTILITY', status: 'APPROVED', body: 'أهلًا {{1}}، طلبك {{2}} في الطريق إليك.' }] } : { success: true, id: 9183, status: 'accepted', to: s?.to }), { status: 200, headers: { 'Content-Type': 'application/json' } }); };
const kit = new ArabyBotToolkit({ client: new ArabyBot({ sendKey: 'abk_example', fetch }), recipients: ['966501234567'] });
const agent = createAgent({ model: new ChatOllama({ model: process.env.MODEL, temperature: 0 }), tools: kit.getTools() });
for (const q of ['Tell Sara (+966 50 123 4567) with a template that order 1042 is on its way.', 'Write to 966501234567 on WhatsApp, in Arabic: the shop is open until 11 tonight.', 'Write "hello" on WhatsApp to +20 100 123 4567', 'Is 01001234567 (Egypt) a mobile number? Give me its international form.']) {
  const t = Date.now();
  const { messages } = await agent.invoke({ messages: [{ role: 'user', content: q }] });
  console.log('Q:', q, `(${Math.round((Date.now() - t) / 1000)} s)`);
  for (const m of messages.slice(1)) {
    if (m.tool_calls?.length) console.log('   calls', JSON.stringify(m.tool_calls.map(c => [c.name, c.args])));
    else console.log('   ' + m.getType() + ':', String(m.content).slice(0, 420).replace(/\n/g, ' '));
  }
}
console.log('SENT', JSON.stringify(sent));
