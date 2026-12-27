import {chromium} from 'playwright-core'; import fs from 'fs';
const out=process.argv[2]; const say=(...a)=>console.log(...a);
let b; try{ b=await chromium.connectOverCDP('http://127.0.0.1:9333'); }catch(e){ say('NO CDP',String(e).slice(0,300)); process.exit(0); }
for(const c of b.contexts()) for(const p of c.pages()) say('PAGE',await p.title().catch(()=>'?'),p.url().slice(0,120));
const pages=b.contexts().flatMap(c=>c.pages()); let p=null; for(const x of pages){ if(await x.evaluate(()=>!!document.querySelector('#write')).catch(()=>false)) p=x; }
if(!p){ say('no editor'); process.exit(0); }
say('UA',await p.evaluate(()=>navigator.userAgent));
say('theme fn',await p.evaluate(()=>[typeof File, typeof window.File?.setTheme, typeof window.ClientCommand?.setTheme, [...document.styleSheets].map(s=>s.href).join(' ')].join(' | ')));
for(const t of ['sutoor.css','sutoor-night.css']){
  await p.evaluate(t=>{ if(window.ClientCommand?.setTheme) ClientCommand.setTheme(t,t.replace('.css','')); else File.setTheme(t); },t).catch(e=>say('setTheme',String(e).slice(0,200)));
  await new Promise(r=>setTimeout(r,2500));
  await p.screenshot({path:`${out}/${t}.png`}).catch(e=>say('shot',String(e).slice(0,200)));
  say('sheets',await p.evaluate(()=>[...document.styleSheets].map(s=>s.href).join(' ')));
}
fs.writeFileSync(out+'/dom.html',await p.evaluate(()=>document.querySelector('#write').outerHTML));
say('has',await p.evaluate(()=>CSS.supports('selector(:has(p))')+' '+CSS.supports('unicode-bidi','plaintext')));
process.exit(0);
