// the live check of the HTTP/3 guide on a real nginx of our own: HTTP/2, HTTP/3 and HTTP/1.1
import { chromium, firefox, webkit } from 'playwright'; import { writeFileSync } from 'node:fs';
const out = {}; const spki = process.argv[2];
const go = async (name, launch, urls, shot) => { try { const b = await launch(); const c = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 800 } }); const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 160))); const L = [];
  const read = () => p.evaluate(() => [document.getElementById('h3c-p').textContent, document.getElementById('h3c-t').textContent, [...document.querySelectorAll('#h3c-l li')].map((x) => x.textContent).join(' / ')]);
  for (const u of urls) { await p.goto(u, { waitUntil: 'load' }); await p.waitForTimeout(1200); L.push(await read()); }
  await p.click('#h3c-b'); await p.waitForFunction(() => !document.getElementById('h3c-b').disabled, null, { timeout: 20000 }); L.push(await read()); await p.locator('#h3c').screenshot({ path: `../out/check-${shot}.png` });
  await p.fill('#h3c-r', '150'); L.push(await p.evaluate(() => [document.getElementById('h3c-o').textContent, document.getElementById('h3c-a').textContent, document.getElementById('h3c-c').textContent])); L.push(errs); out[name] = L; await b.close(); } catch (e) { out[name] = String(e).slice(0, 500); } };
const A = 'https://localhost/ah-en.html', R = 'https://localhost/ah-ar.html';
await go('chrome http/2', () => chromium.launch({ channel: 'chrome' }), [A, A, R], 'chrome-h2-ar');
await go('chrome http/3', () => chromium.launch({ channel: 'chrome', args: ['--origin-to-force-quic-on=localhost:443', '--ignore-certificate-errors-spki-list=' + spki] }), [A, R], 'chrome-h3-ar');
await go('firefox', () => firefox.launch({ firefoxUserPrefs: { 'network.http.http3.disable_when_third_party_roots_found': false } }), [A], 'firefox-en');
await go('webkit', () => webkit.launch(), [A, A], 'webkit-en');
await go('chrome http/1.1', () => chromium.launch({ channel: 'chrome', args: ['--disable-http2'] }), [A], 'chrome-h1-en');
writeFileSync('../out/check.json', JSON.stringify(out, null, 1)); process.exit(0);
