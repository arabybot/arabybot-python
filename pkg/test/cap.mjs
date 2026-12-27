// Run by cap.sh. Makes a site key on the test server, presses the button in a browser, then asks the PHP file.
import http from 'node:http';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { whatsappLinkGuard } from '../index.js';

const { CAP_URL: cap, CAP_ADMIN_KEY: admin_key, CHROME, PHP = 'php' } = process.env, shots = process.argv[2];
const call = async (path, body, headers = {}) => (await fetch(cap + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })).json();
const session = await call('/auth/login', { admin_key });
assert.ok(session.success, 'signed in on the test server');
const bearer = { authorization: 'Bearer ' + btoa(JSON.stringify({ token: session.session_token, hash: session.hashed_token })) };
const { siteKey, secretKey } = await call('/server/keys', { name: 'test' }, bearer);
assert.ok(siteKey && secretKey, 'a site key was made');
const endpoint = `${cap}/${siteKey}/`, options = { service: 'cap', endpoint, secret: secretKey, phone: '201001234567', text: 'أهلًا' };

const button = (lang, to, more = '') => `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><meta charset="utf-8"><title>t</title><style>body{font:18px/1.7 Tahoma,sans-serif;padding:24px}button,a.chat{font:inherit;padding:12px 22px;border:0;border-radius:12px;background:#0b7a4b;color:#fff;text-decoration:none}</style><button class="chat" data-whatsapp-guard="${to}" data-service="cap" data-endpoint="${endpoint}" data-open="no" ${more}>WhatsApp</button><script src="/guard.js"></script>`;
const guards = { '/w': whatsappLinkGuard(options), '/wrong': whatsappLinkGuard({ ...options, secret: 'sk-not-the-secret' }) };
const pages = { '/ar': button('ar', '/w'), '/en': button('en', '/w', 'data-theme="dark"'), '/no': button('fr', '/wrong') };
let last;
const server = http.createServer(async (q, r) => {
  if (pages[q.url]) return r.writeHead(200, { 'content-type': 'text/html' }).end(pages[q.url]);
  if (q.url === '/guard.js') return r.writeHead(200, { 'content-type': 'text/javascript' }).end(fs.readFileSync(new URL('../browser/guard.js', import.meta.url)));
  if (!guards[q.url]) return r.writeHead(404).end();
  const parts = []; for await (const p of q) parts.push(p);
  last = JSON.parse(Buffer.concat(parts)).token;
  const a = await guards[q.url](new Request('http://localhost' + q.url, { method: q.method, headers: q.headers, body: Buffer.concat(parts) }));
  r.writeHead(a.status, Object.fromEntries(a.headers)).end(await a.text());
}).listen(0);
await new Promise((ok) => server.once('listening', ok));
const at = `http://localhost:${server.address().port}`, browser = await chromium.launch({ executablePath: CHROME });
const php = (token, secret = secretKey) => JSON.parse(execFileSync(PHP, ['-r', `require '${new URL('../php/whatsapp-link-guard.php', import.meta.url).pathname}'; echo json_encode(whatsapp_link_guard_decide(json_decode($argv[1], true), 'POST', ['cap-token' => $argv[2]]));`, JSON.stringify({ ...options, secret }), token]));
try {
  for (const lang of ['ar', 'en']) {
    const tab = await browser.newPage({ viewport: { width: 460, height: 230 } }), outside = [], errors = [];
    tab.on('request', (q) => { if (!q.url().startsWith(at)) outside.push(q.url()); }); tab.on('pageerror', (e) => errors.push(String(e)));
    await tab.goto(`${at}/${lang}`); await tab.waitForTimeout(300);
    assert.equal(outside.length, 0, 'nothing is loaded from outside before the click'); assert.ok(!/1001234567/.test(await tab.content()));
    await tab.click('button'); await tab.waitForSelector('cap-widget'); await tab.waitForTimeout(150); if (shots) await tab.screenshot({ path: `${shots}/cap-${lang}-1.png` });
    await tab.waitForSelector('a.chat', { timeout: 60000 }); if (shots) await tab.screenshot({ path: `${shots}/cap-${lang}-2.png` });
    assert.equal(await tab.getAttribute('a.chat', 'href'), 'https://wa.me/201001234567?text=' + encodeURIComponent('أهلًا')); assert.deepEqual(errors, []);
    await tab.close();
  }
  console.log('ok: one press, the number arrives, Arabic and English');
  assert.equal((await guards['/w'](new Request('http://localhost/w', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: last }) }))).status, 403);
  console.log('ok: a token is good once');

  const tab = await browser.newPage({ viewport: { width: 460, height: 230 } });
  await tab.goto(`${at}/no`); await tab.click('button'); await tab.waitForFunction(() => /Réessayez/.test(document.body.textContent), null, { timeout: 60000 }); if (shots) await tab.screenshot({ path: `${shots}/cap-fr-refused.png` });
  assert.equal(await tab.isEnabled('button'), true); assert.ok(!/1001234567/.test(await tab.content()));
  console.log('ok: refused by the server, no number, the button works again');

  // The refused try above did not use the token up, because the secret was wrong.
  assert.equal(php(last, 'sk-not-the-secret')[0], 403);
  const [status, body] = php(last); assert.equal(status, 200); assert.equal(body.number, '+201001234567'); assert.equal(php(last)[0], 403);
  console.log('ok: the PHP file with the same server');
} finally { await browser.close(); server.close(); }
