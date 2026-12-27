import { chromium } from 'playwright'; import fs from 'fs';
const O=process.env.O, B='http://127.0.0.1:8081/index.php'; const b=await chromium.launch(); const log=[];
const setq=(p,q)=>p.evaluate(q=>{ const e=document.querySelector('#sqlqueryform .CodeMirror')||[...document.querySelectorAll('.CodeMirror')].find(x=>x.offsetHeight>60&&!x.closest('#pma_console')); e.CodeMirror.setValue(q); e.CodeMirror.save(); },q);
for (const lang of ['ar','en']) {
  const c=await b.newContext({viewport:{width:1120,height:700},deviceScaleFactor:1.5}); const p=await c.newPage(); p.setDefaultTimeout(12000);
  const go=async(q,n,opt={})=>{ try { await p.goto(B+'?lang='+lang+'&'+q,{waitUntil:'networkidle'}); if(opt.do) await opt.do(); await p.waitForTimeout(700);
      if(opt.h) await p.setViewportSize({width:1120,height:opt.h}); await p.screenshot({path:O+'/s/'+lang+'-'+n+'.png'}); if(opt.h) await p.setViewportSize({width:1120,height:700});
      const t=await p.evaluate(()=>document.querySelector('#page_content').innerText); fs.writeFileSync(O+'/s/'+lang+'-'+n+'.txt',t); log.push(lang+' '+n+' ok'); } catch(e) { log.push(lang+' '+n+' FAIL '+String(e).slice(0,160)); await p.screenshot({path:O+'/s/'+lang+'-'+n+'-fail.png'}).catch(()=>{}); } };
  const run=async q=>{ await setq(p,q); await p.click('#button_submit_query'); await p.waitForTimeout(1500); };
  await go('route=/','home',{h:560}); await go('route=/server/databases','databases');
  await go('route=/database/structure&db=shop','structure',{h:560});
  await go('route=/table/create&db=shop&table=coupons&num_fields=4','create',{h:480,do:async()=>{ await p.fill('input[name=table]','coupons'); const f=[['id','INT',''],['code','VARCHAR','30'],['discount','INT',''],['expires_on','DATE','']]; for (let i=0;i<4;i++){ await p.fill('#field_'+i+'_1',f[i][0]); await p.selectOption('#field_'+i+'_2',f[i][1]); if(f[i][2]) await p.fill('#field_'+i+'_3',f[i][2]); } }});
  await go('route=/sql&db=shop&table=products&pos=0','browse',{h:600});
  await go('route=/table/change&db=shop&table=products','insert',{h:520});
  await go('route=/database/sql&db=shop','sqlres',{h:560,do:()=>run("SELECT c.name, p.name AS product, o.quantity * p.price AS total\nFROM orders o\nJOIN customers c ON c.id = o.customer_id\nJOIN products p ON p.id = o.product_id\nWHERE o.status = 'paid'")});
  await go('route=/database/sql&db=shop','rollback',{h:620,do:async()=>{ await p.check('#rollback_query'); await run("UPDATE products SET price = price * 1.10 WHERE stock > 10"); }});
  await go('route=/sql&db=shop&table=products&pos=0','after-rollback');
  await go('route=/database/sql&db=shop','delete',{do:async()=>{ let m=''; await run("DELETE FROM orders"); log.push('dialog: '+(await p.evaluate(()=>[...document.querySelectorAll('.modal.show, .ui-dialog:not([style*="display: none"])')].map(x=>x.innerText).join(' || '))).replace(/\s+/g,' ').slice(0,300)); }});
  await go('route=/database/sql&db=shop','update-all',{do:async()=>{ await run("UPDATE orders SET status='new'"); log.push('dialog: '+(await p.evaluate(()=>[...document.querySelectorAll('.modal.show')].map(x=>x.innerText).join(' || '))).replace(/\s+/g,' ').slice(0,300)); }});
  await go('route=/database/export&db=shop','export-custom',{h:1700,do:async()=>{ await p.click('#radio_custom_export'); await p.waitForTimeout(800); }});
  await go('route=/database/import&db=shop','import',{h:760});
  await go('route=/database/operations&db=shop','operations',{h:1500}); await go('route=/table/operations&db=shop&table=products','toperations',{h:1700});
  await go('route=/database/search&db=shop','searchres',{h:560,do:async()=>{ await p.fill('input[name=criteriaSearchString]','قهوة'); await p.click('#buttonGo'); await p.waitForTimeout(1500); }});
  await go('route=/table/relation&db=shop&table=orders','relation',{h:520});
  await c.close();
}
// change every column of a latin1 table through the Operations page, and import with the wrong character set
const c=await b.newContext(); const p=await c.newPage(); p.setDefaultTimeout(12000);
try { await p.goto('http://127.0.0.1:8080/index.php?route=/database/operations&db=old_site&lang=en',{waitUntil:'networkidle'}); await p.selectOption('#select_db_collation','utf8mb4_unicode_ci'); await p.check('#checkbox_change_all_tables_collations'); await p.waitForTimeout(300); await p.check('#checkbox_change_all_tables_columns_collations'); await p.click('#change_db_charset_form input[type=submit]'); await p.waitForTimeout(3000); log.push('collation: '+(await p.evaluate(()=>document.querySelector('#page_content').innerText)).slice(0,200).replace(/\s+/g,' ')); } catch(e) { log.push('collation FAIL '+String(e).slice(0,200)); }
for (const cs of ['windows-1256','utf-8']) try { await p.goto('http://127.0.0.1:8080/index.php?route=/database/import&db=empty_db&lang=en',{waitUntil:'networkidle'}); await p.setInputFiles('#input_import_file',process.env.HOME+'/w/w1256.sql'); await p.selectOption('#charset_of_file',cs); await p.click('#buttonGo'); await p.waitForTimeout(3000); log.push('import w1256 as '+cs+': '+(await p.evaluate(()=>document.querySelector('#page_content').innerText)).slice(0,300).replace(/\s+/g,' ')); } catch(e) { log.push('import FAIL '+String(e).slice(0,200)); }
fs.writeFileSync(O+'/shots.txt',log.join('\n')+'\n'); await b.close();
