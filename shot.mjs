import { chromium } from 'playwright'; import fs from 'fs';
const b = await chromium.launch(); const errs=[];
const go = async (f, n, w, h, act) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => errs.push(n+' '+e.message)); p.on('requestfailed', r => errs.push(n+' '+r.url())); await p.goto('file://' + process.cwd() + '/' + f); await p.waitForTimeout(900); if (act) await act(p); await p.screenshot({ path: '../out/' + n + '.png', fullPage: !act }); console.log(n, await p.evaluate(() => JSON.stringify({ dir: document.documentElement.dir, over: document.documentElement.scrollWidth - innerWidth }))); await p.close(); };
await go('d-ar/classes/LimitedCache.html', 'ar-cache', 1100, 900); await go('d-ar/classes/OrderStore.html', 'ar-class', 1000, 900); await go('d-ar/hierarchy.html', 'ar-hier', 1000, 600); await go('d-ar/functions/findOrder.html', 'ar-fn', 390, 844);
await go('d-ar/index.html', 'ar-dark', 1100, 700, async p => { await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; document.querySelectorAll('details').forEach(d => d.open = true); }); await p.waitForTimeout(300); });
await go('d-en/index.html', 'en-index', 1100, 700); await go('d-en/functions/findOrder.html', 'en-fn', 1100, 700);
console.log('errors', errs); await b.close();
