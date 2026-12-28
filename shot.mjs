import {chromium} from 'playwright'; const b=await chromium.launch(); const L=(...a)=>console.log(...a);
const c=await b.newContext({viewport:{width:1180,height:760}}); const p=await c.newPage(); let k=0; const S=async n=>p.screenshot({path:`../out/s/${++k}-${n}.png`});
await p.goto('http://127.0.0.1:8001/?folder='+encodeURIComponent(process.env.W),{waitUntil:'domcontentloaded'}); await p.waitForTimeout(14000);
await p.getByRole('button',{name:'Manage'}).or(p.getByRole('link',{name:'Manage'})).first().click().catch(e=>L('manage',e.message.slice(0,100))); await p.waitForTimeout(3000); await S('trust');
await p.getByRole('button',{name:/^Trust$/}).first().click().catch(e=>L('trust',e.message.slice(0,100))); await p.waitForTimeout(6000);
await p.keyboard.press('Control+Alt+B'); await p.waitForTimeout(1500);
for (const f of ['bad.xml','sayings.xml']){ await p.keyboard.press('Control+P'); await p.waitForTimeout(1500); await p.keyboard.type(f); await p.waitForTimeout(1500); await p.keyboard.press('Enter'); await p.waitForTimeout(18000);
 await p.keyboard.press('Control+G'); await p.waitForTimeout(800); await p.keyboard.type('44'); await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
 await p.keyboard.press('Control+Shift+M'); await p.waitForTimeout(4000); await S(f); L(f,(await p.locator('.markers-panel').innerText().catch(()=>'no panel')).slice(0,700)); await p.keyboard.press('Control+Shift+M'); await p.waitForTimeout(1000); }
await b.close();
