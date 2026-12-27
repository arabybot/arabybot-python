// The same texts through the JavaScript library and through the Python module: prints the JavaScript answers.
import { fix, garble } from '/home/arabyhost/platform/opensource/fix-arabic-text/index.js';
import fs from 'node:fs';
const T=["السلام عليكم","أحمد على 010 فاتورة رقم ٢٥ — شكرًا","الشركة المتحدة للتجارة، القاهرة (مصر)","مرحبًا بك في متجرنا! السعر 250 ج.م","فقط، ثم حفظ الملف؟","صفحة","لا إله إلا الله","محمد","شارع التحرير","تم الدفع: 1,250.50 EGP order #4512","اسم العميل;المدينة\nسارة;الإسكندرية\nخالد;طنطا","Hello أهلا world","گلستان پدر چای","déjà vu à Orléans","İstanbul Büyükşehir","Straße","São Paulo","ﻤﻜﺘﺒﺔ","ﺍﻟﻤﻜﺘﺒﺔ","ﺔﺒﺘﻜﻤﻟﺍ 25","ةبتكملا ةنيدم","مدينة نصر - الحي الثامن","جامع الأزهر","Ø","100%","a=b&c","&#1605;&#1589;&#1585;","\\u0645\\u0635\\u0631","%D9%85%D8%B5%D8%B1","=D9=85=D8=B5=D8=B1","=?UTF-8?B?2YXYtdix?=","=?windows-1256?Q?=E3=D5=D1?=","???? ????","مصر ???","ف","ح","الفاتح","🙂 أهلا","ﷺ محمد","ﷲ","طريق مصر/الإسكندرية الصحراوي 28 كم"];
const out=[]; const add=s=>{const f=fix(s); out.push([s,f.text,f.steps.map(x=>x.as?[x.kind,x.as]:[x.kind]),f.guessed,f.lost])};
for(const t of T){ add(t); for(const as of ["win1252","win1256","mac","dos437","dos850","dos720"]){ const g=garble(t,as); add(g); add(garble(g,as)); add(garble(g,'win1252')); add(g.replace(/\u0081|\u00ad/g,'')); add('A1 '+g+' نص'); } for(const from of ["win1256","iso6"]) for(const as of ["win1252","mac"]) { add(garble(t,as,from)); add(garble(garble(t,as,from),'win1252')); } }
// random letters, so that nothing depends on nice words
let seed=7; const r=n=>(seed=(seed*1103515245+12345)%2147483648)%n; const L="ابتثجحخدذرزسشصضطظعغفقكلمنهويةىأإآءؤئ،؟ 0123٤٥AZéç«»-";
for(let i=0;i<4000;i++){ let s=''; for(let k=2+r(18);k--;) s+=L[r(L.length)]; add(s); const as=["win1252","win1256","mac","dos437","dos850","dos720"][r(6)]; add(garble(s,as)); add(garble(s,["win1252","mac"][r(2)],["win1256","iso6"][r(2)])); }
fs.writeFileSync(process.argv[2],JSON.stringify(out)); console.log(out.length);
