'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { clean, ascii, list, inTitle } = require('../src/names.js');
const { Registries, DAY } = require('../src/registry.js');
const { plan, dueDate, daysLeft } = require('../src/plan.js');
const { wordsFor } = require('../src/words.js');

const en = wordsFor('en_GB');
const ar = wordsFor('ar');
const now = new Date(2026, 11, 26, 15, 0).getTime();
const at = (year, month, day, hour = 10) => new Date(year, month - 1, day, hour).getTime();
const utc = (year, month, day) => Date.UTC(year, month - 1, day, 4);

test('a domain out of whatever was pasted', () => {
  assert.equal(clean('https://Shop.Example.com/cart?a=1'), 'shop.example.com');
  assert.equal(clean('info@example.org'), 'example.org');
  assert.equal(clean('https://user:secret@example.org:8443/x'), 'example.org');
  assert.equal(clean('*.example.com.'), 'example.com');
  assert.equal(clean('مثال.شبكة'), 'مثال.شبكة');
  assert.equal(ascii('مثال.شبكة'), 'xn--mgbh0fb.xn--ngbc5azd');
  for (const bad of ['', 'word', '192.168.1.1', 'localhost', 'a..b', '-a.com', '<b>.com', 'example.1']) assert.equal(clean(bad), '', bad);
  assert.deepEqual(list('example.com, example.org\nhttps://example.com/\n\nnothing مثال.شبكة'), ['example.com', 'example.org', 'مثال.شبكة']);
  assert.equal(inTitle('example.com, the bakery'), 'example.com');
  assert.equal(inTitle('Shopping list'), '');
});

const answer = (more = {}) => ({ status: 'ok', name: 'example.com', expires: utc(2027, 5, 1), registrar: 'Example Registrar, Inc.', servers: ['a.example.net', 'b.example.net'], ...more });
const go = (more = {}) => plan({ note: { is_todo: 1, body: '' }, saved: null, answer: answer(), days: 30, now, words: en, ...more });

test('the first check fills the note and sets the day', () => {
  const { changes, saved } = go();
  assert.equal(changes.todo_due, at(2027, 4, 1));
  assert.equal(changes.body, '- **Expires:** 1 May 2027\n- **Registrar:** Example Registrar, Inc.\n- **Name servers:** a.example.net, b.example.net\n\n');
  assert.equal('todo_completed' in changes, false);
  assert.equal(go({ saved }).changes, null, 'the same answer changes nothing');
  assert.equal(go({ saved }).saved, null);
});

test('the words that are already in the note stay', () => {
  assert.match(go({ note: { is_todo: 0, body: 'Client: the bakery' } }).changes.body, /^- \*\*Expires:\*\* .*\n\nClient: the bakery$/s);
  assert.equal(go({ note: { is_todo: 0, body: 'x' } }).changes.is_todo, 1);
});

test('a renewal moves the day and opens the to-do again', () => {
  const first = go();
  const note = { is_todo: 1, body: `${first.changes.body}My notes` };
  const { changes } = go({ note, saved: first.saved, answer: answer({ expires: utc(2028, 5, 1) }) });
  assert.equal(changes.todo_due, at(2028, 4, 1));
  assert.equal(changes.todo_completed, 0);
  assert.equal(changes.body, note.body.replace('2027', '2028'));
});

test('lines that were rewritten or taken out', () => {
  const { saved } = go();
  const later = answer({ expires: utc(2028, 5, 1), registrar: 'Other $& Registrar' });
  const rewritten = go({ note: { is_todo: 1, body: '* __Expires:__ 1 May 2027\n* Registrar: old\nabc' }, saved, answer: later });
  assert.equal(rewritten.changes.body, '* __Expires:__ 1 May 2028\n* Registrar: Other $& Registrar\nabc');
  assert.equal('body' in go({ note: { is_todo: 1, body: 'only mine' }, saved, answer: later }).changes, false);
  // Joplin was in English at the first check and is in Arabic now
  const arabic = go({ note: { is_todo: 1, body: '- **Expires:** 1 May 2027' }, saved, answer: later, words: ar });
  assert.match(arabic.changes.body, /^- \*\*Expires:\*\* 1 مايو 2028$/m);
});

