import {chromium} from 'playwright'; const b=await chromium.launch(); const L=(...a)=>console.log(...a);
for (const f of ['bad.xml','sayings.xml']){ const p=await b.newPage({viewport:{width:1180,height:760}}); await p.goto('http://127.0.0.1:8001/?folder='+encodeURIComponent(process.env.W),{waitUntil:'domcontentloaded'}); await p.waitForTimeout(15000);
await p.screenshot({path:`../out/s/${f}-0.png`}); const t=p.getByRole('button',{name:/Yes, I trust/}); if(await t.count()) {await t.first().click(); await p.waitForTimeout(3000)}
await p.keyboard.press('Control+P'); await p.waitForTimeout(1500); await p.keyboard.type(f); await p.waitForTimeout(1500); await p.keyboard.press('Enter'); await p.waitForTimeout(20000);
await p.keyboard.press('Control+Shift+M'); await p.waitForTimeout(6000); await p.screenshot({path:`../out/s/${f}-1.png`}); L(f, (await p.locator('.markers-panel').innerText().catch(()=>'no panel')).slice(0,500)); }
await b.close();
