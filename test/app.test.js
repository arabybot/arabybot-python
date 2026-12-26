import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import app from '../src/app.js';
import './sandbox.js';

const { default: api } = await import('../src/api.js');
const speak = lang => { globalThis.document = { documentElement: { lang } }; };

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
  assert.equal(en.length, ar.length);
  assert.ok(ar.every(text => /[\u0600-\u06ff]/.test(text)) && en.every(text => !/[\u0600-\u06ff]/.test(text)));
  assert.deepEqual(texts('fr-FR'), en);
  assert.equal(app.options({}).find(field => field.field === 'language').schema.default_value, 'en');
});

test('the tile in the flow', () => {
  speak('en-US');
  assert.deepEqual(app.overview({ domains: 'a.com\n b.com\n', days: 14 }).map(line => line.text), ['a.com, b.com', '14']);
  assert.deepEqual(app.overview({}).map(line => line.text), ['""', '30']);
});

test('the sandbox asks for no more than the operation uses', () => {
  const { requestedScopes } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))['directus:extension'].sandbox;
  assert.deepEqual(requestedScopes, { request: { methods: ['GET'], urls: ['https://*'] }, sleep: {} });
});
