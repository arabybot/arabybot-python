import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path';
const D=process.cwd(); http.createServer((q,r)=>{ const f=path.join(D,decodeURIComponent(q.url.split('?')[0])); fs.readFile(f,(e,b)=>{ r.writeHead(e?404:200,{'content-type':f.endsWith('.html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('.png')?'image/png':'text/plain'}); r.end(b||''); }); }).listen(8099);
const L=['ابدأ اللعبة','المستوى 12: لا تتوقف!','Score 1,250 نقطة (الأعلى)'];
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
for (const mode of ['raw','fixed','text']) { const p=await b.newPage({viewport:{width:760,height:300}}); p.on('pageerror',e=>console.log(mode,'ERR',e.message)); p.on('console',m=>{ if(m.type()==='error') console.log(mode,'LOG',m.text().slice(0,200)); });
  await p.goto('http://127.0.0.1:8099/index.html'); await p.addScriptTag({url:'/node_modules/phaser/dist/phaser.min.js'}); console.log(mode,'Phaser',await p.evaluate(()=>Phaser.VERSION));
  const r=await p.evaluate(([L,mode])=>new Promise(done=>{ new Phaser.Game({type:Phaser.WEBGL,width:760,height:300,backgroundColor:'#2b1766',scene:{ preload(){ this.load.bitmapFont('title','title.png','title-xml.fnt'); this.load.bitmapFont('pixel','pixel.png','pixel-xml.fnt'); }, create(){ const w=[]; const f=mode==='fixed'?arabicLine:(x)=>x;
    if (mode==='text') { L.forEach((t,i)=>{ const o=this.add.text(740,8+i*78,t,{fontFamily:'sans-serif',fontSize:44,color:'#fff',rtl:true}); w.push(Math.round(o.width)); }); }
    else { L.forEach((t,i)=>{ const o=this.add.bitmapText(20,8+i*78,'title',f(t)); w.push(Math.round(o.width)); }); this.add.bitmapText(20,255,'pixel',f(L.join(' · '))); }
    setTimeout(()=>done({w,renderer:this.game.renderer.type}),900); } }}); }),[L,mode]); console.log(mode,JSON.stringify(r));
  await p.screenshot({path:'../out/'+mode+'.png'}); await p.close(); }
await b.close(); process.exit(0);
