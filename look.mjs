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
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 3, locale, permissions: ['clipboard-read', 'clipboard-write'] });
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

const save = async (page, name, clip) => { await page.waitForTimeout(400); await page.screenshot({ path: `report/${name}.png`, fullPage: true, ...(clip ? { clip } : {}) }); say('  saved', name); };
const boxes = (page) => page.evaluate(() => [...document.querySelectorAll('#app s-section, #app s-banner, #app s-table')].map((e) => { const r = e.getBoundingClientRect(); return [e.tagName, (e.getAttribute('heading') || '').slice(0, 30), Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)]; }));
const open = async (page) => { await page.locator('s-table-row s-link').first().click(); await page.waitForFunction(() => location.pathname === '/domain'); await page.waitForTimeout(600); };
for (const [locale, w] of [['en', 700], ['en', 390], ['ar', 390], ['fr', 390]]) {
  await run('list-' + locale + (w > 400 ? 'w' : 'n'), { width: w, height: 800, locale, host: 'example.com', more: ['example.net', 'example.org'], steps: async ({ page }) => { await save(page, `home-${locale}-${w}`); say(JSON.stringify(await boxes(page))); } });
  await run('good-' + locale + (w > 400 ? 'w' : 'n'), { width: w, height: 800, locale, host: 'example.com', steps: async ({ page }) => { await open(page); await save(page, `good-${locale}-${w}`); say(JSON.stringify(await boxes(page))); } });
  await run('fix-' + locale + (w > 400 ? 'w' : 'n'), { width: w, height: 800, locale, host: 'example.shop', steps: async ({ page }) => { await open(page); await save(page, `fix-${locale}-${w}`); say(JSON.stringify(await boxes(page)));
    await page.evaluate(() => document.querySelector('#nav s-link:not([rel])').click()); await page.waitForFunction(() => location.pathname === '/settings'); await page.locator('s-switch input').evaluate((i) => i.click()); await save(page, `settings-${locale}-${w}`); say(JSON.stringify(await boxes(page))); } });
}
await browser.close(); say(bad ? bad + ' FAILED' : 'everything passed');
