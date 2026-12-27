import {webkit,firefox} from 'playwright'; 
for (const [n,e] of [['webkit',webkit]]) { const b=await e.launch(); const p=await b.newPage({viewport:{width:900,height:1000}});
 await p.goto('file://'+process.cwd()+'/wk/sutoor.html'); await p.waitForTimeout(800); await p.screenshot({path:`../out/${n}.png`,fullPage:true}); console.log(n,b.version()); await b.close(); }
