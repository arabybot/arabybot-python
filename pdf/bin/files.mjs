#!/usr/bin/env node
// npx searchable-arabic-pdf-files <folder>: puts everything the tool loads into one folder of your site.
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const folder = process.argv[2];
if (!folder) { console.error('Usage: npx searchable-arabic-pdf-files <folder>'); process.exit(1); }
mkdirSync(folder, { recursive: true });
const need = createRequire(import.meta.url), of = (name) => dirname(need.resolve(`${name}/package.json`));

// The reader and Tesseract's models.
execFileSync(process.execPath, [join(of('arabic-ocr'), 'bin/files.mjs'), folder], { stdio: ['ignore', 'ignore', 'inherit'] });
const pdfjs = of('pdfjs-dist');
for (const file of ['pdf.min.mjs', 'pdf.worker.min.mjs']) copyFileSync(join(pdfjs, 'build', file), join(folder, file));
cpSync(join(pdfjs, 'wasm'), join(folder, 'wasm'), { recursive: true });
copyFileSync(join(of('pdf-lib'), 'dist/pdf-lib.min.js'), join(folder, 'pdf-lib.min.js'));
copyFileSync(fileURLToPath(new URL('../src/searchable-pdf.js', import.meta.url)), join(folder, 'searchable-pdf.js'));
console.log(`Ready in ${folder}`);
