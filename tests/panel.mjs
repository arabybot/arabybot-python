/*
 * Opens every built package in a real browser with a stand-in for each help desk's SDK and for ArabyBot's API, and
 * uses the panel the way an agent does. Run `python3 build.py` first.
 *
 *   npm install playwright && npx playwright install chromium && node tests/panel.mjs
 *
 * CHROME sets another browser, SHOTS a folder for pictures. FDK=http://localhost:10001/iframe/agent opens the Freshdesk
 * app as `fdk run` serves it, and only that one: this is how Freshworks' own tool counts what the tests reach.
 */
import { createServer } from 'node:http';
import { cpSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const here = dirname(dirname(fileURLToPath(import.meta.url)));
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright').then((m) => m.chromium ? m : m.default);
const work = join(process.env.WORK || tmpdir(), 'helpdesk-whatsapp-test');
const shots = process.env.SHOTS || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };

mkdirSync(work, { recursive: true });
const unpack = (zip, to) => execFileSync('python3', ['-c', 'import sys,zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', join(here, 'dist', zip), join(work, to)]);
unpack('arabybot-zoho-desk.zip', 'zoho');
unpack('arabybot-zendesk.zip', 'zendesk');
cpSync(join(here, 'dist/freshdesk'), join(work, 'freshdesk'), { recursive: true });
const requests = JSON.parse(readFileSync(join(here, 'freshdesk/config/requests.json'), 'utf8'));
const fdk = process.env.FDK || '';

const server = createServer((request, answer) => {
  const path = new URL(request.url, 'http://x').pathname;
  try {
    let file = readFileSync(join(work, path));
    // Freshworks writes the address of its client into the page
    if (path === '/freshdesk/app/panel.html') { file = String(file).replace('{{{appclient}}}', 'https://cdn.freshdev.io/assets/app-client@2.js'); }
    answer.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }).end(file);
  } catch { answer.writeHead(404).end(); }
});
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const base = `http://127.0.0.1:${server.address().port}`;

// ── ArabyBot's send API, as its documentation describes it ────────────────────────────────────────────────────────
const TEMPLATES = [
  { name: 'order_shipped', language: 'en', category: 'UTILITY', status: 'APPROVED', body: 'Hi {{1}}, your order {{2}} left our warehouse today and arrives on {{3}}.', example: { to: '20XXXXXXXX', template: 'order_shipped', language: 'en', variables: ['VALUE_1', 'VALUE_2', 'VALUE_3'] } },
  { name: 'ticket_answer', language: 'ar', category: 'UTILITY', status: 'APPROVED', body: 'أهلًا {{name}}، رددنا على طلبك رقم {{ticket}}. هل انحلت المشكلة؟', example: { variables: { name: 'NAME', ticket: 'TICKET' } } },
  { name: 'invoice_file', language: 'en', category: 'UTILITY', status: 'APPROVED', body: 'Your invoice is attached.', example: { header: { link: 'https://example.com/file.pdf', filename: 'file.pdf' }, buttons: ['LINK_END'] } },
  { name: 'sign_in_code', language: 'en', category: 'AUTHENTICATION', status: 'APPROVED', body: '*{{1}}* is your verification code.', example: { variables: ['123456'], buttons: ['CODE'] } },
  { name: 'in_review', language: 'en', category: 'MARKETING', status: 'PENDING', body: 'Not yet', example: {} },
  { name: 'our_branch', language: 'en', category: 'MARKETING', status: 'APPROVED', body: 'Find us', example: { header: { latitude: 30.0444, longitude: 31.2357 } } },
];
const api = `
  window.calls = []; window.mode = 'ok';
  window.fake = function (method, path, body, headers) {
    window.calls.push({ method: method, path: path, body: body, headers: headers });
    if (window.mode === 'down') { return { gone: true }; }
    if (window.mode === 'key') { return { status: 401, body: { success: false, error_code: 'INVALID_KEY', message: 'مفتاح الربط غير صحيح أو أُلغي.', message_en: 'The API key is wrong or was revoked. Create one under Developer Tools.' } }; }
    if (path === '/templates') { return { status: 200, body: { success: true, templates: window.none ? [] : ${JSON.stringify(TEMPLATES)} } }; }
    if (method === 'GET') { return { status: 200, body: { success: true, id: 71, status: window.next || 'delivered', error: window.next === 'failed' ? { message: 'This number is not on WhatsApp.' } : null } }; }
    if (window.mode === 'closed') { return { status: 422, body: { success: false, error_code: 'META_REFUSED', message: 'رفض واتساب الرسالة.', message_en: 'WhatsApp refused the message: more than 24 hours have passed since the customer wrote.' } }; }
    return { status: 200, body: { success: true, id: 71, message_id: 'wamid.x', status: 'accepted', to: body.to } };
  };`;
