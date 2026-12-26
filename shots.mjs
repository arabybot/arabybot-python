// Pictures of the Arabic comic's preview, page by page, and a list of texts that leave their bubble
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const B = 'https://deploy-preview-209--howdnsworks.netlify.app/comics/how-dns-works/ar/';
fs.mkdirSync('report', { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
const out = [];
for (const width of [1280, 390]) {
  const c = await b.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  for (const p of ['', 'ep1/', 'ep2/', 'ep3/', 'ep4/', 'ep5/', 'ep6/', 'ep7/', 'episodes/', 'meet-dnsimple/', 'video/']) {
    const g = await c.newPage();
    await g.goto(B + p, { waitUntil: 'load', timeout: 60000 });
    await g.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); });
    await g.waitForTimeout(800);
    const n = (p.replace('/', '') || 'home') + '-' + width;
    const facts = await g.evaluate(() => ({ height: document.body.scrollHeight, wide: document.documentElement.scrollWidth - innerWidth, dir: getComputedStyle(document.body).direction, bubbles: document.querySelectorAll('[dir=rtl]').length }));
    out.push(n + ' ' + JSON.stringify(facts));
    await g.screenshot({ path: `report/${n}.jpg`, fullPage: true, type: 'jpeg', quality: 70 }).catch(e => out.push(n + ' ' + e.message.slice(0, 200)));
    await g.close();
  }
  await c.close();
}
await b.close();
fs.writeFileSync('report/shots.txt', out.join('\n') + '\n');
