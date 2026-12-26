// Stands in for app.arabybot.com, with the answers its documentation gives. No message is sent.
import { appendFileSync, readFileSync } from 'node:fs';
import { createServer } from 'node:https';

const TEMPLATES = [
  { name: 'order_shipped', language: 'en', category: 'UTILITY', status: 'APPROVED', body: 'Hello {{1}}, your order {{2}} is on its way.', example: { to: '966XXXXXXXX', template: 'order_shipped', language: 'en', variables: ['…', '…'] } },
  { name: 'new_offer', language: 'en', category: 'MARKETING', status: 'PENDING', body: 'Hi', example: { to: '966XXXXXXXX', template: 'new_offer', language: 'en', variables: [] } },
];
const seen = new Map();

function answer({ method, url, headers }, body) {
  if (headers.authorization !== 'Bearer abk_test') return [401, { success: false, error_code: 'INVALID_KEY' }];
  if (method === 'GET' && url.startsWith('/api/v1/templates')) return [200, { success: true, templates: TEMPLATES }];
  if (body.reference && seen.has(body.reference)) return [200, { ...seen.get(body.reference), duplicate: true }];
  if (url === '/api/v1/messages/template') {
    const template = TEMPLATES.find(one => one.name === body.template);
    if (!template) return [404, { success: false, error_code: 'TEMPLATE_NOT_FOUND' }];
    if (template.status !== 'APPROVED') return [409, { success: false, error_code: 'TEMPLATE_NOT_APPROVED' }];
    if (template.example.variables.length !== body.variables.length) return [422, { success: false, error_code: 'BAD_VALUES' }];
  } else if (url !== '/api/v1/messages/text') return [404, {}];
  else if (body.text.includes('too late')) return [422, { success: false, error_code: 'META_REFUSED', meta_code: 131047 }];
  const sent = { success: true, id: 512 + seen.size, message_id: 'wamid.test', status: 'accepted', to: body.to };
  seen.set(body.reference ?? Symbol('none'), sent);
  return [200, sent];
}

createServer({ key: readFileSync('/work/key.pem'), cert: readFileSync('/work/cert.pem') }, async (request, response) => {
  let text = '';
  for await (const part of request) text += part;
  const body = JSON.parse(text || 'null');
  appendFileSync('/work/calls', JSON.stringify({ method: request.method, url: request.url, body }) + '\n');
  if (body?.text === 'nobody answers') return;
  const [status, data] = answer(request, body);
  response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
}).listen(443);
