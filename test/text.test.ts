import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseFamilies } from '../src/fonts.ts';
import { arabicLetters, excerpt, fixPunctuation, hasArabic, hasJoinedLetters, isMainlyArabic, mixedDigits } from '../src/text.ts';

test('Arabic letters are told from digits, marks and tatweel', () => {
  assert.equal(hasArabic('سعر'), true);
  assert.equal(hasArabic('گفتگو'), true);
  for (const text of ['Price 20', '٢٠', 'ـــ', '،؟', '']) assert.equal(hasArabic(text), false, text);
});

test('the language of a mixed text', () => {
  assert.equal(isMainlyArabic('أرسل الرسالة عبر WhatsApp'), true);
  assert.equal(isMainlyArabic('Dear محمد, welcome'), false);
  assert.equal(isMainlyArabic('Welcome'), false);
});

test('joined letters', () => {
  for (const text of ['سعر', 'بـ', 'لا', 'بِتّ', 'شيء', 'ناء']) assert.equal(hasJoinedLetters(text), true, text);
  for (const text of ['دار', 'رز', 'وردة'.slice(0, 3), 'ا ب', 'و', 'دَارٌ', 'Sale', 'ءا']) assert.equal(hasJoinedLetters(text), false, text);
});

test('punctuation is corrected beside Arabic only', () => {
  const cases: [string, string | null][] = [
    ['مرحبا, أهلا', 'مرحبا، أهلا'],
    ['هل وصل طلب 1520?', 'هل وصل طلب 1520؟'],
    ['هل تعرف WhatsApp?', 'هل تعرف WhatsApp؟'],
    ['حقًّا?!', 'حقًّا؟!'],
    ['جاهز; استلمه', 'جاهز؛ استلمه'],
    ['السعر 1,250 جنيه', null],
    ['الرابط example.com/?q=a,b', null],
    ['مرحبا، كيف حالك؟', null],
  ];
  for (const [text, fixed] of cases) assert.equal(fixPunctuation(text), fixed, text);
});

test('two kinds of digits', () => {
  assert.deepEqual(mixedDigits('السعر ٣٥٠ بدلًا من 500'), ['٣٥٠', '500']);
  assert.deepEqual(mixedDigits('من ۵۰ إلى ٥٠'), ['٥٠', '۵۰']);
  assert.deepEqual(mixedDigits('خصم 20% على iPhone 15 بسعر ٤٥٬٠٠٠'), ['٤٥٬٠٠٠', '20']);
  for (const text of ['iPhone 15 بسعر ٤٥٬٠٠٠', 'ورق A4 عدد ٥٠٠', 'السعر 1,250', 'يوم ٣/٤/٢٠٢٦', 'راسل a1@b.com قبل ٥']) assert.equal(mixedDigits(text), null, text);
});

test('font lists', () => {
  assert.deepEqual(parseFamilies('Inter, "IBM Plex Sans Arabic", sans-serif'), ['Inter', 'IBM Plex Sans Arabic', 'sans-serif']);
  assert.deepEqual(parseFamilies('"Odd, name", serif'), ['Odd, name', 'serif']);
});

test('letters and excerpts', () => {
  assert.deepEqual(arabicLetters('ببا ٣ b'), ['ب', 'ا']);
  assert.equal(excerpt('  سطر\n  واحد '), 'سطر واحد');
  assert.ok(excerpt('كلمة '.repeat(60)).length <= 91);
});
