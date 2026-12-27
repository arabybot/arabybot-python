// Tests of whatsapp-dates.js, and files made by it for ExifTool to read: node js-ab.cjs <fixtures> <out folder>
const W = require('./ab/whatsapp-dates.js');
const fs = require('fs'), path = require('path');
const [, , fx, out] = process.argv;
let ok = 0, bad = 0;
const is = (what, got, want) => { if (JSON.stringify(got) === JSON.stringify(want)) ok++; else { bad++; console.log('WRONG', what, '\n  got ', JSON.stringify(got), '\n  want', JSON.stringify(want)); } };
const say = (n, chats) => { const x = W.find(n, chats); return x && W.exif(x) + ' ' + x.from; };

for (const [n, w] of [
  ['IMG-20261227-WA0012.jpg', '2026:12:27 12:00:12 day'], ['IMG-20210628-WA0074.jpg', '2021:06:28 12:01:14 day'], ['VID-20240229-WA0003.mp4', '2024:02:29 12:00:03 day'],
  ['img-20240229-wa0003(1).jpg', '2024:02:29 12:00:03 day'], ['IMG-20230229-WA0003.jpg', null], ['IMG-20261227-WA99999.jpg', '2026:12:27 23:59:59 day'],
  ['WhatsApp Image 2026-12-27 at 14.05.33.jpeg', '2026:12:27 14:05:33 name'], ['WhatsApp Image 2026-12-27 at 2.05.33 PM.jpeg', '2026:12:27 14:05:33 name'],
  ['WhatsApp Image 2026-12-27 at 12.05.33 AM (2).jpeg', '2026:12:27 00:05:33 name'], ['WhatsApp Video 2026-12-27 at 14.05.33_a1b2c3d4.mp4', '2026:12:27 14:05:33 name'],
  ['WhatsApp-Image-2025-10-27-at-14.05.33-1.jpeg', '2025:10:27 14:05:33 name'], ['Imagen de WhatsApp 2026-12-27 a las 14.05.33_a1b2c3d4.jpg', '2026:12:27 14:05:33 name'],
  ['صورة واتساب بتاريخ 1447-05-14 في 09.56.01_988375b7.jpg', '2025:11:05 09:56:01 name'], ['صورة-واتساب-بتاريخ-1447-05-14-في-09.56.01_988375b7-2.jpg', '2025:11:05 09:56:01 name'],
  ['صورة واتساب بتاريخ ١٤٤٧-٠٥-١٤ في ٠٩.٥٦.٠١_988375b7.jpg', '2025:11:05 09:56:01 name'], ['صورة واتساب بتاريخ 1447-05-31 في 09.56.01.jpg', null],
  ['صورة واتساب بتاريخ 2026-12-27 في 2.05.33 م.jpg', '2026:12:27 14:05:33 name'], ['WhatsApp Image 2026-12-27.jpg', '2026:12:27 12:00:00 day'],
  ['00000012-PHOTO-2026-12-27-14-05-33.jpg', '2026:12:27 14:05:33 name'], ['DSC_20261227_140533.jpg', null], ['Screenshot 2026-12-27 at 14.05.33.png', null], ['WhatsApp.jpg', null],
  ['WhatsApp Image 1998-12-27 at 14.05.33.jpg', null],
]) is(n, say(n), w);

