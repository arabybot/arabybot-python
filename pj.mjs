import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
const L=fs.readFileSync('lines.txt','utf8').split('\n'), cl=s=>s.replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\u0640\u064b-\u0652\u0670]/g,'');
for (const n of fs.readFileSync('fonts.txt','utf8').split('\n').filter(Boolean).map(l=>l.split('|')[0])){
  const d=await getDocument({data:new Uint8Array(fs.readFileSync('/tmp/w/'+n+'.pdf')),verbosity:0}).promise; let ok=0,all=0,rv=0;
  for (const i of [0,4,5]){ const nf=s=>cl(s.normalize('NFKC')); const t=nf((await (await d.getPage(i+1)).getTextContent()).items.map(x=>x.str).join('')); for (const w of cl(L[i]).match(/[\p{L}\p{N}/-]+/gu)){all++; ok+=t.includes(w); rv+=t.includes([...w].reverse().join(''))} }
  console.log('PDFJS',n,ok+'/'+all,'reversed',rv);
}
