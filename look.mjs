import fs from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const OUT = process.env.OUT, V = process.env.VERSION, B = 'http://127.0.0.1:1337/admin';
const exe = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: 1.5, locale: 'en-US', timezoneId: 'Africa/Cairo' });
const page = await context.newPage();
page.setDefaultTimeout(20000);
const noise = [];
page.on('console', m => { if (m.type() === 'error') noise.push(m.text().slice(0, 260)); });
page.on('pageerror', e => noise.push('PAGE ' + String(e).slice(0, 400)));
let token = '';
page.on('request', r => { const h = r.headers().authorization; if (h) token = h; });
let n = 0;
const shot = async name => page.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-${name}.png` });
const say = (ok, what, more = '') => console.log(`${V} ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ' :: ' + String(more).slice(0, 400) : ''}`);
const step = async (name, run) => { try { await run(); } catch (e) { say(false, name, String(e).split('\n').slice(0, 6).join(' | ')); await shot('fail-' + name.replace(/\W+/g, '-')).catch(() => {}); } };
const db = () => { const D = createRequire(process.cwd() + '/package.json')('better-sqlite3'); return new D('.tmp/data.db', { readonly: true }); };

await step('login', async () => {
  await page.goto(B + '/auth/login');
  await page.fill('input[name=email]', 'mona@example.com');
  await page.fill('input[name=password]', 'Trial-only-12345');
  await page.click('button[type=submit]');
  await page.waitForURL(u => !u.pathname.includes('/auth/'), { timeout: 40000 });
  await page.waitForTimeout(4000);
  for (const label of ['Skip', 'Close', 'Got it']) { const b = page.getByRole('button', { name: label, exact: true }); if (await b.count()) await b.first().click().catch(() => {}); }
  await shot('home'); say(true, 'login');
});

if (!V.startsWith('5.0.')) {
  await step('widget empty', async () => {
    await page.getByText('Add your domain names in the settings').waitFor(); say(true, 'homepage box before any name');
  });
  await step('settings', async () => {
    await page.goto(B + '/settings/domain-expiry');
    const names = page.locator('textarea[name=names]');
    await names.waitFor(); await shot('settings-empty');
    await names.fill('arabybot.com\nnot a name');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByText('Not a domain name: not a name').waitFor(); await shot('settings-wrong'); say(true, 'a wrong name is said');
    await names.fill('https://www.wikipedia.org/wiki/Egypt\nstrapi.io, w3.org\nexpired.badssl.com\nexample.eg');
    await page.locator('input[name=days]').fill('200');
    await page.locator('input[name=days]').blur();
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('heading', { name: 'Dates' }).waitFor({ timeout: 45000 });
    await page.waitForTimeout(1500); await shot('settings');
    const rows = await page.locator('table tr').allInnerTexts();
    say(rows.length >= 4, 'dates read', rows.map(r => r.replace(/\s+/g, ' ')).join(' ; '));
    say((await names.inputValue()).startsWith('www.wikipedia.org\n'), 'names saved', JSON.stringify(await names.inputValue()));
    await page.getByRole('button', { name: 'Check now' }).click(); await page.waitForTimeout(1500);
  });
  await step('widget', async () => {
    await page.goto(B); await page.locator('table').getByText('wikipedia.org').first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(1500); const box = page.getByText('Domain expiry', { exact: true }).last(); await box.scrollIntoViewIfNeeded(); await page.mouse.move(700, 500); await page.mouse.wheel(0, 900); await page.waitForTimeout(700); await shot('home-dates'); say(true, 'homepage box with dates');
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(800); await page.locator('table').getByText('wikipedia.org').first().scrollIntoViewIfNeeded(); await page.mouse.move(200, 500); await page.mouse.wheel(0, 300); await page.waitForTimeout(500); await shot('home-phone'); await page.setViewportSize({ width: 1360, height: 860 });
  });
  await step('guard', async () => {
    const seen = [];
    for (const [method, path] of [['get', 'dates'], ['post', 'check'], ['get', 'settings'], ['put', 'settings']]) seen.push((await (await browser.newContext()).request[method](`http://127.0.0.1:1337/domain-expiry/${path}`, { data: method === 'put' ? { names: 'a.com', days: 3 } : undefined })).status());
    say(seen.every(s => s === 401), 'no access without signing in', seen.join(','));
  });
}

