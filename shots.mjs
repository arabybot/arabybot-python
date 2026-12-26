// takes pictures of the built pages and lists the links of each
import {chromium} from 'playwright';
import fs from 'fs';
const b = await chromium.launch(); const out = [];
for (const [n, f] of [['arabic','python/i18n/ArabicLanguage.html'],['special','python/archive/SpecializedCommercialHosts.html'],['other','python/archive/OtherCommercialHosts.html']]) {
  for (const w of [1280, 390]) {
    const p = await b.newPage({viewport: {width: w, height: 900}});
    const r = await p.goto('http://127.0.0.1:8123/' + f).catch(e => null);
    if (!r || !r.ok()) { out.push(n + ' ' + w + ' ' + (r ? r.status() : 'no answer')); continue; }
    await p.waitForTimeout(700);
    if (w === 1280) out.push(n + ' links ' + JSON.stringify(await p.$$eval('main a, article a', a => a.map(x => x.getAttribute('href') + ' ' + (x.rel || '-'))).then(l => l.filter(x => /araby|^#|\(d9|Category/.test(x)).slice(0, 40))));
    const h = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); out.push(n + ' ' + w + ' over ' + h);
    const sel = n === 'arabic' ? 'text=مصادر عربية' : 'text=ArabyHost';
    await p.locator(sel).last().scrollIntoViewIfNeeded({timeout: 4000}).catch(() => {});
    await p.screenshot({path: `report/${n}-${w}.png`});
    if (n === 'arabic') await p.screenshot({path: `report/${n}-${w}-full.png`, fullPage: true});
    await p.close();
  }
}
await b.close(); fs.writeFileSync('report/shots.txt', out.join('\n') + '\n');
