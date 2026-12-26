import { readFileSync } from 'node:fs';
import { beforeEach, afterEach, expect, test, vi } from 'vitest';

const page = readFileSync('app/panel.html', 'utf8').match(/<main[\s\S]*<\/main>/)[0];
const $ = (id) => document.getElementById(id);
const settle = async () => { for (let i = 0; i < 40; i++) { await Promise.resolve(); } };

const TEMPLATES = [
  { name: 'order_shipped', language: 'en', category: 'UTILITY', status: 'APPROVED', body: 'Hi {{1}}, your order {{2}} left.', example: {} },
  { name: 'invoice_file', language: 'en', category: 'UTILITY', status: 'APPROVED', body: 'For {{name}}.', example: { header: { link: 'https://example.com/a.pdf' }, buttons: ['END'] } },
  { name: 'sign_in_code', language: 'en', category: 'AUTHENTICATION', status: 'APPROVED', body: '{{1}}', example: {} },
  { name: 'waiting', language: 'en', category: 'UTILITY', status: 'PENDING', body: 'Not yet', example: {} }
];
let calls, answers, desk, activate;

// Freshworks' client: the ticket on screen, and the request templates with what ArabyBot answers
async function open({ locale = 'en', broken = false, templates = TEMPLATES } = {}) {
  vi.resetModules();
  document.body.innerHTML = page;
  calls = [];
  desk = { ticket: { id: 104 }, requester: { name: 'Mona Adel', mobile: '+20 100 123-4567', phone: '' }, loggedInUser: { contact: { language: locale } } };
  answers = { listTemplates: { success: true, templates }, sendTemplate: { success: true, id: 71, status: 'accepted' }, sendText: { success: true, id: 72, status: 'queued' }, readMessage: { success: true, status: 'read' } };
  window.app = { initialized: () => broken ? Promise.reject(new Error('no client')) : Promise.resolve({
    events: { on: (name, then) => { activate = then; } },
    data: { get: (name) => desk[name] ? Promise.resolve({ [name]: desk[name] }) : Promise.reject(new Error('not here')) },
    request: { invokeTemplate: (name, given) => {
      calls.push({ name, id: given.context.id, body: given.body && JSON.parse(given.body) });
      const a = answers[name];
      if (a === 'down') { return Promise.reject({ status: 502, response: 'Bad gateway' }); }
      const answer = { status: a.success ? 200 : 422, response: JSON.stringify(a) };
      return a.success ? Promise.resolve(answer) : Promise.reject(answer);
    } }
  }) };
  await import('../app/strings.js');
  await import('../app/desk.js');
  await import('../app/panel.js');
  await settle();
}
const type = (field, value) => { field.value = value; field.dispatchEvent(new Event('input', { bubbles: true })); };
const press = async () => { $('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); await settle(); };
const choose = (value) => { const i = document.querySelector('input[value=' + value + ']'); i.checked = true; i.dispatchEvent(new Event('change')); };
const values = () => [...document.querySelectorAll('#values input')];

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test('offers approved templates only and fills in the requester', async () => {
  await open();
  expect([...$('template').options].map((o) => o.textContent)).toEqual(['order_shipped (en)', 'invoice_file (en)']);
  expect($('phone').value).toBe('+20 100 123-4567');
  expect(values()[0].value).toBe('Mona Adel');
  expect($('bubble').textContent).toBe('Hi Mona Adel, your order {{2}} left.');
});

test('sends a template once every value is there, then follows it', async () => {
  await open();
  await press();
  expect($('note').className).toBe('note bad');
  expect(calls).toHaveLength(1);
  type(values()[1], 'A-1042');
  expect($('note').hidden).toBe(true);
  await press();
  expect(calls[1]).toMatchObject({ name: 'sendTemplate', body: { to: '+201001234567', template: 'order_shipped', language: 'en', variables: ['Mona Adel', 'A-1042'] } });
  expect(calls[1].body.reference).toMatch(/^desk-104-/);
  expect($('note').className).toBe('note good');
  await vi.advanceTimersByTimeAsync(4100);
  expect(calls[2]).toMatchObject({ name: 'readMessage', id: '71' });
  expect(document.querySelector('.state').className).toBe('state read');
});

test('sends named values, a file and the end of a button', async () => {
  await open();
  $('template').value = '1';
  $('template').dispatchEvent(new Event('change'));
  await press();
  expect(document.querySelectorAll('[aria-invalid=true]')).toHaveLength(2);
  type(document.querySelector('[data-part=header]'), 'https://example.com/b.pdf');
  type(document.querySelector('[data-part=button]'), 'b');
  await press();
  expect(calls[1].body).toMatchObject({ variables: { name: 'Mona Adel' }, header: 'https://example.com/b.pdf', buttons: ['b'] });
});

test('sends free text, and the same click twice is the same message', async () => {
  await open();
  choose('text');
  await press();
  expect($('note').className).toBe('note bad');
  type($('text'), 'Your refund is on its way.');
  answers.sendText = 'down';
  await press();
  answers.sendText = { success: true, id: 72, status: 'queued' };
  answers.readMessage = { success: true, status: 'failed', error: { message: 'This number is not on WhatsApp.' } };
  await press();
  expect(calls[2].body.reference).toBe(calls[1].body.reference);
  await vi.advanceTimersByTimeAsync(4100);
  expect($('note').textContent).toBe('This number is not on WhatsApp.');
});

test('stops at a number that is too short', async () => {
  await open();
  type($('phone'), '123');
  await press();
  expect($('phone').getAttribute('aria-invalid')).toBe('true');
  expect(calls).toHaveLength(1);
});

test('shows the reason ArabyBot gives, in the language of the agent', async () => {
  await open({ locale: 'ar' });
  expect(document.documentElement.dir).toBe('rtl');
  choose('text');
  type($('text'), 'أهلًا');
  answers.sendText = { success: false, error_code: 'META_REFUSED', message: 'رفض واتساب الرسالة.', message_en: 'WhatsApp refused it.' };
  await press();
  expect($('note').textContent).toBe('رفض واتساب الرسالة.');
});

test('asks again later when a status cannot be read', async () => {
  await open();
  choose('text');
  type($('text'), 'Hello');
  answers.readMessage = 'down';
  await press();
  await vi.advanceTimersByTimeAsync(140000);
  expect(calls.filter((c) => c.name === 'readMessage')).toHaveLength(4);
});

test('forgets the last customer at the next ticket', async () => {
  await open();
  type(values()[1], 'A-1042');
  await press();
  activate();
  await settle();
  expect($('sent').hidden).toBe(false);
  desk.ticket = { id: 105 };
  desk.requester = { name: 'Sami', phone: '+966 50 000 0000' };
  activate();
  await settle();
  expect($('phone').value).toBe('+966 50 000 0000');
  expect(values().map((i) => i.value)).toEqual(['Sami', '']);
  expect($('sent').hidden).toBe(true);
});

test('says how to add a key that is missing', async () => {
  await open();
  answers.listTemplates = { success: false, error_code: 'INVALID_KEY', message_en: 'The key is wrong.' };
  vi.resetModules();
  document.body.innerHTML = page;
  await import('../app/desk.js');
  await import('../app/panel.js');
  await settle();
  expect($('setup').hidden).toBe(false);
  expect($('form').hidden).toBe(true);
});

test('leaves free text when there is no template', async () => {
  await open({ templates: [] });
  expect(document.querySelector('input[value=template]').disabled).toBe(true);
  expect($('part-text').hidden).toBe(false);
});

test('says so when Freshdesk does not open the app', async () => {
  await open({ broken: true });
  expect($('note').className).toBe('note bad');
  expect($('app').hasAttribute('aria-busy')).toBe(false);
});
