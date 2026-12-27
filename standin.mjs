import { createServer } from 'node:http';
const seen = new Map(); const looks = new Map(); const steps = ['accepted', 'sent', 'delivered', 'read'];
createServer(async (q, s) => {
  let b = ''; for await (const c of q) b += c;
  console.log(q.method, q.url, b);
  s.setHeader('content-type', 'application/json');
  if (q.method === 'GET') { const n = looks.get(q.url) ?? 1; looks.set(q.url, n + 1); return s.end(JSON.stringify({ success: true, id: 1, status: steps[Math.min(n, 3)] })); }
  const { reference } = JSON.parse(b); const duplicate = seen.has(reference); if (!duplicate) seen.set(reference, 900 + seen.size);
  if (!duplicate) { s.statusCode = 503; return s.end(JSON.stringify({ success: false, error_code: 'BUSY', message_en: 'Busy.' })); }
  s.end(JSON.stringify({ success: true, id: seen.get(reference), status: 'accepted', duplicate }));
}).listen(4010, '127.0.0.1');
