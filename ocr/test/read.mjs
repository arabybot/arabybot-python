// Reads the 80 pictures in test/pictures in a real browser and compares them with what is written on them.
//   npm run files && npm test
import { createReadStream, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('..', import.meta.url)), only = process.argv[2] || '';
const types = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.json': 'application/json' };
const server = createServer((request, answer) => {
  const file = join(root, normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)));
  if (!file.startsWith(root) || !existsSync(file)) { answer.writeHead(404); answer.end(); return; }
  answer.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }); createReadStream(file).pipe(answer);
}).listen(0, '127.0.0.1');
await new Promise((ready) => server.on('listening', ready));
const base = `http://127.0.0.1:${server.address().port}/`;

// Marks above the letters and the stretching line are not counted; every other character is.
const plain = (s) => s.replace(/[\u064b-\u0652\u0670\u0640\u200c-\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim();
const numbers = (s) => s.match(/[٠-٩0-9]+/g) || [];
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; }
  return row[b.length];
}

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined }), page = await browser.newPage(), errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${base}test/page.html`);
const report = [], start = Date.now();
let right = 0, all = 0;
for (const file of readdirSync(join(root, 'test/pictures')).filter((f) => f.endsWith('.png') && f.includes(only))) {
  const written = plain(readFileSync(join(root, 'test/pictures', `${file.split('-')[0]}.txt`), 'utf8'));
  const result = await page.evaluate(async (url) => {
    const picture = new Image(); picture.src = url; await picture.decode();
    const { text, sure } = await ArabicOcr.read(picture, picture.naturalWidth, picture.naturalHeight, { base: '/demo/files/' });
    return { text, sure };
  }, `/test/pictures/${file}`);
  const read = plain(result.text), left = numbers(read);
  for (const number of numbers(written)) { all++; const at = left.indexOf(number); if (at >= 0) { left.splice(at, 1); right++; } }
  report.push({ file, wrong: distance(written, read) / written.length, sure: Math.round(result.sure), written, read });
}
const time = (Date.now() - start) / report.length;
await browser.close(); server.close();

const wrong = (100 * report.reduce((n, r) => n + r.wrong, 0)) / report.length, share = (100 * right) / all;
writeFileSync(join(root, 'test/report.json'), JSON.stringify(report, null, 1));
for (const r of [...report].sort((p, q) => q.wrong - p.wrong).slice(0, 5)) console.log(`${(100 * r.wrong).toFixed(1).padStart(5)} % wrong  ${r.file}\n         ${r.read}`);
console.log(`\n${report.length} pictures: ${wrong.toFixed(1)} % of the characters wrong, ${right} of ${all} numbers right, ${time.toFixed(0)} ms a picture`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
if (!only && (wrong > 3 || share < 85)) { console.error('Worse than it should be: at most 3 % wrong and at least 85 % of the numbers.'); process.exit(1); }
