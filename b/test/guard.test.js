import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unfinished } from '../src/guard.js';

const field = (model, api_key, localized = false) => ({
  attributes: { api_key, label: api_key.toUpperCase(), localized },
  relationships: { item_type: { data: { id: model } } },
});
const item = (model, attributes, rest = {}) => ({ type: 'item', attributes, relationships: { item_type: { data: { id: model } } }, ...rest });
const good = 'https://wa.me/201001234567?text=Hello';
const never = async () => assert.fail('nothing to load');

test('a finished link and an empty field pass', async () => {
  const fields = [field('1', 'chat'), field('1', 'sales')];
  assert.deepEqual(await unfinished(item('1', { chat: good, sales: null, title: '0100' }), fields, never), []);
  assert.deepEqual(await unfinished(item('1', { chat: '0100' }), [], never), []);
  for (const chat of ['https://wa.me/201001234567?text=Hi (you)', 'https://api.whatsapp.com/send?phone=201001234567', '+20 100 123 4567']) {
    assert.deepEqual(await unfinished(item('1', { chat }), fields, never), [], 'written before the plugin was there');
  }
});

test('an unfinished number is found, in each language', async () => {
  const found = await unfinished(item('1', { chat: { en: good, fr: '06 12', it: null } }), [field('1', 'chat', true)], never);
  assert.deepEqual(found, [{ label: 'CHAT', path: 'chat', locale: 'fr', top: true }]);
});

test('the same name in another model is not ours', async () => {
  assert.deepEqual(await unfinished(item('2', { chat: 'call me' }), [field('1', 'chat')], never), []);
});

test('a saved record that does not name its model', async () => {
  const record = { type: 'item', id: '9', attributes: { chat: '0100' } };
  const load = async id => (assert.equal(id, '9'), item('1', {}));
  assert.equal((await unfinished(record, [field('1', 'chat')], load)).length, 1);
});

test('blocks, inside lists and inside structured text', async () => {
  const block = item('5', { chat: '0100' });
  const record = item('1', {
    list: ['ALREADY_SAVED_BLOCK', item('5', { chat: good }), block],
    text: { schema: 'dast', document: { type: 'root', children: [{ type: 'block', item: item('6', { inner: [block] }) }] } },
  });
  const found = await unfinished(record, [field('5', 'chat')], never);
  assert.deepEqual(found.map(({ path, top }) => [path, top]), [['chat', false], ['chat', false]]);
});
