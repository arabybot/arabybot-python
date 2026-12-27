// The pictures of the keys and of the touch strip. The letters are shapes, so they look the same on Windows and on a Mac.
import { readFileSync } from 'node:fs';

const LETTERS = JSON.parse(readFileSync(new URL('./letters.json', import.meta.url), 'utf8'));
const DAY = 86400000;
const SPACE = 230;
const LOOKS = {
  calm: { back: '#062b30', ink: '#ffffff', soft: '#9fd9cb', mark: '#5fe0bd', track: '#1d4a50' },
  warn: { back: '#ffc24b', ink: '#231700', soft: '#4d3500', mark: '#231700', track: '#d99a22' },
  bad: { back: '#ff8370', ink: '#2b0701', soft: '#541408', mark: '#2b0701', track: '#dd5a45' },
  dim: { back: '#1b2a2c', ink: '#e4eeec', soft: '#a9bcb9', mark: '#a9bcb9', track: '#33464a' },
};
const SAYS = {
  domain: { hold: 'on hold', redemption: 'redemption', deleted: 'being deleted', none: 'no public date', free: 'not registered', silent: 'no answer', wait: 'asking', empty: 'type a domain' },
  certificate: { name: 'wrong name', untrusted: 'not trusted', silent: 'no answer', wait: 'asking', empty: 'type a site' },
};

const wide = (text, face) => [...text].reduce((sum, sign) => sum + (LETTERS[face][sign]?.[0] ?? SPACE), 0) / 1000;

/** One line of text. at: x of its middle, or of its left end with left: true */
function line(text, { x, y, size, room, fill, face = 'bold', left = false }) {
  const scale = Math.min(size, room / (wide(text, face) || 1)) / 1000;
  let at = left ? x : x - wide(text, face) * scale * 500;
  const shapes = [...text].map(sign => {
    const [advance, path] = LETTERS[face][sign] ?? [SPACE, ''];
    const shape = path && `<path transform="translate(${at.toFixed(1)} ${y}) scale(${scale.toFixed(4)})" d="${path}"/>`;
    at += advance * scale;
    return shape;
  }).join('');
  return `<g fill="${fill}">${shapes}</g>`;
}

/** A name that does not fit is cut in its middle, because its two ends are what people know it by. */
function short(name, size, room) {
  let out = name;
  for (let keep = name.length - 1; wide(out, 'bold') * size > room && keep > 6; keep--) out = `${name.slice(0, Math.ceil(keep / 2))}…${name.slice(name.length - Math.floor(keep / 2))}`;
  return out;
}

/** How bad it is: calm, warn, bad or dim (nothing to say). */
export function level({ state, ends }, warn, now = Date.now()) {
  if (['expired', 'hold', 'redemption', 'deleted', 'name', 'untrusted'].includes(state)) return 'bad';
  if (state !== 'ok') return 'dim';
  return left(ends, now) <= warn ? 'warn' : 'calm';
}

/** Whole days between today and the end, counted on the calendar. */
export const left = (ends, now = Date.now()) => Math.floor(ends / DAY) - Math.floor(now / DAY);

/** What the large number says: { number, unit } or { words } */
export function count(kind, { state, ends }, now = Date.now()) {
  if (state !== 'ok' && state !== 'expired') return { words: SAYS[kind][state] ?? SAYS[kind].silent };
  const days = left(ends, now);
  if (days > 999) return { number: String(Math.floor(days / 365)), unit: 'years left' };
  if (days === 0) return { number: '0', unit: 'ends today' };
  return { number: String(Math.abs(days)), unit: `${Math.abs(days) === 1 ? 'day' : 'days'} ${days < 0 ? 'ago' : 'left'}` };
}

/** Two short lines out of "being deleted" and the like. */
function twoLines(words, look, y) {
  const all = words.split(' ');
  const lines = all.length > 1 ? [all.slice(0, -1).join(' '), all.at(-1)] : all;
  return lines.map((one, i) => line(one, { x: 72, y: y + (lines.length > 1 ? i * 26 - 6 : 8), size: 27, room: 128, fill: look.ink })).join('');
}

export function key(kind, name, answer, { warn = 30, now = Date.now(), place = '' } = {}) {
  const look = LOOKS[level(answer, warn, now)];
  const said = count(kind, answer, now);
  // co.uk and com.eg stay together
  const dot = name.search(/\.(?:(?:com|net|org|co|gov|edu|ac)\.)?[^.]+$/);
  const parts = [`<rect width="144" height="144" fill="${look.back}"/>`];
  if (name) parts.push(line(short(name.slice(0, dot), 19, 126), { x: 72, y: 25, size: 21, room: 128, fill: look.ink }), line(short(name.slice(dot), 17, 126) + (place && `  ${place}`), { x: 72, y: 43, size: 16, room: 128, fill: look.soft, face: 'medium' }));
  if (said.words) parts.push(twoLines(said.words, look, name ? 88 : 72));
  else parts.push(line(said.number, { x: 72, y: 95, size: 62, room: 128, fill: look.ink }), line(said.unit, { x: 72, y: 115, size: 18, room: 128, fill: look.soft, face: 'medium' }));
  // A domain is paid by the year and gets a line of a year. A certificate gets the round seal it is known by.
  if (kind === 'certificate') parts.push(`<g fill="none" stroke="${look.mark}" stroke-width="3"><circle cx="72" cy="129" r="6"/></g><path fill="${look.mark}" d="M20 128h38v3H20zM86 128h38v3H86z"/>`);
  else parts.push(`<rect x="20" y="127" width="104" height="6" rx="3" fill="${look.track}"/>`, said.words ? '' : `<rect x="20" y="127" width="${bar(answer, now, 104)}" height="6" rx="3" fill="${look.mark}"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">${parts.join('')}</svg>`;
}

const bar = ({ ends }, now, room) => Math.max(0, Math.min(room, Math.round(left(ends, now) / 365 * room)));

/** The part of the touch strip above a dial: 200 x 100. at and all: which one of the list this is. */
export function strip(name, answer, { warn = 30, now = Date.now(), at = 1, all = 1 } = {}) {
  const look = LOOKS[level(answer, warn, now)];
  const said = count('domain', answer, now);
  const which = all > 1 ? `${at}/${all}` : '', room = 172 - (which ? wide(which, 'medium') * 15 + 10 : 0);
  const parts = [`<rect width="200" height="100" fill="${look.back}"/>`, line(short(name || 'type your domains', 20, room), { x: 14, y: 28, size: 20, room, fill: look.ink, left: true })];
  if (said.words) parts.push(name ? line(said.words, { x: 14, y: 65, size: 26, room: 172, fill: look.ink, left: true }) : '');
  else {
    const size = Math.min(46, 100 / wide(said.number, 'bold'));
    parts.push(line(said.number, { x: 13, y: 74, size, room: 100, fill: look.ink, left: true }), line(said.unit, { x: 20 + wide(said.number, 'bold') * size, y: 74, size: 17, room: 80, fill: look.soft, face: 'medium', left: true }));
    parts.push(`<rect x="14" y="86" width="172" height="5" rx="2.5" fill="${look.track}"/><rect x="14" y="86" width="${bar(answer, now, 172)}" height="5" rx="2.5" fill="${look.mark}"/>`);
  }
  if (which) parts.push(line(which, { x: 186 - wide(which, 'medium') * 15, y: 27, size: 15, room: 60, fill: look.soft, face: 'medium', left: true }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" width="200" height="100">${parts.join('')}</svg>`;
}
