// The page of the day: the Hijri day as a large number and its month below, drawn as shapes, because the program does not join Arabic letters in pictures.
import { readFileSync } from 'node:fs';

const { chars, months } = JSON.parse(readFileSync(new URL('./letters.json', import.meta.url), 'utf8'));

export function calendar({ day, month }, digits = 'latin') {
  const signs = [...String(day)].map(sign => (digits === 'arabic' ? '٠١٢٣٤٥٦٧٨٩'[sign] : sign));
  const wide = signs.reduce((sum, sign) => sum + chars[sign][0], 0);
  const scale = 0.088;
  let x = 72 - wide * scale / 2;
  const number = signs.map(sign => {
    const drawn = `<path transform="translate(${x.toFixed(1)} 84) scale(${scale})" d="${chars[sign][1]}"/>`;
    x += chars[sign][0] * scale;
    return drawn;
  }).join('');
  const [length, path] = months[month - 1];
  const small = Math.min(0.036, 118 / length);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144"><rect width="144" height="144" fill="#1f0f45"/><rect y="0" width="144" height="16" fill="#b9a2ff"/><g fill="#1f0f45"><circle cx="44" cy="8" r="4"/><circle cx="100" cy="8" r="4"/></g><g fill="#fff">${number}</g><path fill="#cbbaff" transform="translate(${(72 - length * small / 2).toFixed(1)} 122) scale(${small.toFixed(4)})" d="${path}"/></svg>`;
}