const SDK = {
  zoho: (who) => `${api}
    window.ZOHODESK = {
      extension: { onload: function () { return Promise.resolve({ locale: ${JSON.stringify(who.locale)} }); } },
      get: function () { return Promise.resolve({ status: 'success', ticket: { id: '900', number: '104', phone: ${JSON.stringify(who.phone)}, contactName: ${JSON.stringify(who.name)} } }); },
      request: function (r) {
        var a = window.fake(r.type, decodeURIComponent(r.url).replace('https://app.arabybot.com/api/v1', ''), Object.keys(r.postBody || {}).length ? r.postBody : null, r.headers);
        if (a.gone) { return Promise.reject('{"errorCode":"SERVER_ERROR"}'); }
        var text = JSON.stringify({ statusCode: a.status, response: JSON.stringify(a.body) });
        return a.status < 300 ? Promise.resolve(text) : Promise.reject(text);
      }
    };`,
  zendesk: (who) => `${api}
    window.heights = [];
    window.ZAFClient = { init: function () { return {
      on: function () {},
      get: function () { return Promise.resolve({ 'currentUser.locale': ${JSON.stringify(who.locale)}, 'ticket.id': 104, 'ticket.requester': { name: ${JSON.stringify(who.name)}, identities: [{ type: 'email', value: 'a@example.com' }].concat(${JSON.stringify(who.phone)} ? [{ type: 'phone_number', value: ${JSON.stringify(who.phone)} }] : []) } }); },
      invoke: function (name, size) { window.heights.push(size.height); return Promise.resolve(); },
      request: function (r) {
        if (!r.secure) { throw new Error('the request is not marked secure'); }
        var a = window.fake(r.type, r.url.replace('https://app.arabybot.com/api/v1', ''), r.data ? JSON.parse(r.data) : null, r.headers);
        if (a.gone) { return Promise.reject({ status: 502, responseText: '<html>' }); }
        return a.status < 300 ? Promise.resolve(a.body) : Promise.reject({ status: a.status, responseText: JSON.stringify(a.body) });
      }
    }; } };`,
  freshdesk: (who) => `${api}
    window.who = { id: 104, phone: ${JSON.stringify(who.phone)}, name: ${JSON.stringify(who.name)} };
    window.requests = ${JSON.stringify(requests)};
    window.app = { initialized: function () { return Promise.resolve({
      events: { on: function (name, then) { window.activate = then; } },
      data: { get: function (name) { return Promise.resolve({
        loggedInUser: { loggedInUser: { contact: { language: ${JSON.stringify(who.locale)} } } },
        ticket: { ticket: { id: window.who.id, subject: 'My order' } },
        requester: { requester: { name: window.who.name, mobile: '', phone: window.who.phone } }
      }[name]); } },
      request: { invokeTemplate: function (name, given) {
        var schema = window.requests[name].schema;
        if (schema.host !== 'app.arabybot.com') { throw new Error('another host'); }
        var path = schema.path.replace('/api/v1', '').replace(/<%= context\\.(\\w+) %>/g, function (all, key) { return given.context[key]; });
        var a = window.fake(schema.method, path, given.body ? JSON.parse(given.body) : null, schema.headers);
        if (a.gone) { return Promise.reject({ status: 502, response: 'Error in establishing a connection' }); }
        var answer = { status: a.status, headers: {}, response: JSON.stringify(a.body) };
        return a.status < 300 ? Promise.resolve(answer) : Promise.reject(answer);
      } }
    }); } };`,
};
const KEY = { zoho: '{{sendkey}}', zendesk: '{{setting.send_key}}', freshdesk: '<%= iparam.send_key %>' };
const CALLED = { zoho: 'Zoho Desk', zendesk: 'Zendesk', freshdesk: 'Freshdesk' };
const FOLDER = { zoho: 'zoho/app', zendesk: 'zendesk/assets', freshdesk: 'freshdesk/app' };

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let passed = 0;
const failed = [];
const check = (name, truth) => { truth ? passed++ : failed.push(name); };

