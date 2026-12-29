import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage({ deviceScaleFactor: 1 });
for (const n of ['b', 'h']) { await p.setViewportSize({ width: 1200, height: 800 }); await p.goto(`file://${process.cwd()}/art/cover-${n}.html`); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `../out/${n}/cover.png` }); }
const q = await b.newPage({ deviceScaleFactor: 2 });
for (const [n, w] of [['b', 900], ['h', 420]]) { await q.setViewportSize({ width: w, height: 300 }); await q.goto(`file://${process.cwd()}/art/preview-${n}.html`); await q.screenshot({ path: `../out/${n}/preview.png`, fullPage: true }); }
await b.close();
