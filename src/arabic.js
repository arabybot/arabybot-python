'use strict';
// One spelling for an Arabic text. It is for comparing, never for showing.

const LETTERS = new Map();
const same = (from, to) => { for (const c of from) LETTERS.set(c, to); };
same('\u0622\u0623\u0625\u0671', '\u0627'); // آ أ إ ٱ
same('\u0649\u06cc\u06d0\u0626', '\u064a'); // ى ی ې ئ
same('\u0624', '\u0648'); // ؤ
same('\u06a9', '\u0643'); // ک
same('\u0629\u06be\u06c1\u06d5', '\u0647'); // ة ھ ہ ە
same('\u066b', '.');
same('\u066c', ',');
for (let digit = 0; digit < 10; digit++) {
  LETTERS.set(String.fromCharCode(0x660 + digit), String(digit));
  LETTERS.set(String.fromCharCode(0x6f0 + digit), String(digit));
}

// Vowel signs, tatweel, accents that stand on their own, and invisible marks of direction
const MARK = /[\u0300-\u036f\u0610-\u061a\u061c\u0640\u064b-\u065f\u0670\u06d6-\u06dc\u06df-\u06e4\u06e7\u06e8\u06ea-\u06ed\u08ca-\u08e1\u08e3-\u08ff\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/;
// The joined shapes that come out of old programs and PDF files, and accented Latin letters
const JOINED = /[\ufb50-\ufdff\ufe70-\ufefc]/;
const ACCENTED = /[\u00c0-\u024f\u1e00-\u1eff]/;
const ARABIC_LETTER = '\\u0621-\\u064a\\u066e-\\u06d3\\u06d5';
const WORDS = new RegExp(`[${ARABIC_LETTER}]{2,}`, 'g');
const HAS_ARABIC = new RegExp(`[${ARABIC_LETTER}]`);

function fold(c) {
  if (c <= '\u007f') return c.toLowerCase();
  if (MARK.test(c)) return '';
  if (JOINED.test(c)) return Array.from(c.normalize('NFKC').trim(), fold).join('');
  if (ACCENTED.test(c)) return c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return LETTERS.get(c) || c.toLowerCase();
}

const FOLDED = new Map();
function folded(c) {
  let to = FOLDED.get(c);
  if (to === undefined) FOLDED.set(c, to = fold(c));
  return to;
}

/** The text in one spelling, with every run of blanks as one space. */
function normalize(text) {
  let result = '';
  let blank = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (/\s/.test(c)) { blank = result !== ''; continue; }
    const to = folded(c);
    if (to === '') continue;
    if (blank) { result += ' '; blank = false; }
    result += to;
  }
  return result;
}

/** The same, and for each of its characters the place of the character it came from. */
function normalizeWithPlaces(text) {
  let result = '';
  const places = [];
  let blank = -1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (/\s/.test(c)) { if (result !== '' && blank < 0) blank = i; continue; }
    const to = folded(c);
    if (to === '') continue;
    if (blank >= 0) { result += ' '; places.push(blank); blank = -1; }
    for (let k = 0; k < to.length; k++) places.push(i);
    result += to;
  }
  return { text: result, places };
}

const hasArabic = text => HAS_ARABIC.test(text);
const arabicWords = normalized => normalized.match(WORDS) || [];
const isMark = c => MARK.test(c);

module.exports = { normalize, normalizeWithPlaces, hasArabic, arabicWords, isMark };
