// the drafts in the three engines: both languages, phone and desktop, the live parts used for real
import { chromium, firefox, webkit } from 'playwright'; import { readFileSync, writeFileSync } from 'node:fs';
const out = {}; const ENG = [['chrome', () => chromium.launch({ channel: 'chrome' })], ['firefox', () => firefox.launch()], ['webkit', () => webkit.launch()]];
for (const [n, l] of ENG) { const b = await l(); out[n] = { version: b.version() };
  for (const lang of ['en', 'ar']) for (const w of [360, 1280]) { const k = `${lang}-${w}`; try {
    const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
    const u = 'https://arabybot.com/draft-preview'; await p.route(u, (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: readFileSync(`pages/ab-${lang}.html`, 'utf8') })); await p.goto(u, { waitUntil: 'load' }); await p.waitForTimeout(700);
    const read = () => p.evaluate(() => ({ now: document.getElementById('ls-m').textContent, verdict: document.getElementById('ls-v').textContent, cls: document.getElementById('ls-v').className, sim: document.getElementById('ls-c2').textContent, two: document.getElementById('ls-two').hidden }));
    const r = { start: await read() }; await p.locator('#ls-demo').screenshot({ path: `../out/ab-${n}-${k}.png` });
    for (const x of ['fa', 'ur', 'en']) { await p.click(`#ls-demo [data-l=${x}]`); r[x] = await read(); } await p.click('#ls-demo [data-l=ur]'); await p.fill('#ls-r', '-8'); r.negative = await read(); await p.fill('#ls-r', '0'); r.zero = await read();
    await p.fill('#ls-k', '6'); r.kashida = await p.evaluate(() => document.getElementById('ls-kn').textContent); r.wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); r.errs = errs; out[n]['ab-' + k] = r; await p.close();
  } catch (e) { out[n]['ab-' + k] = String(e).slice(0, 300); } }
  await b.close(); }
writeFileSync('../out/pages.json', JSON.stringify(out, null, 1)); process.exit(0);
