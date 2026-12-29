import assert from 'node:assert/strict';
import { test } from 'node:test';
import { garble } from 'fix-arabic-text';
import { damagedFields } from '../src/find.js';
import { repair } from '../src/repair.js';

const HELLO = 'السلام عليكم، نفتح من 9 صباحًا.';
const latin = text => garble(text, 'win1252');

test('damaged text comes back', () => {
  for (const damaged of [latin(HELLO), garble(HELLO, 'win1256'), garble(HELLO, 'win1252', 'win1256'), latin(latin(HELLO))]) {
    assert.equal(repair(damaged).text, HELLO);
  }
  assert.equal(repair('ﻡﻼﺴﻟﺍ').text, 'السلام');
});

test('what is around it stays: tags, links, entities and escapes', () => {
  const html = text => `<p>${text}&nbsp;&amp; <a href="https://example.com/%D8%B3%D9%84?a=1&b=D8">${text}</a> &#1587; \\u0633</p>`;
  assert.equal(repair(html(latin(HELLO))).text, html(HELLO));
});

test('good text is left alone', () => {
  for (const good of [HELLO, 'Déjà vu à Noël, 100 % coton', 'https://example.com/%D8%B3%D9%84%D8%A7%D9%85', '&#1587;&#1604;&#1575;&#1605;', '{"a":"\\u0633\\u0644"}', 'Größe: 42 €', '', 'سلام \uF8FE', '«Olá», São Paulo']) {
    assert.equal(repair(good).text, good);
  }
});

test('letters that were never saved are counted', () => {
  assert.deepEqual(repair(`${latin('السلام')} ???`), { text: 'السلام ???', lost: 1 });
});

const field = (api_key, field_type, position, localized = false) => ({ attributes: { api_key, label: api_key.toUpperCase(), field_type, position, localized } });

test('fields, languages and blocks', () => {
  const values = {
    title: { ar: latin('قهوة'), en: 'Coffee' },
    body: [{ type: 'paragraph', children: [{ text: 'أهلا ' }, { text: latin('وسهلا'), strong: true }] }, { type: 'block', id: 'x', children: [{ text: '' }], text: latin('شاي'), itemTypeId: '7' }],
    seo: { title: latin('بن'), description: null, image: null },
    data: `{"a":"${latin('بن')}"}`,
    price: 5,
  };
  const before = structuredClone(values);
  const found = damagedFields(values, [field('data', 'json', 5), field('seo', 'seo', 4), field('price', 'integer', 3), field('body', 'structured_text', 2), field('title', 'string', 1, true)]);
  assert.deepEqual(found.map(({ path, locale, changes }) => [path, locale, changes.length]), [['title.ar', 'ar', 1], ['body', undefined, 2], ['seo', undefined, 1]]);
  assert.equal(found[0].repaired, 'قهوة');
  assert.deepEqual(found[1].repaired[0], { type: 'paragraph', children: [{ text: 'أهلا ' }, { text: 'وسهلا', strong: true }] });
  assert.equal(found[1].repaired[1].text, 'شاي');
  assert.deepEqual(found[2].repaired, { title: 'بن', description: null, image: null });
  assert.deepEqual(values, before);
});

test('a record that has not loaded a field yet', () => {
  assert.deepEqual(damagedFields({}, [field('title', 'string', 1, true), field('body', 'text', 2)]), []);
});
