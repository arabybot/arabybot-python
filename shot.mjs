import { chromium } from 'playwright'; import fs from 'fs';
const O=process.env.O+'/s/', B='http://127.0.0.1:8080/index.php'; const b=await chromium.launch(); const log=[];
for (const lang of ['en','ar']) {
  const c=await b.newContext({viewport:{width:1180,height:760},deviceScaleFactor:1.5}); const p=await c.newPage(); p.setDefaultTimeout(12000);
  const go=async(q,n,opt={})=>{ try { await p.goto(B+'?lang='+lang+'&'+q,{waitUntil:'networkidle'}); if(opt.do) await opt.do(); await p.waitForTimeout(700);
      await p.screenshot({path:O+lang+'-'+n+'.png',fullPage:!!opt.full}); const t=await p.evaluate(()=>document.querySelector('#page_content')?.innerText||document.body.innerText); fs.writeFileSync(O+lang+'-'+n+'.txt',t);
      log.push(lang+' '+n+' ok '+(await p.title())); } catch(e) { log.push(lang+' '+n+' FAIL '+String(e).slice(0,160)); await p.screenshot({path:O+lang+'-'+n+'-fail.png'}).catch(()=>{}); } };
  await go('route=/','home');
  await go('route=/server/databases','databases');
  await go('route=/database/structure&db=shop','structure');
  await go('route=/table/create&db=shop&table=coupons&num_fields=4','create',{do:async()=>{ const f=[['id','INT',''],['code','VARCHAR','30'],['discount','INT',''],['expires_on','DATE','']]; for (let i=0;i<4;i++){ await p.fill('#field_'+i+'_1',f[i][0]); await p.selectOption('#field_'+i+'_2',f[i][1]); if(f[i][2]) await p.fill('#field_'+i+'_3',f[i][2]); } }});
  await go('route=/sql&db=shop&table=products&pos=0','browse');
  await go('route=/table/change&db=shop&table=products','insert');
  await go('route=/table/structure&db=shop&table=products','tstructure');
  await go('route=/database/sql&db=shop','sql',{do:async()=>{ await p.evaluate(()=>{ const q="SELECT c.name, p.name AS product, o.quantity * p.price AS total\nFROM orders o\nJOIN customers c ON c.id = o.customer_id\nJOIN products p ON p.id = o.product_id\nWHERE o.status = 'paid'"; const cm=document.querySelector('.CodeMirror'); if(cm) cm.CodeMirror.setValue(q); else document.querySelector('#sqlquery').value=q; }); await p.click('#button_submit_query'); await p.waitForTimeout(2500); }});
  await go('route=/table/sql&db=shop&table=products','simulate',{do:async()=>{ await p.evaluate(()=>{ const q="UPDATE products SET price = price * 1.10 WHERE stock > 10"; const cm=document.querySelector('.CodeMirror'); if(cm) cm.CodeMirror.setValue(q); }); await p.waitForTimeout(500); const s=await p.$('#simulate_dml, .simulate_dml, input[name=simulate_dml], button[name=simulate_dml]'); log.push('simulate button '+!!s); if(s){ await s.click(); await p.waitForTimeout(2500);} }});
  await go('route=/database/export&db=shop','export');
  await go('route=/database/export&db=shop','export-custom',{do:async()=>{ await p.click('#radio_custom_export'); await p.waitForTimeout(800); },full:true});
  await go('route=/database/import&db=shop','import');
  await go('route=/database/operations&db=shop','operations',{full:true});
  await go('route=/table/operations&db=shop&table=products','toperations',{full:true});
  await go('route=/database/search&db=shop','search');
  await go('route=/database/designer&db=shop','designer');
  await go('route=/server/privileges&adduser=1','adduser',{full:true});
  await go('route=/table/relation&db=shop&table=orders','relation');
  await c.close();
}
fs.writeFileSync(process.env.O+'/shots.txt',log.join('\n')+'\n'); await b.close();
