import { chromium } from 'playwright'; import fs from 'node:fs';
const B='http://localhost:4567', PW=process.env.PW; const O='../out/';
const sent=()=>fs.existsSync('/tmp/api.log')?fs.readFileSync('/tmp/api.log','utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];
const wait=ms=>new Promise(r=>setTimeout(r,ms)); let bad=0; const ok=(name,x,more='')=>{console.log(x?'PASS':'FAIL',name,x?'':more); if(!x) bad++;};
const br=await chromium.launch();
async function login(u,size={width:1360,height:1000}){const c=await br.newContext({viewport:size});const p=await c.newPage();p.on('pageerror',e=>console.log('PAGEERROR',u,e.message.slice(0,200)));
 await p.goto(B+'/login');await p.fill('#username',u);await p.fill('#password',PW);await p.click('#login');await p.waitForFunction(()=>window.app&&app.user&&app.user.uid>0,null,{timeout:30000});return p}
const call=(p,method,path,body)=>p.evaluate(async([m,u,b])=>{const r=await fetch(u,{method:m,headers:{'Content-Type':'application/json','x-csrf-token':config.csrf_token},body:b?JSON.stringify(b):undefined});let j=null;try{j=await r.json()}catch{}return {status:r.status,j}},[method,path,body]);
const a=await login('admin');
for(const u of ['mona','sara']){const r=await call(a,'POST','/api/v3/users',{username:u,password:PW,'password-confirm':PW,email:u+'@example.org'});console.log('user',u,r.status,r.j?.response?.uid)}
await a.goto(B+'/admin/plugins/arabybot');await a.waitForSelector('#arabybot');await wait(1500);
await a.screenshot({path:O+'ab-empty.png',fullPage:true});
const tpl=await a.textContent('#arabybot pre');console.log('TEMPLATE',JSON.stringify(tpl));
const toast=async()=>{await wait(1200);const t=await a.locator('[component="toaster/toast"], .alert').allTextContents();await a.evaluate(()=>document.querySelectorAll('[component="toaster/toast"], .alert').forEach(x=>x.remove()));return t.map(x=>x.replace(/\s+/g,' ').trim()).join(' / ')};
await a.fill('[name=testPhone]','+201001234567');await a.click('[data-action=test]');console.log('no key:',await toast());
await a.fill('[name=key]','abk_wrong');await a.click('[data-action=test]');await wait(800);console.log('wrong key:',await toast());
await a.fill('[name=key]','abk_right');
await a.click('[data-action=add]');await a.fill('#arabybot-people [data-person]:last-child [name=username]','nobody');await a.fill('#arabybot-people [data-person]:last-child [name=phone]','+201001234567');await a.click('#save');console.log('unknown user:',await toast());
await a.fill('#arabybot-people [data-person]:last-child [name=username]','admin');await a.fill('#arabybot-people [data-person]:last-child [name=phone]','01001234567');await a.click('#save');console.log('no country:',await toast());
await a.fill('#arabybot-people [data-person]:last-child [name=phone]','+20 100 123 4567');await a.selectOption('#arabybot-people [data-person]:last-child [name=what]','personal');
await a.click('[data-action=add]');await a.fill('#arabybot-people [data-person]:last-child [name=username]','mona');await a.fill('#arabybot-people [data-person]:last-child [name=phone]','00966501234567');
await a.click('#save');console.log('saved:',await toast());
await a.click('[data-action=test]');await wait(800);console.log('test:',await toast());
ok('test message',sent().some(m=>m.ok&&m.to==='201001234567'&&/test/i.test(m.variables[0])),JSON.stringify(sent()));
await a.reload();await a.waitForSelector('#arabybot');await wait(1200);const html=await a.content();ok('key is not in the page',!html.includes('abk_right'));
ok('people kept',await a.locator('#arabybot-people [data-person]').count()===2);
await a.screenshot({path:O+'ab-full.png',fullPage:true});
const m=await login('mona'), s=await login('sara');
let r=await call(m,'PUT','/api/v3/plugins/arabybot',{people:[]});ok('others cannot save',r.status===403||r.status===401,JSON.stringify(r));
r=await call(m,'POST','/api/v3/plugins/arabybot/test',{phone:'+201001234567'});ok('others cannot send',r.status===403||r.status===401,JSON.stringify(r));
r=await call(m,'GET','/api/v3/plugins/fix-arabic-text/find');ok('others cannot search',r.status===403||r.status===401,JSON.stringify(r));
r=await call(m,'GET','/api/admin/plugins/arabybot');ok('others cannot open',r.status!==200,JSON.stringify(r).slice(0,200));
ok('page is translated',!html.includes('[[arabybot:')&&!html.includes('[object Object]')&&html.includes('Who gets messages'));
const t1=(await call(a,'POST','/api/v3/topics',{cid:2,title:'Winter meeting in Cairo',content:'Who comes?\n\nBring **tea** & cake <3'})).j.response;console.log('topic',t1.tid,t1.slug);
r=await call(m,'POST','/api/v3/topics/'+t1.tid,{content:'I will come, with *two* friends.\n\n- tea\n- "cake" & more'});console.log('reply',r.status,r.j?.response?.pid);await wait(3000);{const q=sent().filter(x=>!/test/i.test(x.variables[0]));console.log('QUEUE',JSON.stringify(q));ok('queued post reaches admin as plain text',q.some(x=>x.to==='201001234567'&&/queue|review/i.test(x.variables[0])&&/^I will come, with two friends\. tea "cake" & more http/.test(x.variables[1])));ok('template name',q.every(x=>x.template==='nodebb_notification'))}
r=await call(a,'PUT','/api/v3/admin/settings/postQueue',{value:'0'});console.log('queue off',r.status);
await call(a,'PUT','/api/v3/admin/settings/initialPostDelay',{value:'0'});await call(a,'PUT','/api/v3/admin/settings/newbiePostDelay',{value:'0'});await call(a,'PUT','/api/v3/admin/settings/postDelay',{value:'0'});
r=await call(m,'POST','/api/v3/topics/'+t1.tid,{content:'Is [[global:home]] open, at 5? <b>bold</b> & 1 <3\n\nSee you, *Mona*'});console.log('reply 2',r.status,JSON.stringify(r.j?.status));const pid=r.j.response.pid;await wait(3000);r=await call(s,'POST','/api/v3/flags',{type:'post',id:pid,reason:'This is spam'});console.log('flag',r.status,JSON.stringify(r.j?.status));
await wait(4000);const got=sent().filter(x=>!/test/i.test(x.variables[0]));console.log('MESSAGES');got.forEach(x=>console.log(JSON.stringify(x)));
ok('reply reaches admin',got.some(x=>x.to==='201001234567'&&/mona/.test(x.variables[0])&&/\[\[global:home\]\] open, at 5\?/.test(x.variables[1])));
ok('flag reaches admin',got.some(x=>/flag/i.test(x.variables.join())));
ok('no line breaks or tags',got.every(x=>x.variables.every(v=>!/[\n\t]|<|&amp;|&#x|\[\[(?!global:home)/.test(v.replace('<3','').replace('<b>bold</b>','')))));
ok('mona gets nothing (no rights, only staff events)',!got.some(x=>x.to==='966501234567'));
r=await call(a,'PUT','/api/v3/users/'+(await a.evaluate(()=>app.user.uid))+'/settings',{settings:{userLang:'fr'}});console.log('lang',r.status);
r=await call(s,'POST','/api/v3/topics/'+t1.tid,{content:'مرحبا بالجميع، سأحضر أيضًا'});await wait(4000);console.log('ARABIC',JSON.stringify(sent().at(-1)));ok('in the reader\'s language',/a répondu dans/.test(sent().at(-1).variables[0]));
// second plugin
const bad1='Ø§Ù„Ø³Ù„Ø§Ù… Ø¹Ù„ÙŠÙƒÙ…', bad2='ط§ظ„ط³ظ„ط§ظ… ط¹ظ„ظٹظƒظ…', bad3='ÇáÓáÇã Úáíßã';
const tt=[];for(const b of [bad1,bad2,bad3]){const x=(await call(a,'POST','/api/v3/topics',{cid:2,title:b+' 2009',content:`**${b}** يا شباب\n\n> ${b}\n\n[${b}](https://example.org/a?b=1)\n\n\`${b}\``})).j.response;tt.push(x)}
await wait(1500);
for(const [i,x] of tt.entries()){await s.goto(B+'/topic/'+x.tid);await wait(800);const h=await s.locator('[component="post/content"]').first().innerHTML();const title=await s.locator('[component="topic/title"]').first().innerText();ok('post '+(i+1)+' repaired',/<strong>السلام عليكم<\/strong>/.test(h),h.slice(0,400));ok('title '+(i+1)+' repaired',/السلام عليكم 2009/.test(title),title);ok('code kept '+(i+1),/<code>[^<]*(Ø|ظ„|Ç)/.test(h),h.slice(0,600))}
await s.screenshot({path:O+'ah-topic.png'});
await s.goto(B+'/category/2');await wait(800);const list=await s.locator('[component="category"]').innerText();ok('list repaired',(list.match(/السلام عليكم 2009/g)||[]).length===3,list.slice(0,300));await s.screenshot({path:O+'ah-list.png'});
await a.goto(B+'/admin/plugins/fix-arabic-text');await a.waitForSelector('#fix-arabic-text');await wait(800);await a.click('[data-action=find]');await wait(2500);console.log('COUNTS',(await a.locator('[data-result=counts]').innerText()).replace(/\s+/g,' '));await a.screenshot({path:O+'ah-admin.png',fullPage:true});
ok('found 3 posts',(await a.locator('[data-count=posts]').innerText()).startsWith('3 /'));ok('found 3 titles',(await a.locator('[data-count=topics]').innerText()).startsWith('3 /'));
await a.click('[name=on]');await a.click('#save');console.log('off:',await toast());
await s.goto(B+'/topic/'+tt[0].tid);await wait(800);ok('off shows it as stored',(await s.locator('[component="post/content"]').first().innerHTML()).includes(bad1));
await a.goto(B+'/admin/plugins/arabybot?lang=ar');await wait(1500);await a.screenshot({path:O+'ab-ar.png',fullPage:true});console.log('dir',await a.evaluate(()=>[document.documentElement.dir,document.documentElement.lang,document.querySelector('#arabybot .lead').textContent].join(' ')));
const ph=await login('admin',{width:390,height:844});await ph.goto(B+'/admin/plugins/arabybot');await wait(1500);await ph.screenshot({path:O+'ab-phone.png',fullPage:true});console.log('phone overflow',await ph.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
await br.close();console.log(bad?'FAILED '+bad:'ALL PASS');
