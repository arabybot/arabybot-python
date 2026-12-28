import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path';
const D=process.cwd(); http.createServer((q,r)=>{ const f=path.join(D,decodeURIComponent(q.url.split('?')[0])); fs.readFile(f,(e,b)=>{ r.writeHead(e?404:200,{'content-type':f.endsWith('.html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('.png')?'image/png':'text/plain'}); r.end(b||''); }); }).listen(8099);
const L=['ابدأ اللعبة','المستوى 12: لا تتوقف!','Score 1,250 نقطة (الأعلى)'];
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
for (const eng of ['phaser','pixi']) { const p=await b.newPage({viewport:{width:760,height:300}}); p.on('pageerror',e=>console.log(eng,'ERR',e.message)); p.on('console',m=>{ if(m.type()==='error') console.log(eng,'LOG',m.text().slice(0,200)); });
  await p.goto('http://127.0.0.1:8099/index.html');
  if (eng==='phaser') { await p.addScriptTag({url:'/node_modules/phaser/dist/phaser.min.js'}); console.log('Phaser',await p.evaluate(()=>Phaser.VERSION));
    await p.evaluate((L)=>new Promise(done=>{ new Phaser.Game({type:Phaser.AUTO,width:760,height:300,backgroundColor:'#2b1766',scene:{ preload(){ this.load.bitmapFont('title','title.png','title-xml.fnt'); this.load.bitmapFont('pixel','pixel.png','pixel-xml.fnt'); }, create(){ L.forEach((t,i)=>this.add.bitmapText(20,8+i*78,'title',arabicLine(t))); this.add.bitmapText(20,255,'pixel',arabicLine(L.join(' · '))); setTimeout(done,900); } }}); }),L); }
  else { await p.addScriptTag({url:'/node_modules/pixi.js/dist/pixi.min.js'}); console.log('PixiJS',await p.evaluate(()=>PIXI.VERSION));
    await p.evaluate(async(L)=>{ const app=new PIXI.Application(); await app.init({width:760,height:300,background:'#2b1766'}); document.body.append(app.canvas); await PIXI.Assets.load('title.fnt'); await PIXI.Assets.load('pixel-xml.fnt');
      L.forEach((t,i)=>{ const x=new PIXI.BitmapText({text:arabicLine(t),style:{fontFamily:'Zain',fontSize:56}}); x.x=20; x.y=8+i*78; app.stage.addChild(x); }); const y=new PIXI.BitmapText({text:arabicLine(L.join(' · ')),style:{fontFamily:'Araby Pixel',fontSize:24}}); y.x=20; y.y=255; app.stage.addChild(y); app.render(); await new Promise(r=>setTimeout(r,500)); },L); }
  await p.screenshot({path:'../out/'+eng+'.png'}); await p.close(); }
await b.close(); process.exit(0);
