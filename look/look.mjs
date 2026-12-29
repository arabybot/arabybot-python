import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const n = process.argv[2], pages = [['start',''],['list','?do=domain_expiry'],['edit','?do=domain_expiry&act=edit&id=1']];
mkdirSync('../out/shots', { recursive: true });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 1.5 });
await p.goto('http://127.0.0.1:8080/contao/login');
await p.fill('input[name=username]', 'admin'); await p.fill('input[name=password]', 'trial-pass-2026');
await p.click('button[type=submit]'); await p.waitForLoadState('networkidle');
console.log('signed in at', p.url());
for (const [name, q] of pages) {
  const r = await p.goto('http://127.0.0.1:8080/contao' + q); await p.waitForLoadState('networkidle');
  const t = await p.evaluate(() => ({ h: document.querySelector('h1,#main_headline')?.innerText, labels: [...document.querySelectorAll('.widget h3, .widget label, legend')].map(e => e.innerText.trim()).filter(Boolean).slice(0, 40), err: [...document.querySelectorAll('.tl_error,.exception-message')].map(e => e.innerText) }));
  console.log(name, r.status(), JSON.stringify(t).slice(0, 900));
  await p.screenshot({ path: `../out/shots/${n}-${name}.png`, fullPage: true });
}
await b.close();
