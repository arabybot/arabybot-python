import { chromium } from 'playwright-core';
import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const axe = createRequire(import.meta.url).resolve('axe-core');
fs.mkdirSync('report', { recursive: true });
const e = (t) => Buffer.from(t).toString('base64url');
const token = (shop) => { const now = Math.floor(Date.now() / 1000); const t = e('{"alg":"HS256","typ":"JWT"}') + '.' + e(JSON.stringify({ iss: `https://${shop}/admin`, dest: `https://${shop}`, aud: 'trial', sub: '1', exp: now + 60, nbf: now - 5, iat: now - 5 })); return t + '.' + createHmac('sha256', 'trial-secret').update(t).digest('base64url'); };
const MOCK = `(() => { document.head.append(Object.assign(document.createElement('style'), { textContent: 'ui-save-bar, s-app-nav { display: none !important }' })); const real = window.fetch.bind(window); window.__toasts = []; window.__bar = null;
 window.shopify = { config: { locale: '__LOCALE__', shop: '__SHOP__' }, toast: { show: (t) => { window.__toasts.push(t); } }, saveBar: { show: async (id) => { window.__bar = id; }, hide: async () => { window.__bar = null; }, leaveConfirmation: async () => {} } };
 window.fetch = async (u, o = {}) => { u = String(u); if (u.startsWith('shopify:')) return new Response(JSON.stringify({ data: { shop: { name: 'Example Store', primaryDomain: { host: '__HOST__' } } } }));
 return real(u, { ...o, headers: { ...(o.headers || {}), Authorization: 'Bearer ' + (await window.__token('__SHOP__')) } }); }; })();`;
const browser = await chromium.launch({ channel: 'chrome' });
let bad = 0; const say = (...a) => console.log(...a);
const must = (ok, what) => { if (!ok) { bad++; say('  FAILED', what); } else say('  ok', what); };
const run = async (name, { locale, host, width, height, more = [], steps }) => {
  const shop = name.replace(/[^a-z]/g, '') + '.myshopify.com';
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, locale, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage(); const noise = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && noise.push(m.type() + ': ' + m.text().slice(0, 300)));
  page.on('pageerror', (x) => noise.push('thrown: ' + String(x).slice(0, 300)));
  page.on('response', (r) => r.status() >= 400 && noise.push(r.status() + ' ' + r.url().slice(0, 120)));
  await page.exposeFunction('__token', token);
  await page.route('**/shopifycloud/app-bridge.js', (r) => r.fulfill({ contentType: 'text/javascript', body: MOCK.replaceAll('__SHOP__', shop).replaceAll('__HOST__', host).replaceAll('__LOCALE__', locale) }));
  say('==', name);
  const shot = async (what, full = true) => { await page.waitForTimeout(500); await page.screenshot({ path: `report/${name}-${what}.png`, fullPage: full }); const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); must(wide <= 0, what + ': nothing sticks out sideways (' + wide + ')');
    await page.addScriptTag({ path: axe }).catch(() => {}); const seen = await page.evaluate(async () => { const r = await axe.run(document, { resultTypes: ['violations'] }); return r.violations.map((v) => v.id + ' (' + v.impact + ') ' + v.nodes.length + ': ' + v.nodes.slice(0, 2).map((n) => JSON.stringify(n.target).slice(0, 120) + ' ' + (n.any[0]?.message || n.all[0]?.message || n.none[0]?.message || '').slice(0, 140)).join(' | ')); }).catch((x) => ['axe did not run: ' + String(x).slice(0, 120)]); seen.forEach((s) => say('  a11y', what, s)); };
  await page.goto(`http://127.0.0.1:8080/?shop=${shop}&locale=${locale}&embedded=1&host=x`, { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelector('s-text-field'));
  const idle = () => page.waitForFunction(() => document.querySelector('#app s-page') && !document.querySelector('#app s-spinner') && ![...document.querySelectorAll('#app s-badge')].some((b) => /Checking|جار|Vérification|cours/.test(b.textContent)), null, { timeout: 20000 });
  await idle();
  const api = { page, shot, idle, must, shop, say, noise };
  for (const more1 of more) { await page.locator('s-text-field input').fill(more1); await page.locator('s-text-field input').press('Enter'); await page.waitForFunction(() => location.pathname === '/domain'); await idle(); must(await page.evaluate(() => document.querySelectorAll('#app s-section').length >= 3), 'a name typed in opens its report: ' + more1); await page.evaluate(() => document.querySelector('s-link[slot=breadcrumb-actions]').click()); await page.waitForFunction((n) => location.pathname === '/' && [...document.querySelectorAll('s-table-row')].some((r) => r.textContent.includes(n)), more1); }
  await steps(api);
  const real = noise.filter((n) => !/favicon/.test(n)); must(real.length === 0, 'the console stays quiet'); [...new Set(real)].slice(0, 8).forEach((n) => say('    ', n));
  await context.close();
};
const tour = async ({ page, shot, idle, must }) => {
  await shot('home');
  await page.locator('s-table-row s-link').first().click(); await page.waitForFunction(() => location.pathname === '/domain'); await shot('domain');
  must(await page.evaluate(() => document.querySelectorAll('#app s-section').length >= 3), 'the page of one domain has its parts');
  const copy = page.locator('s-button[icon=clipboard]').first();
  if (await copy.count()) { await copy.click(); await page.waitForTimeout(200); must(await page.evaluate(() => window.__toasts.length > 0), 'copying a record says so'); must((await page.evaluate(() => navigator.clipboard.readText())).length > 3, 'and the record is on the clipboard'); }
  await page.goBack(); await page.waitForFunction(() => location.pathname === '/'); must(await page.locator('s-table').count() === 1, 'the back button of the browser works');
  await page.evaluate(() => document.querySelector('#nav s-link:not([rel])').click()); await page.waitForFunction(() => location.pathname === '/settings'); await shot('settings');
};
const settings = async ({ page, shot, must }) => {
  const mail = page.locator('s-email-field input'); must((await mail.inputValue()) === 'owner@example.com', "the person's own address is already there");
  must(await page.evaluate(() => window.__bar) === null, 'no bar for saving before a change');
  await page.locator('s-switch input').evaluate((i) => i.click()); await page.waitForTimeout(200); must(await page.evaluate(() => window.__bar) === 'save', 'the bar for saving appears');
  await mail.fill('nobody'); await page.evaluate(() => document.querySelector('ui-save-bar button[variant=primary]').click()); await page.waitForTimeout(700);
  must(await page.evaluate(() => !!document.querySelector('s-email-field').getAttribute('error')), 'a wrong address is refused next to the field'); await shot('settings-error');
  await mail.fill('owner@example.com'); await page.evaluate(() => document.querySelector('ui-save-bar button[variant=primary]').click()); await page.waitForTimeout(900);
  must(await page.evaluate(() => window.__toasts.length) > 0, 'saving says so: ' + (await page.evaluate(() => window.__toasts.at(-1)))); must(await page.evaluate(() => window.__bar) === null, 'the bar goes away');
  must(await page.locator('s-switch').evaluate((s) => s.checked) === true, 'the switch stays on'); await shot('settings-on');
};
const D = { width: 1100, height: 900 }, M = { width: 390, height: 844 };
await run('desk-en', { ...D, locale: 'en', host: 'example.com', more: ['example.net', 'example.org'], steps: async (a) => { await tour(a); await settings(a);
  await a.page.goto(`http://127.0.0.1:8080/trial/news?shop=${a.shop}`); } });
