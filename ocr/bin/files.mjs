#!/usr/bin/env node
// npx arabic-ocr-files <folder>: puts everything the reader fetches into one folder of your site.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

const folder = process.argv[2];
if (!folder) { console.error('Usage: npx arabic-ocr-files <folder>'); process.exit(1); }
mkdirSync(folder, { recursive: true });

const need = createRequire(import.meta.url), here = fileURLToPath(new URL('../src/', import.meta.url));
const js = join(dirname(need.resolve('tesseract.js/package.json')), 'dist');
const core = dirname(createRequire(need.resolve('tesseract.js/package.json')).resolve('tesseract.js-core/package.json'));
const copies = [
  ...['arabic-ocr.js', 'arabic-digits.js', 'digits.json'].map((f) => join(here, f)),
  join(js, 'tesseract.min.js'), join(js, 'worker.min.js'),
  ...['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js'].map((f) => join(core, f)),
];
for (const from of copies) if (existsSync(from)) copyFileSync(from, join(folder, from.split(/[\\/]/).pop()));

// The fast models of Tesseract (Apache-2.0), fixed to one release and checked.
const from = 'https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/';
const models = {
  'ara.traineddata': ['ara.traineddata', 'e3206d3dc87fd50c24a0fb9f01838615911d25168f4e64415244b67d2bb3e729'],
  'Arabic.traineddata': ['script/Arabic.traineddata', '47c262ac4e843c024df87ffa1363b77a821a843c069c71ef7650f4d2ecfea1e8'],
  'eng.traineddata': ['eng.traineddata', '7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2'],
};
const sum = (bytes) => createHash('sha256').update(bytes).digest('hex');
for (const [name, [path, hash]] of Object.entries(models)) {
  const to = join(folder, name);
  if (existsSync(to)) { try { if (sum(gunzipSync(readFileSync(to))) === hash) continue; } catch { /* written again below */ } }
  const answer = await fetch(from + path);
  if (!answer.ok) throw new Error(`${from + path}: ${answer.status}`);
  const bytes = Buffer.from(await answer.arrayBuffer());
  if (sum(bytes) !== hash) throw new Error(`${name} is not the file this version was tested with`);
  writeFileSync(to, gzipSync(bytes, { level: 9 })); // half the size; tesseract.js unpacks it by itself
}
console.log(`Ready in ${folder}`);