for (const desk of fdk ? ['freshdesk'] : ['zoho', 'zendesk', 'freshdesk']) {
  const address = fdk || `${base}/${FOLDER[desk]}`;
  const open = async (who, before = '') => {
    const context = await browser.newContext({ viewport: { width: 340, height: 700 }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    page.on('pageerror', (e) => failed.push(`${desk}: ${e.message}`));
    await page.route(/zohocdn\.com|zdassets\.com|cdn\.freshdev\.io/, (r) => r.fulfill({ contentType: 'text/javascript', body: SDK[desk](who) + before }));
    await page.goto(`${address}/panel.html`);
    await page.waitForFunction(() => !document.getElementById('app').hasAttribute('aria-busy'));
    return page;
  };
  const shot = async (page, name) => { if (shots) { writeFileSync(join(shots, `${desk}-${name}.png`), await page.screenshot({ fullPage: true })); } };
  const texts = (page) => page.locator('#note').innerText();
  const last = (page) => page.evaluate(() => window.calls[window.calls.length - 1]);
  const mona = { locale: 'en_US', phone: '+20 100 123-4567', name: 'Mona Adel' };

  // a template with numbered values
  let page = await open(mona);
  check(`${desk}: the waiting note is gone`, await page.locator('#note').isHidden());
  check(`${desk}: only sendable templates are offered`, (await page.locator('#template option').allInnerTexts()).join() === 'order_shipped (en),ticket_answer (ar),invoice_file (en)');
  check(`${desk}: the name fills the first value`, await page.inputValue('#values input >> nth=0') === 'Mona Adel');
  check(`${desk}: the gap shows in the preview`, (await page.locator('#bubble').innerText()).includes('order {{2}} left'));
  await page.click('#send');
  check(`${desk}: an empty value stops it`, (await texts(page)).startsWith('Fill in') && (await last(page)).path === '/templates');
  await shot(page, 'en-empty');
  await page.fill('#values input >> nth=1', 'A-1042');
  await page.fill('#values input >> nth=2', 'Sunday');
  check(`${desk}: a filled field loses its mark`, await page.locator('[aria-invalid=true]').count() === 0 && await page.locator('#note').isHidden());
  check(`${desk}: the preview reads as the message`, await page.locator('#bubble').innerText() === 'Hi Mona Adel, your order A-1042 left our warehouse today and arrives on Sunday.');
  await shot(page, 'en-ready');
  await page.click('#send');
  await page.waitForSelector('.note.good');
  const call = await last(page);
  check(`${desk}: what is sent`, call.path === '/messages/template' && call.body.to === '+201001234567' && call.body.template === 'order_shipped' && call.body.language === 'en' && call.body.variables.join('|') === 'Mona Adel|A-1042|Sunday' && /^desk-104-/.test(call.body.reference));
  check(`${desk}: the key is a placeholder`, call.headers['X-Api-Key'] === KEY[desk]);
  await page.waitForFunction(() => document.querySelector('.state').textContent === 'Delivered', null, { timeout: 9000 });
  await shot(page, 'en-sent');
  if (desk === 'zendesk') { check('zendesk: the panel asks for its height', (await page.evaluate(() => window.heights)).every((h) => parseInt(h) > 40 && parseInt(h) <= 640)); }

  // named values, a file and a button
  await page.selectOption('#template', '1');
  await page.fill('#values input >> nth=1', '104');
  await page.click('#send');
  await page.waitForFunction(() => window.calls.filter((c) => c.path === '/messages/template').length === 2);
  check(`${desk}: named values`, JSON.stringify((await page.evaluate(() => window.calls.filter((c) => c.method === 'POST')[1])).body.variables) === '{"name":"Mona Adel","ticket":"104"}');
  await page.waitForFunction(() => !document.getElementById('send').disabled);
  await page.selectOption('#template', '2');
  await page.fill('[data-part=header]', 'https://example.com/a.pdf');
  await page.fill('[data-part=button]', 'a-1042');
  await page.click('#send');
  await page.waitForFunction(() => window.calls.filter((c) => c.method === 'POST').length === 3);
  const third = (await page.evaluate(() => window.calls.filter((c) => c.method === 'POST')[2])).body;
  check(`${desk}: header and button`, third.header === 'https://example.com/a.pdf' && third.buttons.join() === 'a-1042' && !('variables' in third));

  // a lost answer, then the same click again: the same reference, so nothing goes twice
  page = await open(mona);
  await page.click('text=Free text');
  await page.fill('#text', 'Your refund is on its way.');
  await page.evaluate(() => { window.mode = 'down'; });
  await page.click('#send');
  await page.waitForSelector('.note.bad');
  check(`${desk}: a lost answer is said`, (await texts(page)).includes('could not be reached'));
  await page.evaluate(() => { window.mode = 'closed'; });
  await page.click('#send');
  await page.waitForFunction(() => document.getElementById('note').textContent.includes('24 hours'));
  await shot(page, 'en-refused');
  await page.evaluate(() => { window.mode = 'ok'; });
  await page.click('#send');
  await page.waitForSelector('.note.good');
  const refs = await page.evaluate(() => window.calls.filter((c) => c.method === 'POST').map((c) => c.body.reference));
  check(`${desk}: one reference for one message`, refs.length === 3 && new Set(refs).size === 1);
  check(`${desk}: the box is emptied`, await page.inputValue('#text') === '');

  // Freshdesk keeps the panel open from one ticket to the next: nothing of the last customer may stay
  if (desk === 'freshdesk') {
    await page.evaluate(() => window.activate());
    await page.waitForTimeout(100);
    check('freshdesk: the same ticket again changes nothing', await page.locator('#sent').isVisible());
    await page.fill('#text', 'half a message');
    await page.evaluate(() => { window.who = { id: 105, phone: '+971 50 123 4567', name: 'Omar Said' }; window.activate(); });
    await page.waitForFunction(() => document.getElementById('phone').value.startsWith('+971'));
    check('freshdesk: the next ticket starts clean', await page.locator('#sent').isHidden() && await page.inputValue('#text') === '' && await page.locator('#note').isHidden());
    await page.click('text=Template');
    check('freshdesk: with the next name', await page.inputValue('#values input >> nth=0') === 'Omar Said');
  }

  // Arabic, right to left, and a number that is missing
  page = await open({ locale: 'ar', phone: '', name: 'منى عادل' });
  check(`${desk}: right to left`, await page.evaluate(() => getComputedStyle(document.body).direction) === 'rtl');
  await page.selectOption('#template', '1');
  await page.click('#send');
  check(`${desk}: a missing number is said in Arabic`, (await texts(page)).includes('كود الدولة'));
  await page.fill('#phone', '+201001234567');
  await page.fill('#values input >> nth=1', '104');
  await shot(page, 'ar-ready');

  // a wrong key, no templates, French, a message that never arrives
  page = await open({ ...mona, locale: 'ar' }, "window.mode = 'key';");
  check(`${desk}: a wrong key is said`, (await page.locator('#setup').innerText()).includes('مفتاح') && await page.locator('#form').isHidden() && await page.locator('#note').isHidden());
  check(`${desk}: and how to add it`, await page.locator('#setup li').count() === 3 && (await page.locator('#setup-paste').textContent()).includes(CALLED[desk]) && (await page.locator('#setup-help').getAttribute('href')).startsWith('https://arabybot.com/developers'));
  await shot(page, 'ar-setup');
  page = await open({ ...mona, locale: 'en' }, "window.mode = 'key';");
  await shot(page, 'en-setup');
  page = await open({ ...mona, locale: 'fr-FR' }, 'window.none = true;');
  check(`${desk}: no templates leaves free text`, await page.locator('#text').isVisible() && (await texts(page)).includes('modèle approuvé'));
  await shot(page, 'fr-none');
  page = await open(mona, "window.next = 'failed';");
  await page.click('text=Free text');
  await page.fill('#text', 'Hello');
  await page.click('#send');
  await page.waitForFunction(() => document.getElementById('note').textContent.includes('not on WhatsApp'), null, { timeout: 9000 });
  check(`${desk}: a failed message is said`, await page.locator('.state').innerText() === 'Not delivered');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check(`${desk}: nothing runs over the side`, !overflow);
}
// what `fdk run` serves reports its coverage every two seconds
if (fdk) { await Promise.all(browser.contexts().flatMap((c) => c.pages()).map((p) => p.waitForTimeout(5000))); }

await browser.close();
server.close();
console.log(`${passed} checks passed`);
if (failed.length) { console.error('FAILED\n' + failed.join('\n')); process.exit(1); }
