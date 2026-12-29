'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const path = require('node:path');
const pkg = require('../package.json');
const ArabyBot = require('../src/index.js');

const dir = path.join(__dirname, '..', 'skills', 'arabybot-sdk');
const skill = readFileSync(path.join(dir, 'SKILL.md'), 'utf8');

test('the version in the code is the version of the package', () => {
  assert.equal(ArabyBot.VERSION, pkg.version);
});

test('the skill has a valid name and description, and its links lead to files of the package', () => {
  const head = skill.match(/^---\n([\s\S]*?)\n---\n/)[1];
  const name = head.match(/^name: (.+)$/m)[1];
  const description = head.match(/^description: (.+)$/m)[1];
  assert.equal(name, path.basename(dir));
  assert.match(name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.ok(description.length > 100 && description.length <= 1024);
  assert.ok(!/: /.test(description), 'a colon would break the YAML');
  for (const [, link] of skill.matchAll(/\]\((\.\.[^)]+)\)/g)) assert.ok(existsSync(path.join(dir, link)), link);
});

test('every call the skill names exists', () => {
  const ab = new ArabyBot({ sendKey: 'a', storeKey: 'b', otpPublicKey: 'c', otpSecret: 'd', fetch: async () => {} });
  const calls = [...skill.matchAll(/arabybot\.(whatsapp|otp|store)\.([a-zA-Z]+)\(/g)];
  assert.ok(calls.length >= 8);
  for (const [, part, call] of calls) assert.equal(typeof ab[part][call], 'function', `${part}.${call}`);
  assert.equal(typeof ArabyBot.verifyStoreWebhook, 'function');
});

test('the way to test without sending works', async () => {
  const code = skill.slice(skill.indexOf('## Test without sending')).match(/```js\n([\s\S]*?)```/)[1];
  const arabybot = new Function('ArabyBot', `${code}; return arabybot;`)(ArabyBot);
  const sent = await arabybot.whatsapp.sendTemplate({ to: '966501234567', template: 'order_shipped', language: 'ar', variables: ['Sara', '1042'], reference: 'order-1042-shipped' });
  assert.equal(sent.status, 'accepted');
});