const entry = B + '/content-manager/collection-types/api::contact.contact/create';
const number = () => page.locator('input[name="chat"]');
const message = () => page.locator('textarea[name="chat.message"]');
await step('field', async () => {
  await page.goto(entry);
  await page.locator('input[name=name]').fill('Nile Candles');
  await number().fill('0100 12'); await message().fill('مرحبًا، أريد الطلب رقم 12');
  await page.getByText('This is not a phone number in Egypt').waitFor(); await shot('field-wrong');
  await page.getByRole('button', { name: 'Publish', exact: true }).click(); await page.waitForTimeout(2500);
  say(page.url().includes('/create'), 'an unfinished number is not saved', page.url()); await shot('field-refused');
  await number().fill('0100 123 4567');
  const open = page.getByRole('link', { name: 'Open the chat' }).first(); await open.waitFor();
  say((await open.getAttribute('href')).startsWith('https://wa.me/201001234567?text='), 'link', await open.getAttribute('href'));
  say(await number().inputValue() === '0100 123 4567', 'the number stays as typed');
  await page.locator('input[name="abroad"]').fill('050 123 4567'); await page.getByText('Start the number with +').waitFor(); say(true, 'no country: asks for +');
  await page.locator('input[name="abroad"]').fill('+971 50 123 4567');
  await page.waitForTimeout(400); say(await page.getByText('does not match the regex').count() === 0, 'the old refusal is gone after the correction'); await shot('field');
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await page.waitForURL(u => !u.pathname.endsWith('/create')); await page.waitForTimeout(2500);
  await shot('field-published');
  const rows = db().prepare('select chat, abroad, published_at from contacts').all(); say(rows.length === 2 && rows.every(r => r.chat === rows[0].chat && decodeURIComponent(r.chat.split('?text=')[1]) === 'مرحبًا، أريد الطلب رقم 12'), 'saved', JSON.stringify(rows));
  await page.reload(); await number().waitFor(); await page.waitForTimeout(1500);
  say(await number().inputValue() === '+201001234567' && await message().inputValue() === 'مرحبًا، أريد الطلب رقم 12', 'comes back after a reload', await number().inputValue());
  await message().fill(''); await page.waitForTimeout(300); say(await page.getByRole('link', { name: 'Open the chat' }).first().getAttribute('href') === 'https://wa.me/201001234567', 'message removed');
  await number().fill(''); await page.waitForTimeout(300); say(await page.getByRole('link', { name: 'Open the chat' }).count() === 1, 'number removed');
});
await step('api refuses', async () => {
  const send = async chat => { const r = await context.request.post('http://127.0.0.1:1337/content-manager/collection-types/api::contact.contact/actions/publish', { headers: { Authorization: token }, data: { name: 'x', chat } }); return r.status() + ' ' + (await r.text()).slice(0, 160); };
  const bad = await send('javascript:alert(1)'), good = await send('https://wa.me/201001234567');
  say(bad.startsWith('400') && /^20[01]/.test(good), 'the server refuses anything but a chat link', bad + ' | ' + good.slice(0, 40));
});
await step('builder', async () => {
  await page.goto(B + '/plugins/content-type-builder/content-types/api::contact.contact'); await page.waitForTimeout(4000);
  for (const name of [/^skip/i, /^close$/i]) { const b = page.getByRole('button', { name }); if (await b.count()) { await b.first().click().catch(() => {}); await page.waitForTimeout(800); } }
  await shot('ctb');
  await page.getByRole('button', { name: /add another field to this collection type/i }).first().click(); await page.waitForTimeout(1500);
  await page.getByRole('tab', { name: /custom/i }).click(); await page.waitForTimeout(800); await shot('ctb-custom');
  await page.getByRole('button', { name: /WhatsApp link/ }).click(); await page.waitForTimeout(800);
  await page.locator('input[name=name]').fill('support');
  await page.getByRole('combobox', { name: /Country/ }).click(); await page.waitForTimeout(600); await shot('ctb-countries');
  await page.getByRole('option', { name: /^Egypt/ }).click(); await page.waitForTimeout(500); await shot('ctb-field');
  await page.getByRole('tab', { name: /advanced/i }).click(); await page.waitForTimeout(500); await shot('ctb-advanced');
  await page.getByRole('button', { name: 'Finish' }).click(); await page.waitForTimeout(1200); await shot('ctb-listed');
  await page.getByRole('button', { name: 'Save', exact: true }).first().click();
  const file = 'src/api/contact/content-types/contact/schema.json'; const read = () => { try { return JSON.parse(fs.readFileSync(file)).attributes; } catch { return {}; } };
  for (let i = 0; i < 40 && !read().support; i++) await page.waitForTimeout(1000);
  await page.waitForTimeout(25000); for (let i = 0; i < 60; i++) { try { await fetch('http://127.0.0.1:1337/_health'); break; } catch { await page.waitForTimeout(1000); } } await shot('ctb-saved');
  const { support, chat } = read();
  say(support?.customField === 'plugin::whatsapp-link.link' && support.options?.country === 'EG' && !support.regex, 'made in the Content-Type Builder', JSON.stringify(support));
  say(!chat.regex, 'our pattern is not written into the project', JSON.stringify(chat));
});
const speak = async language => { const r = await context.request.put('http://127.0.0.1:1337/admin/users/me', { headers: { Authorization: token }, data: { preferedLanguage: language } }); if (!r.ok()) say(false, 'language', r.status() + ' ' + (await r.text()).slice(0, 200)); };
await step('arabic', async () => {
  await speak('ar');
  await page.goto(B); await page.evaluate(() => { localStorage.setItem('strapi-admin-language', JSON.stringify('ar')); document.cookie = 'strapi-admin-language=ar; path=/'; });
  await page.goto(entry); await number().waitFor(); await page.locator('input[name=name]').fill('شموع النيل'); await number().fill('٠١٠٠ ١٢٣ ٤٥٦٧'); await message().fill('مرحبًا، أود الاستفسار عن مواعيد العمل');
  await page.waitForTimeout(800); await shot('field-ar'); await number().fill('0100'); await page.waitForTimeout(500); await shot('field-ar-wrong');
  if (!V.startsWith('5.0.')) { await page.goto(B + '/settings/domain-expiry'); await page.locator('textarea[name=names]').waitFor(); await page.waitForTimeout(2500); await shot('settings-ar'); await page.goto(B); await page.waitForTimeout(4000); await page.locator('table').getByText('wikipedia.org').first().scrollIntoViewIfNeeded(); await page.mouse.move(700, 500); await page.mouse.wheel(0, 900); await page.waitForTimeout(700); await shot('home-ar'); }
  say(true, 'Arabic pictures');
});
await step('dark', async () => {
  await speak('en');
  await page.evaluate(() => { localStorage.setItem('strapi-admin-language', JSON.stringify('en')); localStorage.setItem('STRAPI_THEME', 'dark'); document.cookie = 'strapi-admin-language=en; path=/'; });
  await page.goto(entry); await number().waitFor(); await number().fill('0100 123 4567'); await page.waitForTimeout(800); await shot('field-dark');
  if (!V.startsWith('5.0.')) { await page.goto(B + '/settings/domain-expiry'); await page.locator('textarea[name=names]').waitFor(); await page.waitForTimeout(2500); await shot('settings-dark'); }
});
const card = async name => {
  const box = await page.evaluate(() => {
    const table = [...document.querySelectorAll('table')].pop(); let one = table;
    while (one && !/domain expiry|\u0627\u0646\u062a\u0647\u0627\u0621 \u0627\u0644\u062f\u0648\u0645\u064a\u0646\u0627\u062a/i.test(one.innerText)) { one.scrollTop = 0; one = one.parentElement; }
    one.scrollIntoView({ block: 'center' }); const r = one.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-${name}.png`, clip: { x: box.x - 24, y: box.y - 24, width: box.width + 48, height: box.height + 48 } });
};
await step('pictures', async () => {
  await page.evaluate(() => localStorage.setItem('STRAPI_THEME', 'light'));
  await page.goto(B + '/settings/domain-expiry'); const names = page.locator('textarea[name=names]'); await names.waitFor(); await page.waitForTimeout(1500);
  await names.fill('wikipedia.org\nw3.org\nmozilla.org\narchive.org\nbadssl.com'); await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.locator('table').getByText('archive.org').waitFor(); await page.waitForTimeout(6000); await shot('doc-settings');
  await page.goto(B); await page.locator('table').getByText('archive.org').waitFor(); await page.waitForTimeout(2500); await card('doc-home');
  await speak('ar'); await page.evaluate(() => { localStorage.setItem('strapi-admin-language', JSON.stringify('ar')); document.cookie = 'strapi-admin-language=ar; path=/'; });
  await page.goto(B); await page.locator('table').getByText('archive.org').waitFor(); await page.waitForTimeout(2500); await card('doc-home-ar');
  say(true, 'pictures for the README');
});
const count = new Map(); for (const t of noise) count.set(t, (count.get(t) ?? 0) + 1);
fs.writeFileSync(`${OUT}/console.txt`, [...count].map(([t, c]) => `${c}x ${t}`).join('\n'));
const ours = [...count.keys()].filter(t => /whatsapp-link|domain-expiry|wa\.me|^PAGE/.test(t)); say(!ours.length, 'no console error of ours', ours.slice(0, 4).join(' ## '));
await browser.close();
