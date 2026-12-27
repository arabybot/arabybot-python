// Trains the reader of the digits: 400 pixels, one hidden layer, 16 signs. No library, about a minute.
//   node training/train.mjs --hold    keeps seven typefaces out and says how well they are read
//   node training/train.mjs           learns from all of them and writes src/digits.json
import { readFileSync, statSync, writeFileSync } from 'node:fs';

const at = (p) => new URL(p, import.meta.url), hold = process.argv.includes('--hold');
const PIXELS = 400, SIGNS = 16, HIDDEN = 56, ROUNDS = 7, BATCH = 32;
const unseen = /^(Cairo|Amiri|NotoNaskhArabic|Almarai|IBMPlexSansArabic|Harmattan|Mada)-/;
const sets = JSON.parse(readFileSync(at('./signs.json'))), bytes = readFileSync(at('./signs.bin')), learn = [], check = [];
let offset = 0;
for (const { file, labels } of sets) { labels.forEach((sign, i) => (hold && unseen.test(file) ? check : learn).push([offset + i, sign])); offset += labels.length; }
if (!hold) for (let i = 0; i < 4000; i++) check.push(learn[(Math.random() * learn.length) | 0]);

const normal = () => Math.sqrt(-2 * Math.log(Math.random() + 1e-9)) * Math.cos(2 * Math.PI * Math.random());
const a = new Float32Array(HIDDEN * PIXELS).map(() => normal() * 0.06), aBias = new Float32Array(HIDDEN), b = new Float32Array(SIGNS * HIDDEN).map(() => normal() * 0.12), bBias = new Float32Array(SIGNS);
const weights = [a, aBias, b, bBias], pace = weights.map((w) => new Float32Array(w.length)), slope = weights.map((w) => new Float32Array(w.length));
const x = new Float32Array(PIXELS), inked = new Int32Array(PIXELS), hidden = new Float32Array(HIDDEN), out = new Float32Array(SIGNS), back = new Float32Array(HIDDEN);

function forward(n) {
  let k = 0, most = -Infinity, sum = 0;
  for (let i = 0; i < PIXELS; i++) { x[i] = bytes[n * PIXELS + i] / 255; if (x[i]) inked[k++] = i; }
  for (let i = 0; i < HIDDEN; i++) { let s = aBias[i]; for (let j = 0; j < k; j++) s += a[i * PIXELS + inked[j]] * x[inked[j]]; hidden[i] = Math.max(0, s); }
  for (let c = 0; c < SIGNS; c++) { let s = bBias[c]; for (let i = 0; i < HIDDEN; i++) s += b[c * HIDDEN + i] * hidden[i]; out[c] = s; most = Math.max(most, s); }
  for (let c = 0; c < SIGNS; c++) sum += out[c] = Math.exp(out[c] - most);
  for (let c = 0; c < SIGNS; c++) out[c] /= sum;
  return k;
}
function report() {
  let right = 0, sure = 0, sureWrong = 0;
  for (const [n, sign] of check) { forward(n); const best = out.indexOf(Math.max(...out)); if (best === sign) right++; if (out[best] > 0.95) { sure++; if (best !== sign) sureWrong++; } }
  return `${((100 * right) / check.length).toFixed(2)} % right; surer than 95 %: ${((100 * sure) / check.length).toFixed(1)} %, of those wrong: ${((100 * sureWrong) / sure).toFixed(2)} %`;
}

let rate = 0.08;
for (let round = 1; round <= ROUNDS; round++, rate *= 0.55) {
  for (let i = learn.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [learn[i], learn[j]] = [learn[j], learn[i]]; }
  learn.forEach(([n, sign], count) => {
    const k = forward(n); back.fill(0);
    for (let c = 0; c < SIGNS; c++) { const d = out[c] - (c === sign ? 1 : 0); slope[3][c] += d; for (let i = 0; i < HIDDEN; i++) { slope[2][c * HIDDEN + i] += d * hidden[i]; back[i] += d * b[c * HIDDEN + i]; } }
    for (let i = 0; i < HIDDEN; i++) if (hidden[i] > 0) { slope[1][i] += back[i]; for (let j = 0; j < k; j++) slope[0][i * PIXELS + inked[j]] += back[i] * x[inked[j]]; }
    if ((count + 1) % BATCH) return;
    weights.forEach((w, q) => { for (let i = 0; i < w.length; i++) { pace[q][i] = 0.9 * pace[q][i] + slope[q][i] / BATCH + (q % 2 ? 0 : w[i] * 2e-5); w[i] -= rate * pace[q][i]; slope[q][i] = 0; } });
  });
  console.log(`round ${round}: ${report()}`);
}

if (!hold) {
  // One byte a weight: 32 KB, and the reading stays the same.
  const pack = (w) => { const step = w.reduce((m, v) => Math.max(m, Math.abs(v)), 0) / 127; return [Buffer.from(Int8Array.from(w, (v) => Math.round(v / step)).buffer).toString('base64'), Number(step.toPrecision(6))]; };
  const [first, firstStep] = pack(a), [second, secondStep] = pack(b), short = (w) => [...w].map((v) => Number(v.toFixed(4)));
  writeFileSync(at('../src/digits.json'), JSON.stringify({ h: HIDDEN, a: first, as: firstStep, ab: short(aBias), b: second, bs: secondStep, bb: short(bBias) }));
  console.log('src/digits.json', statSync(at('../src/digits.json')).size, 'bytes');
}
