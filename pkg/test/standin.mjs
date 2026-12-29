// Answers like ArabyBot's send API and sends nothing. /calls/log.jsonl keeps what it was asked, /calls/mode says how to answer.
import { createServer } from 'node:https';
import { appendFileSync, readFileSync } from 'node:fs';
const N = { prestashop_order: 5, prestashop_status: 4, prestashop_tracking: 5, prestashop_new_order: 5 }, templates = [];
for (const name of Object.keys(N)) for (const language of ['en', 'ar']) templates.push({ name, language, status: name === 'prestashop_tracking' && language === 'ar' ? 'PENDING' : 'APPROVED', category: 'UTILITY', body: '', example: { to: '20XXXXXXXXXX', template: name, language, variables: Array.from({ length: N[name] }, (_, i) => 'VALUE_' + (i + 1)) } });
templates.push({ name: 'with_picture', language: 'en', status: 'APPROVED', category: 'MARKETING', body: '', example: { to: '20', template: 'with_picture', language: 'en', header: { link: 'https://example.com/a.jpg' } } });
const mode = () => { try { return readFileSync('/calls/mode', 'utf8').trim(); } catch { return ''; } }, seen = new Map();
createServer({ cert: readFileSync('/calls/c.pem'), key: readFileSync('/calls/k.pem') }, (q, r) => {
  let text = ''; q.on('data', (d) => { text += d; }); q.on('end', () => {
    const say = (status, body) => { r.writeHead(status, { 'content-type': 'application/json' }); r.end(JSON.stringify(body)); };
    if (q.headers.authorization !== 'Bearer abk_for_the_trial') return say(401, { success: false, error_code: 'INVALID_KEY', message_en: 'The send key is not right.' });
    if (q.url.endsWith('/me')) return say(200, { success: true, key: 'PrestaShop', numbers: [{ id: 1, number: '201000000001', name: 'Nile Linen' }, { id: 2, number: '966500000002', name: 'Nile Linen KSA' }] });
    if (q.method === 'GET') return say(200, { success: true, templates });
    const b = JSON.parse(text), how = mode(); appendFileSync('/calls/log.jsonl', JSON.stringify({ how, ...b }) + '\n');
    if (how === 'down') return say(503, { success: false, error_code: 'TRY_AGAIN', message_en: 'WhatsApp is busy for a moment.' });
    if (how === 'slow') return void setTimeout(() => say(200, { success: true, id: 1 }), 6000);
    if (how === 'refuse') return say(422, { success: false, error_code: 'BAD_PHONE', message_en: 'The number is not on WhatsApp.' });
    const duplicate = seen.has(b.reference); seen.set(b.reference, 1); say(200, { success: true, id: seen.size, status: 'accepted', duplicate });
  });
}).listen(443);
