// A stand-in for ArabyBot's sending API: no message leaves the machine.
// The last digits of the recipient's number choose the answer.
import { createServer } from 'node:http';

const calls = [];
const sent = new Map(); // reference -> message
const failures = new Map();
const error = (error_code, message_en, more = {}) => ({ success: false, error_code, message: '—', message_en, ...more });

function answer(req, body) {
  if (req.headers.authorization !== 'Bearer abk_test') return [401, error('INVALID_KEY', 'The key is wrong or was revoked.')];
  if (req.method === 'GET') {
    const id = Number(req.url.split('/').pop());
    if (id === 404) return [404, error('NOT_FOUND', 'No message with this id on this account.')];
    return [200, { success: true, id, message_id: 'wamid.TEST', to: '966500000001', status: id === 9 ? 'failed' : 'delivered', reference: null }];
  }
  if (sent.has(body.reference)) return [200, { ...sent.get(body.reference), duplicate: true }];
  switch (body.to.slice(-3)) {
    case '002': return [202, error('UNCERTAIN', 'WhatsApp stopped answering.', { id: 602 })];
    case '003': return [422, error('BAD_PHONE', 'The recipient number is not valid.')];
    case '004': return [409, error('OPTED_OUT', 'The customer turned off marketing messages.')];
    case '005': {
      const n = (failures.get(body.reference) || 0) + 1;
      failures.set(body.reference, n);
      if (n < 3) return [503, error('TRY_AGAIN', 'Repeat the same request after a minute.')];
      break;
    }
    case '007': return [409, error('TEMPLATE_NOT_APPROVED', 'The template is in review.')];
  }
  const message = { success: true, id: 500 + sent.size, message_id: 'wamid.TEST', status: 'accepted', to: body.to };
  sent.set(body.reference, message);
  return [200, message];
}

createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    if (req.url === '/calls') return res.end(JSON.stringify(calls));
    const body = raw ? JSON.parse(raw) : null;
    calls.push({ method: req.method, url: req.url, body });
    const [status, json] = answer(req, body);
    res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(json));
  });
}).listen(8099, () => console.log('stand-in API on port 8099'));
