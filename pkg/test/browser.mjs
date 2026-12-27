// The button in a real browser: CHROME=/path/to/chrome node test/browser.mjs [folder for pictures]
// Turnstile runs with its public test key, which passes on its own. hCaptcha's widget is replaced by a stand-in that
// hands over the public test token, so no box is ticked; the token is checked by hCaptcha itself.
import http from 'node:http';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { whatsappLinkGuard } from '../index.js';

const guards = {
  '/turnstile': whatsappLinkGuard({ secret: '1x0000000000000000000000000000000AA', phone: '201001234567', text: 'أهلًا، عندي سؤال' }),
  '/refused': whatsappLinkGuard({ secret: '2x0000000000000000000000000000000AA', phone: '201001234567' }),
  '/hcaptcha': whatsappLinkGuard({ service: 'hcaptcha', secret: '0x0000000000000000000000000000000000000000', contacts: { sales: { phone: '201001234567' }, help: { phone: '966501234567' } } }),
};
const page = (lang, dir, button) => `<!doctype html><html lang="${lang}" dir="${dir}"><meta charset="utf-8"><title>t</title><style>body{font:18px/1.7 Tahoma,sans-serif;padding:24px}button,a.chat{font:inherit;padding:12px 22px;border:0;border-radius:12px;background:#0b7a4b;color:#fff;text-decoration:none}</style><p>…</p>${button}<script src="/guard.js"></script>`;
const pages = {
  '/ar': page('ar', 'rtl', '<button class="chat" data-whatsapp-guard="/turnstile" data-sitekey="1x00000000000000000000AA" data-open="no">راسلنا على واتساب</button>'),
  '/no': page('fr', 'ltr', '<button class="chat" data-whatsapp-guard="/refused" data-sitekey="1x00000000000000000000AA" data-open="no">Écrivez-nous</button>'),
  '/hc': page('en', 'ltr', '<button class="chat" data-whatsapp-guard="/hcaptcha" data-service="hcaptcha" data-contact="help" data-sitekey="10000000-ffff-ffff-ffff-000000000001">Chat on WhatsApp</button>'),
};
const server = http.createServer(async (q, r) => {
  if (pages[q.url]) return r.writeHead(200, { 'content-type': 'text/html' }).end(pages[q.url]);
  if (q.url === '/guard.js') return r.writeHead(200, { 'content-type': 'text/javascript' }).end(fs.readFileSync(new URL('../browser/guard.js', import.meta.url)));
  if (!guards[q.url]) return r.writeHead(404).end();
  const parts = []; for await (const p of q) parts.push(p);
  const a = await guards[q.url](new Request('http://localhost' + q.url, { method: q.method, headers: q.headers, body: q.method === 'POST' ? Buffer.concat(parts) : undefined }));
  r.writeHead(a.status, Object.fromEntries(a.headers)).end(await a.text());
}).listen(0);
await new Promise((ok) => server.once('listening', ok));
const at = `http://localhost:${server.address().port}`, shots = process.argv[2];
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const open = async (path) => {
  const tab = await browser.newPage({ viewport: { width: 460, height: 260 } }), outside = [];
  tab.on('request', (q) => { if (!q.url().startsWith(at)) outside.push(q.url()); });
  await tab.goto(at + path); await tab.waitForTimeout(300);
  assert.equal(outside.length, 0, 'nothing is loaded from outside before the click');
  assert.ok(!/1001234567|501234567/.test(await tab.content()), 'the number is not in the page');
  return tab;
};
try {
  let tab = await open('/ar'); await tab.click('button'); await tab.waitForTimeout(250); if (shots) await tab.screenshot({ path: shots + '/1.png' });
  await tab.waitForSelector('a.chat', { timeout: 25000 }); if (shots) await tab.screenshot({ path: shots + '/2.png' });
  assert.equal(await tab.getAttribute('a.chat', 'href'), 'https://wa.me/201001234567?text=' + encodeURIComponent('أهلًا، عندي سؤال'));
  assert.equal(await tab.textContent('.whatsapp-guard'), 'افتح واتساب: +201001234567');

  tab = await open('/no'); await tab.click('button'); await tab.waitForFunction(() => /Réessayez/.test(document.body.textContent), null, { timeout: 25000 }); if (shots) await tab.screenshot({ path: shots + '/3.png' });
  assert.equal(await tab.isEnabled('button'), true); assert.ok(!/1001234567/.test(await tab.content()));
  await tab.click('button'); await tab.waitForTimeout(100); assert.equal(await tab.locator('.whatsapp-guard').count(), 1, 'a second try starts clean');

  tab = await open('/hc');
  await tab.route('https://js.hcaptcha.com/**', (route) => { const call = new URL(route.request().url()).searchParams.get('onload'); return route.fulfill({ contentType: 'text/javascript', body: `window.hcaptcha={render:(e,o)=>{e.dataset.hl=o.hl;setTimeout(()=>o.callback('10000000-aaaa-bbbb-cccc-000000000001'),50);return 0}};${call}()` }); });
  await tab.route('https://wa.me/**', (route) => route.fulfill({ contentType: 'text/html', body: 'the chat' }));
  await tab.click('button'); await tab.waitForURL('https://wa.me/966501234567', { timeout: 25000 });
  console.log('browser: 3 pages, all as expected');
} finally { await browser.close(); server.close(); }
