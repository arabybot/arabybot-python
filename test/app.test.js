import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import app from '../src/app.js';
import './sandbox.js';

const { default: api } = await import('../src/api.js');
const speak = lang => { globalThis.document = { documentElement: { lang } }; };
const shown = options => app.options(options).filter(field => !field.meta.hidden).map(field => field.field);

test('both halves have one id, and Directus shows up to 80 characters of the description', () => {
  assert.equal(app.id, api.id);
  for (const lang of ['en-US', 'ar-SA']) {
    speak(lang);
    assert.ok(app.name && app.description.length <= 80);
  }
});

test('the options are in the language of the Data Studio', () => {
  const texts = lang => { speak(lang); return app.options({}).flatMap(field => [field.name, field.meta.note]); };
  const en = texts('en-US'), ar = texts('ar-SA');
  assert.ok(en.every(text => text && !/[\u0600-\u06ff]/.test(text)) && ar.every(text => /[\u0600-\u06ff]/.test(text)));
  assert.deepEqual(texts('fr-FR'), en);
});

test('shows the options of what is sent', () => {
  assert.deepEqual(shown({}), ['key', 'to', 'kind', 'template', 'template_language', 'variables', 'header', 'buttons', 'reference', 'from']);
  assert.deepEqual(shown({ kind: 'text' }), ['key', 'to', 'kind', 'text', 'reference', 'from']);
  assert.equal(app.options({}).find(field => field.field === 'key').meta.options.masked, true);
});

test('the tile in the flow', () => {
  speak('en-US');
  assert.deepEqual(app.overview({ to: '+201001234567', template: 'order_shipped' }).map(line => line.text), ['+201001234567', 'order_shipped']);
  assert.deepEqual(app.overview({ kind: 'text', text: 'a\n b' }), [{ label: 'WhatsApp number', text: '' }, { label: 'Text', text: 'a b' }]);
});

test('the sandbox asks for no more than the operation uses', () => {
  const { requestedScopes } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))['directus:extension'].sandbox;
  assert.deepEqual(requestedScopes, { request: { methods: ['GET', 'POST'], urls: ['https://app.arabybot.com/api/v1/*'] }, sleep: {} });
});
