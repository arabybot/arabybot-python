'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { normalize, normalizeWithPlaces } = require('../src/arabic.js');
const { parse } = require('../src/query.js');
const { Notes, TEXT, KEYBOARD, FRANCO } = require('../src/notes.js');
const { excerpt, highlight } = require('../src/excerpt.js');
const { plain } = require('../src/plain.js');

const notes = new Notes();
[
  ['bank', 'البنك الأهلي', 'رقم الحساب ٠١٢٣٤٥، والفرع في المهندسين'],
  ['power', 'فاتورة الكهرباء', 'تُدفع قبل يوم ١٠ من كل شهر'],
  ['school', 'مدرسة ليلى', 'اجتماع أولياء الأمور يوم الأحد'],
  ['boss', 'اجتماع', 'المسئول عن المخزن'],
  ['english', 'Shopping list', 'milk, coffee, café filters'],
  ['empty', '', ''],
].forEach(([id, title, body], i) => notes.put({ id, title, body, updated_time: 1000 + i }));
const ids = typed => notes.search(parse(typed)).map(one => one.id);
const ways = typed => notes.search(parse(typed)).map(one => one.way);

test('one spelling for the letters that people mix', () => {
  assert.equal(normalize('أحْمَد  عَلـــى'), 'احمد علي');
  assert.equal(normalize('  \u0665\u06f6 مكتبةٌ\n'), '56 مكتبه');
  assert.equal(normalize('\ufefb\ufe91\ufe8e\ufeb1'), 'لاباس'); // joined shapes
  assert.equal(normalize('Café'), 'cafe');
  assert.equal(normalize('Cafe\u0301'), 'cafe');
});

test('the places lead back to the letters that were written', () => {
  const text = ' مَكْتَبـةُ  الجامعة';
  const { text: folded, places } = normalizeWithPlaces(text);
  assert.equal(folded, normalize(text));
  assert.equal(places.length, folded.length);
  assert.equal(text[places[folded.indexOf('ه')]], 'ة');
});

test('a note is found in any spelling', () => {
  for (const typed of ['الاهلى', 'الأهلي', 'أهلي', 'بنك الاهلى']) assert.deepEqual(ids(typed), ['bank'], typed);
  assert.deepEqual(ids('012345'), ['bank']);
  assert.deepEqual(ids('الكهربا'), ['power']);
  assert.deepEqual(ids('اوليا الامور'), ['school']);
  assert.deepEqual(ids('مسؤول'), ['boss']);
  assert.deepEqual(ids('CAFE'), ['english']);
  assert.deepEqual(ids('لاشيء'), []);
});

test('quotes keep words together', () => {
  assert.deepEqual(ids('"البنك الاهلي"'), ['bank']);
  assert.deepEqual(ids('"الاهلي البنك"'), []);
  assert.deepEqual(ids('الاهلي البنك'), ['bank']);
  assert.deepEqual(ids('«اولياء الامور»'), ['school']);
});

test('the other keyboard language', () => {
  assert.deepEqual(ids('hgfk;'), ['bank']);
  assert.deepEqual(ways('hgfk;'), [KEYBOARD]);
  assert.deepEqual(ids('ؤخببثث'), ['english']); // coffee
});

test('Franco', () => {
  assert.deepEqual(ids('kahraba'), ['power']);
  assert.deepEqual(ways('kahraba'), [FRANCO]);
  assert.deepEqual(ids('madrasa'), ['school']);
  assert.deepEqual(ids('7esab'), ['bank']);
  assert.deepEqual(ids('fatora kahraba'), ['power']);
  assert.deepEqual(ids('milk'), ['english']);
  assert.deepEqual(ways('milk'), [TEXT]);
});

test('the title comes before the text, and then the newest note', () => {
  assert.deepEqual(ids('اجتماع'), ['boss', 'school']);
});

test('a changed or removed note', () => {
  const some = new Notes();
  some.put({ id: 'a', title: 'قديم', body: '', updated_time: 1 });
  some.put({ id: 'a', title: 'جديد', body: '', updated_time: 2 });
  assert.equal(some.search(parse('قديم')).length, 0);
  assert.equal(some.search(parse('gedid')).length, 1);
  some.remove('a');
  assert.equal(some.size, 0);
  assert.equal(some.words.size, 0);
});

test('nothing typed finds nothing', () => {
  for (const typed of ['', '   ', '""', 'ـــ', '"']) assert.deepEqual(ids(typed), [], typed);
});

test('the line under a title', () => {
  const show = list => list.map(piece => (piece.hit ? `[${piece.text}]` : piece.text)).join('');
  assert.equal(show(highlight('مكتبةُ الجامعة', ['مكتبه'])), '[مكتبةُ] الجامعة');
  const long = 'كلمة '.repeat(100) + 'الفاتورةُ هنا ' + 'كلمة '.repeat(100);
  const line = show(excerpt(long, ['فاتوره']));
  assert.match(line, /^… .*ال\[فاتورةُ\] هنا .* …$/);
  assert.ok(line.length < 200);
  assert.equal(show(excerpt('', ['x'])), '');
  assert.equal(show(excerpt('شيء قصير', ['غيره'])), 'شيء قصير');
});

test('what nobody searches for stays out', () => {
  assert.equal(plain('![صورة](:/0123456789abcdef0123456789abcdef) نص', 1), '![صورة] نص');
  assert.equal(plain('<style>p{}</style><p>نص&nbsp;&#1571;&#x628;</p>', 2).trim(), 'نص أب');
  assert.equal(plain('a <b> &unknown; &#0;', 1), 'a <b> &unknown; &#0;');
  assert.ok(plain('![x](data:image/png;base64,' + 'A'.repeat(5000) + ')', 1).length < 20);
});
