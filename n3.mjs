import fs from 'fs'; import {createRequire} from 'module'; const q=createRequire(import.meta.url)
const T=fs.readFileSync('t.txt','utf8'),F='Amiri.ttf',O=process.env.O+'/s/'; const {jsPDF}=q('jspdf'); let y=30
const d=new jsPDF({unit:'pt',format:[520,900],orientation:'p'}); d.addFileToVFS('A.ttf',fs.readFileSync(F).toString('base64')); d.addFont('A.ttf','A','normal'); d.setFont('A'); d.setFontSize(18)
const put=(n,t,o)=>{ d.text(n,8,y-12); try{ d.text(t,505,y,{align:'right',...o}) }catch(e){ d.text('ERR '+e.message.slice(0,40),200,y) } y+=30 }
put('0',T,{}); let n=1
for(const iv of [false,true]) for(const ir of [false,true]) for(const ov of [false,true]) for(const or of [false,true]){ put(String(n)+(iv?' iV':'')+(ir?' iR':'')+(ov?' oV':'')+(or?' oR':''),T,{isInputVisual:iv,isInputRtl:ir,isOutputVisual:ov,isOutputRtl:or}); n++ }
put('rle','\u202b'+T+'\u202c',{}); put('rlm','\u200f'+T,{}); put('sym',T,{isInputVisual:false,isInputRtl:true,isOutputVisual:true,isOutputRtl:false,isSymmetricSwapping:true}); put('sym2',T,{isInputRtl:true,isSymmetricSwapping:true})
fs.writeFileSync(O+'jspdf_all.pdf',Buffer.from(d.output('arraybuffer')))