await run('trouble-en', { ...D, locale: 'en', host: 'example.shop', steps: async (a) => { await tour(a); } });
await run('phone-en', { ...M, locale: 'en', host: 'example.shop', more: ['example.net'], steps: async (a) => { await tour(a); await settings(a); } });
await run('desk-ar', { ...D, locale: 'ar', host: 'example.shop', more: ['example.net'], steps: async (a) => { await tour(a); await settings(a); await a.page.goto(`http://127.0.0.1:8080/trial/news?shop=${a.shop}`); } });
await run('phone-ar', { ...M, locale: 'ar', host: 'example.shop', steps: async (a) => { await tour(a); } });
await run('desk-fr', { ...D, locale: 'fr', host: 'example.shop', more: ['example.eg'], steps: async (a) => { await tour(a); await a.page.evaluate(() => document.querySelector('#nav [rel=home]').click()); await a.page.waitForTimeout(300); await a.page.locator('s-table-row s-link').nth(1).click(); await a.shot('no-date');
  await a.page.locator('s-date-field input').fill('2027-08-15').catch((x) => a.say('  date', String(x).slice(0, 160))); await a.page.keyboard.press('Tab'); await a.page.locator('s-date-field').locator('xpath=following::s-button[1]').click(); await a.page.waitForTimeout(900); await a.shot('own-date'); must(/2027/.test(await a.page.evaluate(() => document.querySelector('#app').textContent)), 'the date of the owner is used'); } });
await run('empty-en', { ...D, locale: 'en', host: 'emptyen.myshopify.com', steps: async (a) => { await a.shot('home'); const f = a.page.locator('s-text-field input'); await f.fill('not a name'); await f.press('Enter'); await a.page.waitForTimeout(700); must(await a.page.evaluate(() => !!document.querySelector('s-text-field').getAttribute('error')), 'a wrong name is refused next to the field'); await a.shot('home-error'); await f.fill('https://www.example.net/shop'); await a.page.locator('s-text-field ~ * s-button, s-section s-button').first().click(); await a.page.waitForFunction(() => location.pathname === '/domain'); await a.idle(); await a.shot('first-report'); } });
await run('goodhome-en', { ...D, locale: 'en', host: 'example.com', steps: async (a) => { await a.shot('home'); } });
await run('phoneempty-ar', { ...M, locale: 'ar', host: 'x.myshopify.com', steps: async (a) => { await a.shot('home'); } });
// The messages and the two pages they lead to.
const context = await browser.newContext({ viewport: { width: 640, height: 700 }, deviceScaleFactor: 2 }); const page = await context.newPage();
const out = process.env.TRIAL_OUT; const letters = fs.readdirSync(out).filter((f) => f.startsWith('letter-')).sort();
for (const f of letters) { const l = JSON.parse(fs.readFileSync(out + '/' + f)); say('--', f, l.to, '|', l.subject); fs.writeFileSync('report/' + f.replace('.json', '.txt'), l.subject + '\n\n' + l.plain); await page.goto('about:blank'); await page.setContent(l.html); await page.screenshot({ path: 'report/' + f.replace('.json', '.png'), fullPage: true });
  if (l.stop) { await page.goto(l.stop); await page.screenshot({ path: 'report/' + f.replace('.json', '-stop.png') }); } }
await browser.close(); say(bad ? bad + ' FAILED' : 'everything passed');
