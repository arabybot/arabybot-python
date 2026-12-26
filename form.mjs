import {chromium} from 'playwright'; import fs from 'node:fs';
const O=process.argv[2], b=await chromium.launch();
for (const p of ['arabyhost','arabybot']) { const t=fs.readFileSync(O+'/../tok-'+p,'utf8').trim(); const g=await b.newPage({viewport:{width:520,height:760},deviceScaleFactor:2});
  await g.goto('http://localhost:3009/?session_token='+t+'&apiURL=http%3A%2F%2Flocalhost%3A3003',{waitUntil:'networkidle'}).catch(e=>console.log(String(e).slice(0,200))); await g.waitForTimeout(2500); console.log(p,(await g.innerText('body')).slice(0,400).replace(/\n+/g,' | '));
  await g.screenshot({path:O+'/form-'+p+'.png'}); await g.close(); }
await b.close();
