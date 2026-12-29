import { chromium } from 'playwright'; import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
const T=JSON.parse(fs.readFileSync('c/element-templates/arabybot-whatsapp-connector.json','utf8')); const X=fs.readFileSync('c/examples/order-confirmation.bpmn','utf8');
const root='node_modules/camunda-bpmn-js/dist/';
const css=['assets/diagram-js.css','assets/bpmn-js.css','assets/bpmn-font/css/bpmn-embedded.css','assets/properties-panel.css','assets/element-templates.css','assets/camunda-cloud-modeler.css'].filter(f=>fs.existsSync(root+f));
const page0=`<!doctype html><meta charset=utf-8>${css.map(c=>`<link rel=stylesheet href="/${c}">`).join('')}<style>body{margin:0;display:flex;height:800px;width:1280px;font:14px sans-serif}#c{flex:1}#p{width:400px;border-left:1px solid #ccc;overflow:auto;height:800px}.bjs-powered-by{opacity:.6}</style><div id=c></div><div id=p></div><script src="/camunda-cloud-modeler.production.min.js"></script>`;
http.createServer((q,r)=>{ if(q.url==='/') return r.writeHead(200,{'content-type':'text/html'}).end(page0); const f=path.join(root,q.url.split('?')[0]); fs.existsSync(f)&&fs.statSync(f).isFile()?r.writeHead(200,{'content-type':f.endsWith('.css')?'text/css':'text/javascript'}).end(fs.readFileSync(f)):r.writeHead(404).end(); }).listen(8123);
const b=await chromium.launch(); const pg=await b.newPage({viewport:{width:1280,height:800},deviceScaleFactor:2}); pg.on('console',m=>console.log('console:',m.text().slice(0,300))); pg.on('pageerror',e=>console.log('pageerror',String(e).slice(0,300)));
await pg.goto('http://localhost:8123/');
const out=await pg.evaluate(async({T,X})=>{ const M=window.BpmnModeler; const m=new M({container:'#c',propertiesPanel:{parent:'#p'}}); window.m=m; const errs=[]; m.on('elementTemplates.errors',e=>errs.push(...e.errors.map(x=>x.message))); m.get('elementTemplatesLoader').setTemplates([T]); const {warnings}=await m.importXML(X); m.get('canvas').zoom('fit-viewport','auto'); const el=m.get('elementRegistry').get('Task_Confirm'); const et=m.get('elementTemplates'); const a=et.get(el);
 // apply the template again on a fresh task: what does the Modeler itself write?
 const s2=m.get('elementRegistry').get('Task_Status'); 
 m.get('selection').select(el); return {errs,warnings:warnings.map(w=>w.message),found:a&&a.id,compat:et.isCompatible?et.isCompatible(el):null,unknown:Object.keys(et).slice(0,5)}; },{T,X});
console.log(JSON.stringify(out)); await pg.waitForTimeout(1200);
const heads=await pg.$$eval('.bio-properties-panel-group-header-title',x=>x.map(e=>e.innerText)); console.log(heads.join(' | '));
await pg.screenshot({path:'../out/a.png'});
for (const h of ['Message','Error handling','Operation','Authentication']) { const e=await pg.$(`.bio-properties-panel-group-header-title:text-is("${h}")`); if(e){ await e.click(); await pg.waitForTimeout(400);} }
await pg.screenshot({path:'../out/b.png'}); await pg.evaluate(()=>{const p=document.querySelector('.bio-properties-panel-scroll-container')||document.querySelector('#p'); p.scrollTop=520;}); await pg.waitForTimeout(500); await pg.screenshot({path:'../out/c.png'});
console.log('invalid entries:',await pg.$$eval('.bio-properties-panel-entry.has-error',x=>x.map(e=>e.innerText.slice(0,120))));
const same=await pg.evaluate(async({T})=>{ const m=window.m; const bo=e=>{const o={}; const ex=e.businessObject.extensionElements.values; for(const v of ex){ if(v.$type==='zeebe:IoMapping') for(const i of v.inputParameters) o['in:'+i.target]=i.source; if(v.$type==='zeebe:TaskHeaders') for(const i of v.values) o['h:'+i.key]=i.value; if(v.$type==='zeebe:TaskDefinition') o['td']=v.type+' '+v.retries;} return o;};
 const out={}; for(const [id,vals] of [['Task_Status',{}]]){ const e=m.get('elementRegistry').get(id); const before=bo(e); const mod=m.get('modeling'); const sh=mod.createShape({type:'bpmn:ServiceTask'},{x:300,y:600},m.get('canvas').getRootElement()); const n=m.get('elementTemplates').applyTemplate(sh,T); out.defaults=bo(n); out.before=before; } return out; },{T});
const k=new Set([...Object.keys(same.defaults),...Object.keys(same.before)]); for(const x of k) if(same.defaults[x]!==same.before[x]) console.log('differs',x,'| modeler default:',String(same.defaults[x]).slice(0,160),'| ours:',String(same.before[x]).slice(0,160));
await b.close(); process.exit(0);