const c = (t) => W.chat(t);
const en = c('\ufeff27/12/2026, 14:05 - Sara: IMG-20261227-WA0012.jpg (file attached)\n27/12/2026, 14:05 - Sara: IMG-20261227-WA0013.jpg (file attached)\nnice\n28/12/2026, 00:01 - Sara: IMG-20261227-WA0014.jpg (file attached)\r\n');
is('chat 1', say('IMG-20261227-WA0012.jpg', en), '2026:12:27 14:05:00 chat'); is('chat 2', say('IMG-20261227-WA0013.jpg', en), '2026:12:27 14:05:01 chat');
is('chat next day', say('IMG-20261227-WA0014.jpg', en), '2026:12:28 00:01:00 chat'); is('not in chat', say('IMG-20261227-WA0015.jpg', en), '2026:12:27 12:00:15 day'); is('copy', say('IMG-20261227-WA0012 (1).jpg', en), '2026:12:27 14:05:00 chat');
is('US', say('IMG-20260304-WA0001.jpg', c('3/4/26, 2:05\u202fPM - Sam: \u200eIMG-20260304-WA0001.jpg (file attached)')), '2026:03:04 14:05:00 chat');
const ar = c('٢٧\u200f/١٢\u200f/٢٠٢٦، ٢:٠٥ م - سارة: \u200fIMG-20261227-WA0012.jpg (الملف مرفق)\n٢٧\u200f/١٢\u200f/٢٠٢٦، ٩:٠٥ ص - سارة: \u200fVID-20261227-WA0001.mp4 (الملف مرفق)');
is('ar pm', say('IMG-20261227-WA0012.jpg', ar), '2026:12:27 14:05:00 chat'); is('ar am', say('VID-20261227-WA0001.mp4', ar), '2026:12:27 09:05:00 chat');
is('hijri chat', say('IMG-20251105-WA0012.jpg', c('14/05/1447, 09:56 - سارة: IMG-20251105-WA0012.jpg (الملف مرفق)')), '2025:11:05 09:56:00 chat');
is('other date', say('IMG-20251105-WA0012.jpg', c('01/01/2020, 09:56 - x: IMG-20251105-WA0012.jpg (file attached)')), '2025:11:05 12:00:12 day');

// every day of 1430 to 1480 against the browser's own calendar
const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC' });
let days = 0;
for (let d = 14242; ; d++) {
  const p = Object.fromEntries(f.formatToParts(new Date(d * 864e5 + 432e5)).map((x) => [x.type, x.value]));
  if (+p.year > 1480) break;
  const x = W.find(`صورة واتساب بتاريخ ${parseInt(p.year)}-${p.month}-${p.day} في 09.56.01.jpg`);
  if (!x || x.day !== d) { bad++; console.log('WRONG day', d, p); break; }
  days++;
}
console.log('Hijri days checked:', days);

// real files
fs.mkdirSync(out, { recursive: true });
const read = (n) => new Uint8Array(fs.readFileSync(path.join(fx, n)));
const made = [];
const put = (n, b, x) => { fs.writeFileSync(path.join(out, n), b); made.push({ name: n, bytes: b, data: b, size: b.length, sum: W.crc(b), date: W.moment(x) }); };
for (const [src, n] of [['plain.jpg', 'IMG-20261227-WA0012.jpg'], ['turned-le.jpg', 'IMG-20261227-WA0013.jpg'], ['turned-be.jpg', 'IMG-20261227-WA0014.jpg'], ['nodate.jpg', 'IMG-20261227-WA0015.jpg'], ['plain.jpg', 'صورة واتساب بتاريخ 1447-05-14 في 09.56.01_988375b7.jpg']]) {
  const x = W.find(n); put(n, W.jpeg(read(src), x), x);
}
{ const x = W.find('VID-20261227-WA0004.mp4'); put('VID-20261227-WA0004.mp4', W.mp4(read('plain.mp4'), x), x); }
is('has a date', W.jpeg(read('dated.jpg'), W.find('IMG-20261227-WA0012.jpg')), null);
is('done twice', W.jpeg(made[0].bytes, W.find('IMG-20261227-WA0012.jpg')), null);
is('video twice', W.mp4(made[5].bytes, W.find('IMG-20261227-WA0012.jpg')), null);
for (const [k, b] of [['jpeg', read('plain.png')], ['mp4', read('plain.jpg')]]) { let e = ''; try { W[k](b, W.find('IMG-20261227-WA0012.jpg')); } catch (x) { e = x.message; } is(k + ' of another kind', e, k); }
{ let e = ''; const b = read('plain.jpg').slice(0, 1); try { W.jpeg(b, W.find('IMG-20261227-WA0012.jpg')); } catch (x) { e = x.message; } is('cut', e, 'jpeg'); }
made.push({ ...made[0] });
fs.writeFileSync(path.join(out, 'all.zip'), Buffer.concat(W.zip(made).map((b) => Buffer.from(b))));
console.log(`ok ${ok}, wrong ${bad}`);
process.exit(bad ? 1 : 0);
