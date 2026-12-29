import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { chromium, firefox } from 'playwright';
import { garble } from 'fix-arabic-text';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const serve = (root, port) => createServer(async (q, a) => {
  try { const f = join(root, new URL(q.url, 'http://x').pathname); const b = await readFile(f); a.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'access-control-allow-origin': '*' }); a.end(b); } catch { a.writeHead(404); a.end(); }
}).listen(port);
const servers = [serve('host', 8101), serve('b/dist', 8102), serve('h/dist', 8103)];
const B = 'http://127.0.0.1:8102/index.html', H = 'http://127.0.0.1:8103/index.html';
let failed = 0;

for (const [engine, browserType] of [['chromium', chromium], ['firefox', firefox]]) {
  const browser = await browserType.launch();
  const it = async (name, run, { width = 820, height = 520, dark = false } = {}) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    try {
      await page.goto('http://localhost:8101/index.html'); await page.waitForFunction(() => window.ready);
      if (dark) await page.evaluate(() => document.body.classList.add('dark'));
      await run(page);
      assert.deepEqual(errors.filter(e => !/favicon/.test(e)), []);
      console.log('ok', engine, name);
    } catch (e) { failed++; console.log('NOT OK', engine, name, String(e.message ?? e).slice(0, 700), errors.join(' | ').slice(0, 300)); }
    await page.close();
  };
  const field = (page, props = {}, form = {}) => page.evaluate(async ([src, props, form]) => {
    host.form = form;
    window.f = await host.frame(src, '#box', { mode: 'renderFieldExtension', fieldExtensionId: 'chatLink', parameters: { country: 'EG' }, fieldPath: 'chat', ...props });
  }, [B, props, form]);
  const inside = page => page.frameLocator('#box iframe').first();
  const value = (page, key = 'chat') => page.evaluate(key => host.form[key], key);
  const shot = (page, name) => (engine === 'chromium' ? page.locator('#box').screenshot({ path: `../out/${name}.png` }) : null);

  await it('a number and a message become a link', async page => {
    await field(page); const f = inside(page);
    await f.getByLabel('Phone number').pressSequentially('0100 123 4567', { delay: 5 });
    await f.getByLabel('Message already written').pressSequentially('Hello, is the "blue" one\nin stock? مرحبًا', { delay: 2 });
    await page.waitForFunction(() => /%D8%A7$/.test(host.form.chat));
    assert.equal(await value(page), `https://wa.me/201001234567?text=${encodeURIComponent('Hello, is the "blue" one\nin stock? مرحبًا')}`);
    assert.equal(await f.getByLabel('Phone number').inputValue(), '0100 123 4567');
    assert.equal(await f.getByRole('link').getAttribute('href'), await value(page));
    assert.match(await f.getByRole('status').innerText(), /\+201001234567 · Egypt/);
    await f.getByLabel('Phone number').fill(''); await f.getByLabel('Message already written').fill('');
    await page.waitForFunction(() => host.form.chat === null);
    assert.equal(await f.getByRole('status').innerText(), '');
  });
  await it('a slow form does not undo what is typed', async page => {
    await field(page); await page.evaluate(() => { host.delay = 120; }); const f = inside(page);
    await f.getByLabel('Phone number').pressSequentially('+20 100 123 4567', { delay: 25 });
    await page.evaluate(() => { host.form.title = 'x'; return host.changed(); });
    await page.waitForFunction(() => host.form.chat === 'https://wa.me/201001234567'); await page.waitForTimeout(400);
    assert.equal(await f.getByLabel('Phone number').inputValue(), '+20 100 123 4567');
    assert.equal(await value(page), 'https://wa.me/201001234567');
  });
  await it('a wrong number is said', async page => {
    await field(page); const f = inside(page);
    await page.evaluate(() => document.querySelector('#box').style.setProperty('--w', '820px'));
    await f.getByLabel('Phone number').fill('0100 123 45');
    assert.match(await f.getByRole('status').innerText(), /not a phone number in Egypt/);
    assert.equal(await f.getByLabel('Phone number').getAttribute('aria-invalid'), 'true');
    assert.equal(await f.getByRole('link').count(), 0);
    await page.waitForFunction(() => host.form.chat === '0100 123 45'); await page.waitForTimeout(150); await shot(page, 'b-wrong');
  });
  await it('a saved link is read, a revert is shown, a locale has its own value', async page => {
    await field(page, { fieldPath: 'chat.ar', ui: { locale: 'fr' }, parameters: {} }, { chat: { en: null, ar: 'https://wa.me/971501234567?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7' } }); const f = inside(page);
    assert.equal(await f.getByLabel('Numéro de téléphone').inputValue(), '+971501234567');
    assert.equal(await f.getByLabel('Message déjà écrit').inputValue(), 'مرحبا');
    await f.getByLabel('Numéro de téléphone').fill('06 12 34 56 78'); assert.match(await f.getByRole('status').innerText(), /indicatif/);
    await page.waitForFunction(() => /^06/.test(host.form.chat.ar));
    await page.evaluate(() => { host.form.chat.ar = 'https://wa.me/33612345678'; return host.changed(); });
    await page.waitForTimeout(150);
    assert.equal(await f.getByLabel('Numéro de téléphone').inputValue(), '+33612345678');
    assert.equal(await f.getByLabel('Message déjà écrit').inputValue(), '');
    assert.equal(await page.evaluate(() => host.form.chat.en), null);
  });
  await it('the field for a picture', async page => { await page.evaluate(() => document.querySelector('#box').style.setProperty('--w', '820px')); await field(page, {}, { chat: 'https://wa.me/201001234567?text=' + encodeURIComponent('Hello, is the blue one still in stock?') }); await page.waitForTimeout(150); await shot(page, 'b-field'); }, { width: 880 });
  await it('disabled, dark, narrow, in German', async page => {
    await page.evaluate(() => document.querySelector('#box').style.setProperty('--w', '330px'));
    await field(page, { ui: { locale: 'de' }, colorScheme: 'dark' }, { chat: 'https://wa.me/201001234567?text=Guten%20Tag' }); const f = inside(page);
    assert.equal(await f.getByLabel('Telefonnummer').isDisabled(), false); await page.waitForTimeout(200); await shot(page, 'b-dark');
    const [frame, text] = await page.evaluate(() => [document.querySelector('iframe').getBoundingClientRect().height, 0]); assert.ok(frame > 180 && frame < 330, `height ${frame} ${text}`);
    await page.evaluate(() => f.change({ disabled: true })); assert.equal(await f.getByLabel('Telefonnummer').isDisabled(), true);
  }, { width: 380, dark: true });
  await it('an older host without colours', async page => { await field(page, { oldHost: true }, { chat: null }); await page.waitForTimeout(100); await shot(page, 'b-old'); });
  await it('settings', async page => {
    await page.evaluate(src => host.frame(src, '#box', { mode: 'renderManualFieldExtensionConfigScreen', fieldExtensionId: 'chatLink', parameters: {}, errors: {} }), B); const f = inside(page);
    await f.getByLabel('Country of the numbers').selectOption('SA');
    await page.waitForFunction(() => log.some(([what, p]) => what === 'parameters' && p.country === 'SA')); assert.equal(await f.getByLabel('Country of the numbers').inputValue(), 'SA');
    await f.getByLabel('Country of the numbers').selectOption(''); await page.waitForFunction(() => log.some(([what, p]) => what === 'parameters' && p.country === null)); await shot(page, 'b-settings');
  });
  await it('saving', async page => {
    const answer = await page.evaluate(async src => {
      const of = (id, model, api_key, more) => ({ id, attributes: { api_key, label: 'Chat', localized: false, appearance: { editor: 'P', field_extension: 'chatLink', parameters: {} }, ...more }, relationships: { item_type: { data: { id: model } } } });
      host.fields = [of('1', 'M', 'chat'), of('2', 'M', 'other', { appearance: { editor: 'Q', field_extension: 'chatLink' } })];
      host.records = { 7: { id: '7', relationships: { item_type: { data: { id: 'M' } } } } };
      const { child } = await host.frame(src, '#boot', { mode: 'onBoot' });
      const call = (name, args) => child.callMethodMergingBootCtx(name, args, {}, ['scrollToField'], 'c1');
      const item = (attributes, more = {}) => ({ data: { type: 'item', attributes, relationships: { item_type: { data: { id: 'M' } } }, ...more } });
      return [await call('manualFieldExtensions', []), await child.implementedHooks(), await call('onBeforeItemUpsert', [item({ chat: 'https://wa.me/201001234567', other: '01' })]), await call('onBeforeItemUpsert', [item({ chat: '0100' })]), await call('onBeforeItemUpsert', [{ data: { type: 'item', id: '7', attributes: { chat: '0100' } } }]), log];
    }, B);
    assert.deepEqual(answer[0], [{ id: 'chatLink', name: 'WhatsApp link', type: 'editor', fieldTypes: ['string'], configurable: { initialHeight: 110 }, initialHeight: 190 }]);
    assert.equal(answer[1].onBeforeItemUpsert, true); assert.deepEqual(answer.slice(2, 5), [true, false, false]);
    assert.match(answer[5].find(([what]) => what === 'alert')[1], /“Chat” is not complete/);
    console.log('  log', JSON.stringify(answer[5]).slice(0, 300));
  });

  const HELLO = 'محمصة قهوة في الإسكندرية', TEXT = 'نحمص البن كل صباح ونوصله إلى باب بيتك خلال يومين. نفتح من التاسعة صباحًا إلى الحادية عشرة مساءً.';
  const d = text => garble(text, 'win1252');
  const FIELDS = [['title', 'string', 1, true, 'Title'], ['body', 'structured_text', 2, false, 'Text'], ['slug', 'slug', 3, false, 'Slug'], ['seo', 'seo', 4, false, 'SEO']].map(([api_key, field_type, position, localized, label]) => ({ attributes: { api_key, field_type, position, localized, label } }));
  const RECORD = { title: { en: 'Coffee roastery', ar: d(HELLO) }, body: [{ type: 'paragraph', children: [{ text: d(TEXT) }] }, { type: 'paragraph', children: [{ text: d('أهلا بكم') + ' ???' }] }], slug: 'coffee', seo: { title: garble(HELLO, 'win1256'), description: null } };
  const panel = (page, props = {}, form = RECORD) => page.evaluate(async ([src, props, form, fields]) => { host.form = form; host.fields = fields; await host.frame(src, '#box', { mode: 'renderItemFormSidebarPanel', sidebarPaneId: 'damagedText', itemType: { id: 'M' }, parameters: {}, ...props }); }, [H, props, form, FIELDS]);
  await it('damaged text is found and repaired', async page => {
    await page.evaluate(() => document.querySelector('#box').style.setProperty('--w', '320px'));
    await panel(page); const f = inside(page);
    assert.deepEqual(await f.getByRole('heading').allInnerTexts(), ['Title\nar', 'Text', 'SEO']); await page.waitForTimeout(150); await shot(page, 'h-panel');
    await f.getByRole('listitem').nth(1).getByRole('button', { name: 'Repair' }).click(); await page.waitForFunction(t => host.form.body[0].children[0].text === t, TEXT);
    assert.equal(await page.evaluate(() => host.form.body[1].children[0].text), 'أهلا بكم ???');
    await f.getByRole('button', { name: 'Repair all 2 fields' }).click(); await f.getByText('No damaged Arabic text in this record.').waitFor();
    assert.deepEqual(await page.evaluate(() => [host.form.title, host.form.seo, host.form.slug]), [{ en: 'Coffee roastery', ar: HELLO }, { title: HELLO, description: null }, 'coffee']);
    await shot(page, 'h-fine');
  }, { width: 380, height: 900 });
  await it('a new damaged text is found while the record is open', async page => {
    await panel(page, { colorScheme: 'dark', ui: { locale: 'es' } }, { title: { en: 'A', ar: 'قهوة' } }); const f = inside(page); await f.getByText('No hay texto árabe dañado').waitFor();
    await page.evaluate(t => { host.form.title.ar = t; return host.changed(); }, garble(HELLO, 'win1252', 'win1256')); await f.getByText(HELLO).waitFor(); await page.waitForTimeout(150); await shot(page, 'h-dark');
    await f.getByRole('button', { name: 'Reparar' }).click(); await f.getByText('No hay texto árabe dañado').waitFor(); assert.equal(await page.evaluate(() => host.form.title.ar), HELLO);
  }, { width: 380, dark: true });
  await it('the panel is announced', async page => {
    const [panels] = await page.evaluate(async src => { const { child } = await host.frame(src, '#boot', { mode: 'onBoot' }); return [await child.callMethodMergingBootCtx('itemFormSidebarPanels', [{ id: 'M' }], {}, [], 'c2')]; }, H);
    assert.deepEqual(panels, [{ id: 'damagedText', label: 'Damaged Arabic text', startOpen: true, initialHeight: 60 }]);
  });
  await browser.close();
}
servers.forEach(s => s.close());
console.log(failed ? `${failed} FAILED` : 'ALL OK');
