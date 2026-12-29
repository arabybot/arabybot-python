import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countries } from '../src/countries.js';
import { LINK, read, write } from '../src/link.js';
import { wordsFor } from '../src/words.js';

const link = (number, message = '', country) => write({ number, message }, country);

test('a number becomes a link', () => {
  for (const [number, country, digits] of [
    ['0100 123 4567', 'EG', '201001234567'],
    ['+20 100 123 4567', undefined, '201001234567'],
    ['00971 50 123 4567', 'EG', '971501234567'],
    ['٠١٠٠١٢٣٤٥٦٧', 'EG', '201001234567'],
    ['06 12 34 56 78', 'FR', '33612345678'],
    ['050 123 4567', 'SA', '966501234567'],
    ['https://wa.me/201001234567', undefined, '201001234567'],
  ]) {
    const made = link(number, '', country);
    assert.equal(made.value, `https://wa.me/${digits}`, number);
    assert.equal(made.problem, null);
    assert.match(made.value, LINK);
  }
});

test('the message goes in the link and comes back', () => {
  for (const message of ['Hello, is the "blue" one in stock?', 'مرحبًا، أريد الطلب رقم 12 & 13\nشكرًا', "It's (really) *50%* off? a=b#c", 'صباح الخير 🌹']) {
    const { value } = link('0100 123 4567', message, 'EG');
    assert.match(value, LINK);
    assert.doesNotMatch(value, /['"()*<>\s]/);
    assert.deepEqual(read(value), { number: '+201001234567', message });
    assert.equal(new URL(value).searchParams.get('text'), message);
  }
  assert.equal(link('0100 123 4567', '  \n ', 'EG').value, 'https://wa.me/201001234567');
});

test('half an emoji does not stop the editor', () => {
  assert.equal(read(link('+201001234567', 'a\ud83cb').value).message, 'ab');
});

test('an unfinished number is kept, and cannot be saved', () => {
  for (const [number, message, country, problem] of [
    ['0100 12', '', 'EG', 'country'],
    ['0100 123 4567', 'Hi', undefined, 'plus'],
    ['0100 123 4567', 'Hi', 'none', 'plus'],
    ['+20 100 1', 'Hi ?text= there', 'EG', 'abroad'],
    ['', 'Hi', 'EG', 'empty'],
    ['call me', '', 'EG', 'country'],
  ]) {
    const made = link(number, message, country);
    assert.equal(made.problem, problem, number);
    assert.doesNotMatch(made.value, LINK);
    assert.deepEqual(read(made.value), { number, message });
  }
});

test('an empty field is empty', () => {
  assert.deepEqual(link('', ''), { value: '', problem: null });
  assert.deepEqual(read(null), { number: '', message: '' });
});

test('nothing but a chat link is accepted', () => {
  for (const value of ['javascript:alert(1)', 'https://wa.me/12', 'https://wa.me.example.com/201001234567', 'https://wa.me/201001234567?text=a b', 'https://wa.me/201001234567"><script>', 'x https://wa.me/201001234567']) {
    assert.doesNotMatch(value, LINK);
  }
});

test('every language has every word', () => {
  const words = locale => wordsFor({ ui: { locale } });
  const english = words('en');
  for (const locale of ['fr', 'it', 'es-ES', 'de']) {
    assert.notEqual(words(locale), english);
    assert.deepEqual(Object.keys(words(locale)), Object.keys(english), locale);
    assert.ok(words(locale).country.includes('{country}'));
    assert.ok(words(locale).unfinished('Chat').includes('Chat'));
  }
  assert.equal(words('nl'), english);
  assert.equal(wordsFor({}), english);
});

test('the example number of each language is a number', () => {
  for (const [locale, country] of [['en', 'EG'], ['fr', 'FR'], ['it', 'IT'], ['es', 'ES'], ['de', 'DE']]) {
    const { plus, about } = wordsFor({ ui: { locale } });
    assert.equal(link(/\+[\d ]+\d/.exec(plus)[0]).region, country, plus);
    assert.equal(link(/\d[\d ]{8,}\d/.exec(about)[0], '', country).region, country, about);
  }
});

test('the countries', () => {
  const list = countries('de');
  assert.ok(list.length > 200);
  assert.deepEqual(list.find(({ id }) => id === 'EG'), { id: 'EG', code: '20', name: 'Ägypten' });
  assert.ok(list.findIndex(({ id }) => id === 'EG') < 5);
});
