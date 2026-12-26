import { createServer } from 'node:https';
import { readFileSync } from 'node:fs';
createServer({ key: readFileSync('/w/key.pem'), cert: readFileSync('/w/cert.pem') }, (req, res) => {
  let b = ''; req.on('data', d => b += d); req.on('end', () => {
    console.log(req.method, req.url, JSON.stringify(req.headers), b);
    if (req.url.includes('hang')) return;
    if (req.url.includes('ok')) { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"success":true,"id":5}'); }
    if (req.url.includes('redir')) { res.writeHead(302, { Location: 'https://example.com/' }); return res.end(); }
    res.writeHead(422, { 'Content-Type': 'application/json', 'Retry-After': '7' }); res.end('{"success":false,"error_code":"BAD_PHONE","message":"رقم","message_en":"The number is not valid"}');
  });
}).listen(443);
