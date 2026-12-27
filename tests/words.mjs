// words.mjs: the tools of ArabyBot's keys, each against sentences written by hand.
import { fix } from '../ab/bin/keyboard.js'; import { clean } from '../ab/bin/clean.js'; import { read, words } from '../ab/bin/amount.js'; import { today, write } from '../ab/bin/hijri.js';
let right = 0, wrong = 0; const is = (name, got, want) => { if (got === want) right++; else { wrong++; console.log(`WRONG ${name}\n   got  ${JSON.stringify(got)}\n   want ${JSON.stringify(want)}`); } };
const w = { keyboard: 'windows' }, m = { keyboard: 'mac' };
is('to arabic', fix('hgsghl ugd;l', w), 'السلام عليكم'); is('to latin', fix('اثممخ', w), 'hello'); is('caps', fix('HGSGHL', w), 'السلام'); is('mixed line', fix('lvpfh\n;dt hgphg?', w), 'مرحبا\nكيف الحال؟');
for (const s of ['the light at night is right', 'bring a big black bag back', 'nobody bought the table', 'through the neighborhood', 'high above Edinburgh', "Hugh's daughter laughed", 'about 25 boxes, maybe more', 'Kabul, Bible, ghost', 'eight brave knights']) {
  const typed = [...s.toLowerCase()].map(c => fix(c, { ...w, way: 'arabic' }) ?? c).join(''); is('round ' + s, fix(typed, w), s.toLowerCase()); }
is('shifted', fix('Hpl]', w), 'أحمد'); is('brackets', fix('(lvpfh)', w), ')مرحبا('); is('no letters', fix('123 456', w), null); is('forced', fix('hello', { ...w, way: 'latin' }), null);
is('mac', fix('hgsghl ugd;l', m), 'السلام عليكم'); is('mac hamza', fix('Bpl]', m), 'أحمة'); is('mac back', fix('اثممخ', m), 'hello'); is('mac b', fix('زخخن', m), 'book'); is('win b', fix('لاخخن', w), 'book');
is('marks', clean('مُحَمَّدٌ رَسُولُ'), 'محمد رسول'); is('stretch', clean('مرحبـــــا بكم'), 'مرحبا بكم'); is('hijri sign', clean('سنة 1448 هـ'), 'سنة 1448 هـ'); is('hijri sign long', clean('1448هــ.'), '1448هـ.');
is('pdf letters', clean('ﻣﺮﺣﺒﺎ ﺑﻜﻢ ﻓﻲ ﻻﻫﺎي'), 'مرحبا بكم في لاهاي'); is('blessing stays', clean('محمد ﷺ'), 'محمد ﷺ'); is('hidden', clean('مرحبا\u200f \u202bبكم\u202c'), 'مرحبا بكم'); is('spaces', clean('مرحبا   بكم  ، أهلا !'), 'مرحبا بكم، أهلا!');
is('english stays', clean('Hello , world ?'), 'Hello , world ?'); is('commas', clean('مرحبا, كيف الحال? Hello, ok?', { commas: true }), 'مرحبا، كيف الحال؟ Hello, ok?'); is('persian', clean('کتاب فی مصری', { persian: true }), 'كتاب في مصري');
is('digits latin', clean('السعر ١٬٢٥٠٫٥ في ۲۰۲۶', { digits: 'latin' }), 'السعر 1,250.5 في 2026'); is('digits arabic', clean('السعر 1,250.5 رقم a1 و www.x1.com', { digits: 'arabic' }), 'السعر ١٬٢٥٠٫٥ رقم a1 و www.x1.com'); is('marks kept', clean('كَتَبَ', { marks: false }), 'كَتَبَ');
is('lines', clean('أ\n\n\n\nب'), 'أ\n\nب'); is('hamza kept', clean('أإآؤئ'), 'أإآؤئ');
const say = (t, money) => { const f = read(t); return f && words({ ...f, money: f.money ?? money }); };
is('egp', say('1250', 'EGP'), 'فقط ألف ومائتان وخمسون جنيهًا مصريًا لا غير'); is('sar', say('٣٬٠٠٠ ريال', 'EGP'), 'فقط ثلاثة آلاف ريال سعودي لا غير'); is('usd', say('$15.75', 'EGP'), 'فقط خمسة عشر دولارًا أمريكيًا وخمسة وسبعون سنتًا لا غير'); is('no money', say('21', null), 'واحد وعشرون'); is('text', read('مرحبا 15 يوم'), null); is('date', read('12/5/2026'), null);
const d = today(0, new Date(2026, 11, 27, 9)); is('hijri', write(d), 'الأحد 18 رجب 1448 هـ الموافق 27 ديسمبر 2026 م'); is('numbers', write(d, { form: 'numbers' }), '1448/07/18'); is('levant', write(d, { form: 'gregorian', months: 'levant', weekday: false, digits: 'arabic' }), '٢٧ كانون الأول ٢٠٢٦ م'); is('move', write(today(1, new Date(2026, 11, 27, 9)), { form: 'hijri', weekday: false }), '19 رجب 1448 هـ');
console.log(right, 'right', wrong, 'wrong');
