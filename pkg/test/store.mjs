// Goes through a running store as its owner and as a visitor. Turnstile answers with its public test keys; hCaptcha's
// widget is replaced by a stand-in that hands over the public test token, which hCaptcha's own server then checks. Cap is a
// real server that store.sh starts.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const U = 'http://localhost:8080/', V = process.env.OC, four = V.startsWith('4'), file = four ? 'turnstile_hcaptcha.ocmod.zip' : 'turnstile_hcaptcha-opencart3.ocmod.zip', shots = process.argv[2];
const sql = (q) => execFileSync('docker', ['exec', 'db', 'mariadb', '-uroot', '-ppass', '-N', '-e', q, 'opencart'], { encoding: 'utf8' }).trim();
const set = (key, value) => { sql(`DELETE FROM oc_setting WHERE store_id=0 AND \`key\`='${key}'`); sql(`INSERT INTO oc_setting SET store_id=0, code='${key.startsWith('config') ? 'config' : 'captcha_turnstile_hcaptcha'}', \`key\`='${key}', value='${Array.isArray(value) ? JSON.stringify(value) : value}', serialized=${Array.isArray(value) ? 1 : 0}`); };
const customers = () => Number(sql('SELECT COUNT(*) FROM oc_customer'));
const field = (name) => `[name="captcha_turnstile_hcaptcha_${name}"]`;
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--host-resolver-rules=MAP cap.test 127.0.0.1'] });
const shot = async (p, name) => { if (shots) await p.screenshot({ path: `${shots}/${V}-${name}.png`, fullPage: false }); };
const ok = (what) => console.log(`ok ${V}: ${what}`);
let page;
try {
  // The owner
  const owner = await browser.newContext({ viewport: { width: 1200, height: 860 } }); page = await owner.newPage();
  await page.goto(U + 'admin/'); await page.fill('#input-username', 'admin'); await page.fill('#input-password', 'admin1234');
  await page.click('button[type=submit]'); await page.waitForURL(/user_token=/); const token = new URL(page.url()).searchParams.get('user_token');
  const go = (route, more = '') => page.goto(`${U}admin/index.php?route=${route}&user_token=${token}${more}`);
  await go('marketplace/installer'); await page.waitForTimeout(800);
  const choose = page.waitForEvent('filechooser'); await page.click('#button-upload');
  await (await choose).setFiles(fileURLToPath(new URL(`../dist/${file}`, import.meta.url)));
  if (four) { await page.locator('tr', { hasText: 'Turnstile and hCaptcha' }).locator('a.btn-success').click({ timeout: 20000 }); await page.locator('.alert-success').first().waitFor(); await page.waitForTimeout(2500); }
  else await page.locator('#history', { hasText: file }).waitFor({ timeout: 20000 });
  ok('uploaded and installed from the admin');
  await go('marketplace/extension', '&type=captcha'); const row = page.locator('#extension tr', { hasText: 'Turnstile and hCaptcha' });
  await row.locator('a.btn-success').click(); await row.locator('a.btn-primary').waitFor(); await page.waitForTimeout(500); await row.locator('a.btn-primary').click();
  await page.waitForSelector(field('key')); await page.fill(field('key'), 'x'); await page.fill(field('secret'), 'not a key');
  const save = () => page.click('button[form="form-captcha"]');
  await save(); await page.getByText('This is not a secret key').waitFor();
  assert.equal(await page.locator('#input-server').isVisible(), false); await page.selectOption('#input-service', 'cap'); await page.fill('#input-server', 'cap.test');
  await save(); await page.getByText('This is not an address').waitFor(); assert.equal(await page.locator('#input-server').isVisible(), true); await shot(page, 'cap-admin');
  await page.fill('#input-server', ''); await page.selectOption('#input-service', 'turnstile'); ok('wrong keys and a wrong address are not saved');
  await page.fill(field('key'), '1x00000000000000000000AA'); await page.fill(field('secret'), '1x0000000000000000000000000000000AA');
  if (four) await page.check('#input-status'); else await page.selectOption('#input-status', '1');
  await save(); await page.locator('.alert-success').first().waitFor();
  if (shots) { await go(four ? 'extension/turnstile_hcaptcha/captcha/turnstile_hcaptcha' : 'extension/captcha/turnstile_hcaptcha'); await page.waitForTimeout(600); await shot(page, 'admin'); }
  assert.equal(sql("SELECT value FROM oc_setting WHERE `key`='captcha_turnstile_hcaptcha_status'"), '1');
  await go('setting/setting'); assert.equal(await page.locator('#input-captcha option[value="turnstile_hcaptcha"], select[name="config_captcha"] option[value="turnstile_hcaptcha"]').count(), 1); ok('offered in the store settings');
  if (shots && V === '4.1.0.4') {
    await page.locator('a[href="#tab-option"]').click(); await page.locator('button[data-bs-target="#collapse-captcha"]').click(); await page.selectOption('[name=config_captcha]', 'turnstile_hcaptcha');
    for (const one of ['register', 'review', 'returns', 'contact']) await page.locator(`[name="config_captcha_page[]"][value="${one}"]`).check();
    await page.waitForTimeout(900); await page.evaluate(() => document.querySelector('#collapse-captcha').scrollIntoView({ block: 'end' })); await page.waitForTimeout(400); await shot(page, 'setting');
  }
  set('config_captcha', 'turnstile_hcaptcha'); set('config_captcha_page', ['register', 'guest', 'review', 'return', 'returns', 'contact']); set('config_mail_engine', four ? '' : 'mail');

  // The visitor
  const visitor = async () => { page = await (await browser.newContext({ viewport: { width: 1200, height: 860 } })).newPage(); return page; };
  const register = async (password) => {
    await page.fill('#input-firstname', 'Sara'); await page.fill('#input-lastname', 'Ali'); await page.fill('#input-email', `sara${customers()}@example.com`);
    if (await page.locator('#input-telephone').count()) await page.fill('#input-telephone', '01001234567');
    await page.fill('#input-password', password); if (await page.locator('#input-confirm').count()) await page.fill('#input-confirm', password);
    await page.check('[name=agree]');
  };
  const send = () => page.locator('#content form [type=submit]').last().click();
  const said = (text) => page.locator('#error-captcha, .text-danger').filter({ hasText: text }).waitFor({ timeout: 15000 });
  const solved = (name = 'cf-turnstile-response') => page.waitForFunction((n) => [...document.querySelectorAll(`[name="${n}"]`)].some((e) => e.value), name, { timeout: 25000 });
  let before = customers();

  await visitor(); await page.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await page.goto(U + 'index.php?route=account/register'); await register('long-enough-1'); await send(); await said('The check is not complete');
  assert.equal(customers(), before); ok('no check, no account');

  await visitor(); await page.goto(U + 'index.php?route=account/register'); await solved(); await register('abc'); await page.locator('#input-captcha, .cf-turnstile, [id^="captcha-"]').first().scrollIntoViewIfNeeded(); await shot(page, 'register');
  await send(); await page.locator('#error-password, .text-danger').filter({ hasText: /password/i }).waitFor(); await solved(); await register('long-enough-1'); await send();
  await page.waitForURL(/success/, { timeout: 20000 }); assert.equal(customers(), before + 1); ok('a wrong field, corrected and sent again: account made'); before++;

  await visitor(); await page.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await page.goto(`${U}index.php?route=${four ? 'account/returns.add' : 'account/return/add'}`); await send(); await said('The check is not complete'); ok('no check, no return request');

  set('captcha_turnstile_hcaptcha_secret', '2x0000000000000000000000000000000AA');
  await visitor(); await page.goto(U + 'index.php?route=account/register'); await solved(); await register('long-enough-1'); await send(); await said('The check is not complete');
  assert.equal(customers(), before); ok('refused by the service, no account');

  set('captcha_turnstile_hcaptcha_secret', '1x0000000000000000000000000000000AA');
  await visitor(); await page.goto(U + 'index.php?route=product/product&product_id=40'); await page.locator('a[href="#tab-review"]').first().click(); await solved();
  await page.fill('#input-name, #input-author', 'Sara Ali'); await page.fill('#input-review, #input-text', 'It arrived in two days and works as described.'); await page.locator('#form-review [name=rating][value="5"]').check();
  if (V === '4.0.2.3') { // its own review form fails in every store, with or without a captcha: it loads a model that does not exist
    set('config_captcha_page', ['register', 'contact']); await page.reload(); await page.locator('a[href="#tab-review"]').first().click(); await page.waitForTimeout(800); assert.equal(await page.locator('[id^="captcha-"]').count(), 0);
    await page.fill('#input-name, #input-author', 'Sara Ali'); await page.fill('#input-review, #input-text', 'It arrived in two days and works as described.'); await page.locator('#form-review [name=rating][value="5"]').check();
    const reply = page.waitForResponse(/review\.write/); page.once('dialog', (d) => d.dismiss()); await page.click('#button-review'); assert.ok(!/"success"/.test(await (await reply).text())); ok('reviews are broken in this version of OpenCart itself, without any captcha');
  } else { await page.click('#button-review'); await page.locator('.alert-success').first().waitFor({ timeout: 15000 }); ok('a review is accepted'); }

  set('captcha_turnstile_hcaptcha_service', 'hcaptcha'); set('captcha_turnstile_hcaptcha_key', '10000000-ffff-ffff-ffff-000000000001'); set('captcha_turnstile_hcaptcha_secret', '0x0000000000000000000000000000000000000000');
  await visitor(); await page.route('https://js.hcaptcha.com/**', (r) => { const call = new URL(r.request().url()).searchParams.get('onload'); return r.fulfill({ contentType: 'text/javascript', body: `window.hcaptcha={render:(e,o)=>{e.innerHTML='<textarea name="h-captcha-response" hidden></textarea>';e.firstChild.value='10000000-aaaa-bbbb-cccc-000000000001';window.seen=o}};${call}()` }); });
  await page.goto(U + 'index.php?route=information/contact'); await solved('h-captcha-response'); assert.deepEqual(await page.evaluate(() => [window.seen.hl, window.seen.sitekey]), ['en', '10000000-ffff-ffff-ffff-000000000001']);
  await page.fill('#input-name', 'Sara Ali'); await page.fill('#input-email', 'sara@example.com'); await page.fill('#input-enquiry', 'Do you deliver to Alexandria?'); await send();
  await page.waitForURL(/success/, { timeout: 20000 }); ok('hCaptcha: a message is sent');

  const cap = async (path, body, headers = {}) => (await fetch('http://127.0.0.1:3000' + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })).json();
  const session = await cap('/auth/login', { admin_key: process.env.CAP_ADMIN_KEY });
  const made = await cap('/server/keys', { name: 'shop' }, { authorization: 'Bearer ' + btoa(JSON.stringify({ token: session.session_token, hash: session.hashed_token })) });
  // Saved through the settings page this time, because Cap's short site key and its address have rules of their own.
  page = await owner.newPage(); await go(four ? 'extension/turnstile_hcaptcha/captcha/turnstile_hcaptcha' : 'extension/captcha/turnstile_hcaptcha');
  await page.selectOption('#input-service', 'cap'); await page.fill('#input-server', 'http://cap.test:3000/'); await page.fill(field('key'), made.siteKey); await page.fill(field('secret'), made.secretKey);
  await save(); await page.locator('.alert-success').first().waitFor(); assert.equal(sql("SELECT value FROM oc_setting WHERE `key`='captcha_turnstile_hcaptcha_service'"), 'cap');
  const write = async (tick) => {
    await visitor(); await page.goto(U + 'index.php?route=information/contact'); await page.locator('cap-widget').waitFor(); await page.waitForFunction(() => customElements.get('cap-widget'));
    if (tick) { await page.locator('cap-widget').click(); await solved('cap-token'); await page.waitForTimeout(700); await page.locator('cap-widget').scrollIntoViewIfNeeded(); await shot(page, 'cap-contact'); }
    await page.fill('#input-name', 'Sara Ali'); await page.fill('#input-email', 'sara@example.com'); await page.fill('#input-enquiry', 'Do you deliver to Alexandria?'); await send();
  };
  await write(false); await said('The check is not complete');
  await write(true); await page.waitForURL(/success/, { timeout: 20000 });
  set('captcha_turnstile_hcaptcha_secret', 'sk-this-is-not-the-secret-of-this-key'); await write(true); await said('The check is not complete'); ok('Cap on a server of its own: saved, a message is sent, no check or a wrong secret and it is not');
} catch (e) { await shot(page, 'failed'); console.log('FAILED', V, page.url().replace(/user_token=\w+/, '…'), String(e.message).slice(0, 400)); process.exitCode = 1; } finally { await browser.close(); }
