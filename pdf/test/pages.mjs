// Makes test/pages.pdf (four office pages drawn to look scanned) searchable in a real browser and checks the finished file:
// its words can be found, its pages look exactly as before, and files that cannot be done are refused with a reason.
//   npm run files && npm test
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html; charset=utf-8', '.wasm': 'application/wasm' };
const server = createServer((request, answer) => {
  const file = join(root, normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)));
  if (!file.startsWith(root) || !existsSync(file)) { answer.writeHead(404); answer.end(); return; }
  answer.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }); createReadStream(file).pipe(answer);
}).listen(0, '127.0.0.1');
await new Promise((ready) => server.on('listening', ready));

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined }), page = await browser.newPage(), errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/test/page.html`);
await page.evaluate(() => {
  window.base = '/demo/files/';
  window.fetchFile = async (url, name, type) => new File([await (await fetch(url)).blob()], name, { type });
  window.pictures = async (file) => { // every page as pdf.js draws it
    const doc = await SearchablePdf.open([file], { base }), list = [];
    for (let n = 1; n <= doc.pages; n++) list.push((await SearchablePdf.draw(await doc.view.getPage(n), 1200)).canvas.toDataURL());
    return list;
  };
});
let failed = 0;
const check = (name, good, more = '') => { console.log(`${good ? 'ok  ' : 'FAIL'} ${name}${more && ` (${more})`}`); if (!good) failed++; };

const made = await page.evaluate(async () => {
  const file = await fetchFile('/test/pages.pdf', 'pages.pdf', 'application/pdf'), start = performance.now(), doc = await SearchablePdf.open([file], { base });
  const pdf = await SearchablePdf.make(doc, { base }), time = performance.now() - start;
  window.finished = new File([pdf], 'finished.pdf', { type: 'application/pdf' });
  const before = await pictures(file), after = await pictures(finished);
  const again = await SearchablePdf.open([finished], { base }); await SearchablePdf.make(again, { base });
  const bytes = new Uint8Array(await pdf.arrayBuffer()); let text = ''; for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { pdf: btoa(text), before: file.size, after: pdf.size, time, same: before.length === after.length && before.every((p, i) => p === after[i]), own: again.read.every((r) => r.own), sure: doc.read.map((r) => Math.round(r.sure)) };
});
const bytes = Buffer.from(made.pdf, 'base64');
mkdirSync(join(root, 'test/out'), { recursive: true }); writeFileSync(join(root, 'test/out/pages.pdf'), bytes);

const doc = await getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise, missing = [];
let words = 0, found = 0, numbers = 0, numbersFound = 0;
for (let n = 1; n <= doc.numPages; n++) {
  const written = readFileSync(join(root, `test/pages/${n}.txt`), 'utf8'), text = (await (await doc.getPage(n)).getTextContent()).items.map((i) => i.str).join(' ');
  for (const word of new Set((written.match(/[\u0621-\u064a]+/g) || []).filter((w) => w.length > 2))) { words++; if (text.includes(word)) found++; else missing.push(word); }
  for (const number of written.match(/\d+/g) || []) { numbers++; if (text.includes(number)) numbersFound++; else missing.push(number); }
}
check('the words can be found', found / words > 0.93, `${found} of ${words}, missing: ${missing.join(' ') || 'none'}`);
check('the numbers can be found', numbersFound / numbers > 0.9, `${numbersFound} of ${numbers}`);
check('the pages look exactly as before', made.same);
check('the file hardly grows', made.after < made.before * 1.03, `${Math.round(made.before / 1024)} KB, then ${Math.round(made.after / 1024)} KB`);
check('a finished file is left as it is', made.own);
console.log(`     ${(made.time / 1000 / doc.numPages).toFixed(1)} s a page, certainty ${made.sure.join(', ')}`);

const refused = (name, make) => page.evaluate(async (code) => { try { await SearchablePdf.open(await new Function(`return (async () => ${code})()`)(), { base }); return 'opened'; } catch (e) { return e.code; } }, make).then((code) => check(`${name}: refused with "${code}"`, code === { 'broken file': 'broken', 'broken photo': 'broken', 'two PDFs': 'one' }[name]));
await refused('broken file', "[new File(['no pdf'], 'x.pdf', { type: 'application/pdf' })]");
await refused('broken photo', "[new File(['no photo'], 'x.jpg', { type: 'image/jpeg' })]");
await refused('two PDFs', '[finished, finished]');

const photos = await page.evaluate(async () => {
  const source = await SearchablePdf.open([await fetchFile('/test/pages.pdf', 'pages.pdf', 'application/pdf')], { base }), files = [];
  for (const n of [1, 2]) { const { canvas } = await SearchablePdf.draw(await source.view.getPage(n), 1800); files.push(new File([await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.9))], `photo ${n}.jpg`, { type: 'image/jpeg' })); }
  const doc = await SearchablePdf.open(files, { base }); let calls = 0;
  await SearchablePdf.make(doc, { base, lanes: 1, done: () => calls++, stop: () => calls > 0 });
  return { pages: doc.pages, name: doc.name, read: doc.read.filter(Boolean).length, text: SearchablePdf.text(doc).length };
});
check('photos become pages', photos.pages === 2 && photos.name === 'photo 1.pdf' && photos.text > 200);
check('stopping keeps the pages that are done', photos.read === 1);
check('no errors in the page', !errors.length, errors.join('; '));
await browser.close(); server.close(); process.exit(failed ? 1 : 0);