test('trouble comes to the top of the list tomorrow, once', () => {
  const { saved, changes: { body } } = go();
  const held = go({ note: { is_todo: 1, body }, saved, answer: answer({ status: 'on_hold' }) });
  assert.equal(held.changes.todo_due, at(2026, 12, 27));
  assert.equal(held.changes.todo_completed, 0);
  assert.match(held.changes.body, /^- \*\*State:\*\* Stopped by the registrar/);
  assert.equal(go({ note: { is_todo: 1, body: held.changes.body }, saved: held.saved, answer: answer({ status: 'on_hold' }) }).changes, null);
  const over = go({ note: { is_todo: 1, body: held.changes.body }, saved: held.saved });
  assert.equal(over.changes.body, body);
  assert.equal(over.changes.todo_due, at(2027, 4, 1));
  assert.equal(go({ saved, answer: answer({ status: 'not_found', expires: 0, registrar: '', servers: [] }) }).changes.todo_due, at(2026, 12, 27));
});

test('another number of days', () => {
  const { saved } = go();
  const { changes } = go({ saved, days: 60 });
  assert.deepEqual(changes, { todo_due: at(2027, 3, 2) });
});

test('no date, no day; no answer, no change', () => {
  const none = go({ answer: answer({ status: 'no_date', expires: 0, registrar: '', servers: [] }) });
  assert.equal('todo_due' in none.changes, false);
  assert.match(none.changes.body, /^- \*\*State:\*\* The registry of this ending does not publish the date\n\n$/);
  assert.deepEqual(go({ answer: answer({ status: 'unreachable' }) }), { changes: null, saved: null });
});

test('the day passes the end without a change in the note', () => {
  const soon = go({ answer: answer({ expires: now + 2 * DAY }) });
  assert.equal(soon.changes.todo_due, at(2026, 12, 27));
  assert.deepEqual(go({ saved: soon.saved, answer: answer({ status: 'expired', expires: now + 2 * DAY }), now: now + 3 * DAY }), { changes: null, saved: null });
});

test('days', () => {
  assert.equal(dueDate(now + 3 * 3600000, 30, now), now + 3 * 3600000);
  assert.equal(dueDate(now - DAY, 30, now), at(2026, 12, 27));
  assert.equal(daysLeft(Date.UTC(2027, 0, 1), Date.UTC(2026, 11, 31, 23)), 1);
});

test('a registrar cannot format the note', () => {
  assert.match(go({ answer: answer({ registrar: '[x](https://bad.example) <b>\n# y' }) }).changes.body, /\\\[x\\\]\(https:\/\/bad\.example\) \\<b\\> # y\n/);
});

const iana = { services: [[['com', 'uk'], ['http://old.example/', 'https://registry.example/rdap']], [['org'], ['https://silent.example/']]] };
const domain = (expires, more) => ({ objectClassName: 'domain', events: [{ eventAction: 'registration', eventDate: '2010-01-01T00:00:00Z' }, ...(expires ? [{ eventAction: 'expiration', eventDate: expires }] : [])], ...more });
const world = {
  'https://data.iana.org/rdap/dns.json': iana,
  'https://registry.example/rdap/domain/example.com': domain('2099-05-01T04:00:00Z', {
    status: ['client transfer prohibited'],
    nameservers: [{ ldhName: 'NS2.EXAMPLE.NET.' }, { ldhName: 'ns1.example.net' }],
    entities: [{ roles: ['abuse'] }, { roles: ['registrar'], vcardArray: ['vcard', [['version', {}, 'text', '4.0'], ['fn', {}, 'text', ' Example Registrar ']]] }],
  }),
  'https://registry.example/rdap/domain/co.uk': domain(''),
  'https://registry.example/rdap/domain/shop.co.uk': domain('2099-01-01T00:00:00Z', { status: ['Redemption Period'] }),
};
const get = async url => (url.includes('silent') ? { status: 429 } : world[url] ? { status: 200, data: world[url] } : { status: 404 });

test('the registry', async () => {
  const registries = new Registries(get);
  const found = await registries.read('www.example.com');
  assert.deepEqual(found, { status: 'ok', name: 'example.com', expires: Date.UTC(2099, 4, 1, 4), registrar: 'Example Registrar', servers: ['ns1.example.net', 'ns2.example.net'] });
  assert.equal((await registries.read('www.shop.co.uk')).name, 'shop.co.uk');
  assert.equal((await registries.read('www.shop.co.uk')).status, 'redemption');
  assert.equal((await registries.read('nobody.com')).status, 'not_found');
  assert.equal((await registries.read('example.org')).status, 'unreachable');
  assert.equal((await registries.read('example.com.eg')).status, 'no_date');
  assert.equal((await registries.read('example.nosuchending')).status, 'not_found');
  assert.equal((await new Registries(async () => ({ status: 0 })).read('example.com')).status, 'unreachable');
});

test('both languages have the same words', () => {
  assert.deepEqual(Object.keys(ar), Object.keys(en));
  assert.deepEqual(Object.keys(ar.states), Object.keys(en.states));
});
