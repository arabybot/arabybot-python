import {chromium} from 'playwright'; const b=await chromium.launch(); const O='../out/';
for(const l of ['en','ar','cs','fr']){ const p=await(await b.newContext({viewport:{width:1000,height:700},deviceScaleFactor:2,locale:l})).newPage(); const u='http://127.0.0.1:8099/?server=127.0.0.1%3A3307&username=root&db=shop';
 await p.goto(u); await p.locator('input[name="auth[password]"]').fill('test'); await p.locator('#content form input[type=submit]:visible').first().click(); await p.waitForLoadState(); await p.goto(u+'&select=clients'); await p.locator('#legend-garbled a').click(); await p.screenshot({path:O+l+'.png',fullPage:true});
 const x=await p.locator('fieldset:has(#legend-garbled)').boundingBox(); await p.screenshot({path:O+'box-'+l+'.png',fullPage:true,clip:{x:x.x-6,y:x.y-1,width:x.width+12,height:x.height+7}}); console.log(l,await p.locator('#fieldset-garbled').innerText()); }
await b.close();
