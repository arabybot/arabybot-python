/** Questions about a piece of text. Nothing here needs a page. */

/** Combining marks: vowel signs, shadda, small letters above and below. */
const MARK = '\\p{M}';
const ARABIC = '(?:(?=\\p{L})\\p{Script=Arabic})';
const ARABIC_LETTER = new RegExp(ARABIC, 'u');
const ARABIC_LETTERS = new RegExp(ARABIC, 'gu');
const LATIN_LETTERS = /\p{Script=Latin}/gu;

/** Letters that join the one before them and never the one after. */
const JOINS_BACK_ONLY = /[\u0622-\u0625\u0627\u0629\u062F-\u0632\u0648\u0671-\u0673\u0675-\u0677\u0688-\u0699\u06C0\u06C3-\u06CB\u06CD\u06CF\u06D2\u06D3\u06D5\u06EE\u06EF]/u;
const JOINS_NOTHING = /[\u0621\u0674]/u;
const TATWEEL = '\u0640';

const count = (text: string, pattern: RegExp): number => text.match(pattern)?.length ?? 0;

export const hasArabic = (text: string): boolean => ARABIC_LETTER.test(text);

/** True when the text has more Arabic than Latin letters, so that Arabic rules apply to its commas and its direction. */
export const isMainlyArabic = (text: string): boolean =>
  hasArabic(text) && count(text, ARABIC_LETTERS) >= count(text, LATIN_LETTERS);

/** The letters of the text, each of them once. */
export const arabicLetters = (text: string): string[] => [...new Set(text.normalize('NFKC').match(ARABIC_LETTERS) ?? [])];

/** True when at least two letters of the text are joined: «سعر» is, «دار» is not. */
export function hasJoinedLetters(text: string): boolean {
  const joinsNext = (c: string): boolean =>
    c === TATWEEL || (ARABIC_LETTER.test(c) && !JOINS_BACK_ONLY.test(c) && !JOINS_NOTHING.test(c));
  let previous = '';
  for (const c of text) {
    if (/\p{M}/u.test(c)) continue;
    if (previous && joinsNext(previous) && (c === TATWEEL || (ARABIC_LETTER.test(c) && !JOINS_NOTHING.test(c)))) return true;
    previous = c;
  }
  return false;
}

const ARABIC_MARKS: Record<string, string> = { ',': '،', ';': '؛', '?': '؟' };

/** The text with Arabic commas, semicolons and question marks, or null when they are right already. */
export function fixPunctuation(text: string): string | null {
  const fixed = text
    // After an Arabic letter, or before one, with or without a space: «مرحبا, أهلا».
    .replace(new RegExp(`(${ARABIC}${MARK}*\\s?)([,;?])`, 'gu'), (_, before: string, mark: string) => before + ARABIC_MARKS[mark])
    .replace(new RegExp(`([,;?])(?=\\s*${ARABIC})`, 'gu'), (mark) => ARABIC_MARKS[mark] ?? mark)
    // At the end of a sentence that closes with a number or a Latin name: «هل وصل طلب 1520?».
    .replace(/\?(?=[!?؟.…»)"”']*(?:\s|$))/gu, '؟');
  return fixed === text ? null : fixed;
}

/** Addresses, and names and codes in Latin letters with their numbers: «iPhone 15», «A4», «v2.1». */
const NOT_PROSE = /\S*(?:\/\/|@|www\.)\S*|[\p{Script=Latin}][\p{Script=Latin}\d._-]*(?:\s+\d+(?:[.,]\d+)*(?![\d%٪]))?|\d[\d._-]*\p{Script=Latin}+/gu;

/** One number of each kind when the text mixes them, or null. */
export function mixedDigits(text: string): [string, string] | null {
  const prose = text.replace(NOT_PROSE, ' ');
  const found = [/[\u0660-\u0669][\u0660-\u0669\u066B\u066C.,:/-]*/u, /[\u06F0-\u06F9][\u06F0-\u06F9\u066B\u066C.,:/-]*/u, /[0-9][0-9.,:/-]*/u]
    .map((kind) => prose.match(kind)?.[0].replace(/[.,:/-]+$/u, ''))
    .filter((number) => number !== undefined);
  return found.length > 1 ? [found[0]!, found[1]!] : null;
}

/** The start of a text, on one line. */
export function excerpt(text: string, length = 90): string {
  const line = text.replace(/\s+/gu, ' ').trim();
  if (line.length <= length) return line;
  const cut = line.slice(0, length);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), length / 2))}…`;
}
