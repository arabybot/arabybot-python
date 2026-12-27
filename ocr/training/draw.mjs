// Draws numbers the way phones, scanners and designs show them, cuts them into signs with the reader's own code, and keeps
// each sign with its name. node training/draw.mjs [numbers per typeface]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const at = (p) => new URL(p, import.meta.url), each = Number(process.argv[2]) || 600;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const fonts = readdirSync(at('./fonts/')).filter((f) => f.endsWith('.woff2')).sort(), sets = [];

async function draw(page, file) {
  return page.evaluate(async ([data, each]) => {
    const face = new FontFace('Drawn', `url(data:font/woff2;base64,${data})`);
    await face.load(); document.fonts.clear(); document.fonts.add(face);
    const arabic = '٠١٢٣٤٥٦٧٨٩', persian = '۰۱۲۳۴۵۶۷۸۹', others = '0123456789اهحمدوعسABEKSmo؛:(زرلن';
    const names = { '/': 10, '.': 11, '-': 12, '٪': 13, '%': 13, '٫': 14, ',': 14 }; // everything else is 15, "not a digit"
    const R = Math.random, any = (list) => list[(R() * list.length) | 0];
    const small = document.createElement('canvas'), a = small.getContext('2d'), large = document.createElement('canvas'), b = large.getContext('2d', { willReadFrequently: true });

    // A typeface without these digits would be drawn with another one: leave it out.
    const has = (sign) => ['monospace', 'serif'].every((other) => {
      const size = (font) => { a.font = font; const m = a.measureText(sign); return [m.width, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent].join(); };
      return size(`100px Drawn,${other}`) !== size(`100px ${other}`);
    });
    if (![...arabic].every(has)) return null;
    const hasPersian = [...persian].every(has), patches = [], labels = [];

    for (let q = 0; q < each; q++) {
      // The number: digits, now and then a separator, a foreign sign, a percent sign or a full stop.
      const digits = hasPersian && R() < 0.2 ? persian : arabic, length = 1 + ((R() * 7) | 0), mixed = R() < 0.16;
      let s = '';
      for (let i = 0; i < length; i++) s += mixed && R() < 0.6 ? any(others) : i && i < length - 1 && R() < 0.12 && /[٠-٩۰-۹]$/.test(s) ? any('/.-٫,') : any(digits);
      const end = R(); if (end < 0.12) s += '.'; else if (end < 0.14) s = `.${s}`; else if (end < 0.16) s = `${any('٪%')}${s}`;
      if (!/[٢٣٤٥٦٧٨٩١۱-۹0-9A-Zاحمدعلن]/.test(s)) continue; // dots alone say nothing

      // Its size, colour, slant and spacing.
      const size = 16 + R() * 30, up = size < 24 ? 3 : size < 34 ? 2 : 1, pad = 24, gap = R() < 0.3 ? R() * size * 0.06 : 0, tone = (R() * 60) | 0;
      small.width = Math.ceil(size * (s.length * 0.95 + 2)) + pad * 2; small.height = Math.ceil(size * 2.2) + pad * 2;
      a.fillStyle = '#fff'; a.fillRect(0, 0, small.width, small.height); a.fillStyle = `rgb(${tone},${tone},${tone})`; a.font = `${size}px Drawn`; a.textBaseline = 'alphabetic';
      a.save(); a.translate(pad + R(), pad + size * 1.4 + R()); a.transform(1, (R() - 0.5) * 0.05, R() < 0.3 ? -R() * 0.18 : 0, 1, 0, 0);
      let x = 0; for (const sign of s) { a.fillText(`\u202d${sign}`, x, 0); x += a.measureText(sign).width + gap; }
      a.restore(); if (x > small.width - pad * 2) continue;

      // What a camera or a strong compression does to it.
      large.width = small.width * up; large.height = small.height * up; b.imageSmoothingQuality = 'high';
      b.filter = R() < 0.5 ? `blur(${(R() * 0.025 * size * up).toFixed(2)}px)` : 'none'; b.drawImage(small, 0, 0, large.width, large.height); b.filter = 'none';
      const pixels = b.getImageData(0, 0, large.width, large.height).data, grey = new Uint8Array(large.width * large.height), noise = R() < 0.4 ? R() * 50 : 0, ink = 0.8 + R() * 0.8;
      for (let i = 0; i < grey.length; i++) { const v = 255 - (255 - pixels[i * 4]) * ink + (R() - 0.5) * noise; grey[i] = v < 0 ? 0 : v > 235 ? 255 : v; }

      const signs = ArabicDigits.signs(grey, large.width, large.height);
      if (signs.length !== [...s].length) continue; // two signs touched, or one fell apart
      [...s].forEach((sign, i) => { let n = arabic.indexOf(sign); if (n < 0) n = persian.indexOf(sign); labels.push(n < 0 ? names[sign] ?? 15 : n); patches.push(signs[i].patch); });
    }
    const flat = new Uint8Array(patches.length * 400); patches.forEach((p, i) => flat.set(p, i * 400));
    let text = ''; for (let i = 0; i < flat.length; i += 8192) text += String.fromCharCode(...flat.subarray(i, i + 8192));
    return { labels, data: btoa(text) };
  }, [readFileSync(at(`./fonts/${file}`)).toString('base64'), each]);
}

const lanes = 4;
await Promise.all(Array.from({ length: lanes }, async (_, lane) => {
  const page = await browser.newPage();
  await page.setContent('<!doctype html><body></body>');
  await page.addScriptTag({ content: readFileSync(at('../src/arabic-digits.js'), 'utf8') });
  for (const file of fonts.filter((_, i) => i % lanes === lane)) {
    const r = await draw(page, file);
    if (r) sets.push({ file, labels: r.labels, data: Buffer.from(r.data, 'base64') }); else console.log('no digits in', file);
  }
}));
await browser.close();
sets.sort((p, q) => (p.file < q.file ? -1 : 1));
writeFileSync(at('./signs.json'), JSON.stringify(sets.map(({ file, labels }) => ({ file, labels }))));
writeFileSync(at('./signs.bin'), Buffer.concat(sets.map((s) => s.data)));
console.log(sets.length, 'font files,', sets.reduce((n, s) => n + s.labels.length, 0), 'signs');
