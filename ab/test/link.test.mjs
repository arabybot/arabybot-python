import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { build } from 'esbuild';

const { outputFiles } = await build({ entryPoints: ['admin/src/link.js'], bundle: true, format: 'esm', write: false });
const { read, write } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
const pattern = new RegExp(/PATTERN = '(.*)'/.exec(readFileSync('server/src/index.js', 'utf8'))[1].replaceAll('\\\\', '\\'));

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
    assert.match(made.value, pattern);
  }
});

test('the message goes in the link and comes back', () => {
  for (const message of ['Hello, is the "blue" one in stock?', 'مرحبًا، أريد الطلب رقم 12 & 13\nشكرًا', "It's (really) *50%* off? a=b#c", 'صباح الخير 🌹']) {
    const { value } = link('0100 123 4567', message, 'EG');
    assert.match(value, pattern);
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
    assert.doesNotMatch(made.value, pattern);
    assert.deepEqual(read(made.value), { number, message });
  }
});

test('an empty field is empty', () => {
  assert.deepEqual(link('', ''), { value: '', problem: null });
  assert.deepEqual(read(null), { number: '', message: '' });
});

test('nothing but a chat link is accepted', () => {
  for (const value of ['javascript:alert(1)', 'https://wa.me/12', 'https://wa.me.example.com/201001234567', 'https://wa.me/201001234567?text=a b', 'https://wa.me/201001234567"><script>', 'x https://wa.me/201001234567']) {
    assert.doesNotMatch(value, pattern);
  }
});

test('every language has every word', () => {
  const words = file => JSON.parse(readFileSync(`admin/src/translations/${file}`, 'utf8'));
  const english = words('en.json');
  for (const file of readdirSync('admin/src/translations')) {
    assert.deepEqual(Object.keys(words(file)), Object.keys(english), file);
    for (const [id, text] of Object.entries(words(file))) assert.equal(text.includes('{country}'), english[id].includes('{country}'), `${file} ${id}`);
  }
});
