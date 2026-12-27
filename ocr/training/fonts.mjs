// Fetches the open Arabic typefaces the digits are drawn in (SIL Open Font License, from Google Fonts) into training/fonts/.
import { mkdirSync, writeFileSync } from 'node:fs';

const families = `Alexandria Almarai Amiri Aref+Ruqaa Baloo+Bhaijaan+2 Beiruti Cairo Changa El+Messiri Fustat Handjet Harmattan
  IBM+Plex+Sans+Arabic Kufam Lateef Lemonada Mada Marhey Markazi+Text Mirza Noto+Kufi+Arabic Noto+Naskh+Arabic Noto+Sans+Arabic
  Parastoo Playpen+Sans+Arabic Readex+Pro Reem+Kufi Rubik Ruwudu Scheherazade+New Tajawal Vazirmatn Zain`.split(/\s+/).map((f) => [f, [400, 700]])
  .concat(['Alkalami', 'Gulzar', 'Katibeh', 'Lalezar', 'Noto+Nastaliq+Urdu', 'Qahiri', 'Rakkas'].map((f) => [f, [400]]));
const folder = new URL('./fonts/', import.meta.url);
mkdirSync(folder, { recursive: true });
let n = 0;
for (const [family, weights] of families) for (const weight of weights) {
  // Google sends small woff2 files to a browser that says it is a new one.
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family}:wght@${weight}`, { headers: { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36' } })).text();
  const url = css.match(/\/\* arabic \*\/[^}]*?url\((.*?)\)/s)?.[1];
  if (!url) { console.log('no Arabic part:', family, weight); continue; }
  writeFileSync(new URL(`${family.replaceAll('+', '')}-${weight}.woff2`, folder), Buffer.from(await (await fetch(url)).arrayBuffer())); n++;
}
console.log(n, 'font files');
