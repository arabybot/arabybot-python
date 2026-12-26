import type { Level, RuleId } from './types.ts';

interface Rule {
  level: Level;
  title: string;
  why: string;
  fix: string;
  code: string;
}

/** In the order in which the panel shows them: what makes a text wrong or hard to read comes first. */
export const RULES: Record<RuleId, Rule> = {
  direction: {
    level: 'error',
    title: 'Arabic text laid out left to right',
    why: 'The text starts at the wrong side, a full stop or a number lands at the wrong end of the line, and words in Latin letters change places.',
    fix: 'Set the direction in the markup. Use dir="auto" for text that people type, because it may be in either language.',
    code: '<section lang="ar" dir="rtl">',
  },
  font: {
    level: 'error',
    title: 'The font has no Arabic letters',
    why: 'No named font in this list can draw the text, so each device picks one of its own. Size, weight and line height then differ from what was designed.',
    fix: 'Name a font with Arabic letters after the Latin one. The browser takes each letter from the first font that has it.',
    code: "font-family: Inter, 'IBM Plex Sans Arabic', sans-serif;",
  },
  'cut-text': {
    level: 'error',
    title: 'Letters are cut off',
    why: 'Arabic letters reach higher and lower than Latin ones, and vowel marks add to that. A box measured for Latin text hides the dots and tails.',
    fix: 'Give the line more height, let the box grow with its text, or let the text wrap.',
    code: 'line-height: 1.6;\nmin-height: 2.5rem; /* instead of height */',
  },
  'tight-lines': {
    level: 'error',
    title: 'Lines run into each other',
    why: 'Tails of one line reach into the dots of the next, so letters are misread.',
    fix: 'Give Arabic text more line height than Latin text: 1.6 to 1.8 for paragraphs, 1.3 or more for headings.',
    code: ':lang(ar) { line-height: 1.7; }',
  },
  'letter-spacing': {
    level: 'error',
    title: 'Letter spacing on joined letters',
    why: 'Arabic letters are joined. Safari, and older versions of Chrome and Firefox, pull them apart or stretch the word; current Chrome and Firefox ignore the setting, so nobody sees what was designed.',
    fix: 'Keep letter spacing for Latin text, and give Arabic weight, size or colour instead.',
    code: ':lang(ar) { letter-spacing: 0; }',
  },
  language: {
    level: 'warning',
    title: 'Not marked as Arabic',
    why: 'Screen readers choose the voice by lang, and browsers choose fonts, quotation marks and hyphenation by it. Without it, Arabic is read out with the rules of another language.',
    fix: 'Set lang on the page, or on the element that holds the Arabic text.',
    code: '<section lang="ar" dir="rtl">',
  },
  punctuation: {
    level: 'warning',
    title: 'Latin punctuation in Arabic text',
    why: 'Arabic has its own comma, semicolon and question mark. The Latin ones curve the wrong way beside Arabic letters.',
    fix: 'Correct the marks where the text is kept, in the translation file or the content.',
    code: ',  →  ،\n;  →  ؛\n?  →  ؟',
  },
  digits: {
    level: 'warning',
    title: 'Two kinds of digits in one text',
    why: 'The text has both ٠١٢٣ and 0123, often because one number was typed and the other came from code.',
    fix: 'Choose one kind and format every number with it.',
    code: "new Intl.NumberFormat('ar-EG').format(1250)          // ١٬٢٥٠\nnew Intl.NumberFormat('ar-EG-u-nu-latn').format(1250) // 1,250",
  },
  italic: {
    level: 'warning',
    title: 'Slanted Arabic',
    why: 'Arabic type has no italic. The browser leans the upright letters over, against the direction of reading.',
    fix: 'Mark the words with weight or colour.',
    code: ':lang(ar) em { font-style: normal; font-weight: 600; }',
  },
  case: {
    level: 'warning',
    title: 'Upper case that Arabic does not have',
    why: 'Arabic has no capital letters, so a heading or button that stands out by its capitals in English looks like plain text here.',
    fix: 'Let another property carry the emphasis in both languages.',
    code: ':lang(ar) { font-weight: 700; }',
  },
  justify: {
    level: 'warning',
    title: 'Justified Arabic',
    why: 'Arabic is justified by stretching letters. Browsers only widen the spaces, which leaves holes in the lines, most of all in narrow columns.',
    fix: 'Align the text to its start.',
    code: ':lang(ar) { text-align: start; }',
  },
};
