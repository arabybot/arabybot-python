// Goes through a running store as its owner and as a customer who buys as a guest.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const U = 'http://localhost:8080/', V = process.env.OC, four = V.startsWith('4'), file = four ? 'arabybot_whatsapp.ocmod.zip' : 'arabybot_whatsapp-opencart3.ocmod.zip', shots = process.argv[2];
const route = four ? 'extension/arabybot_whatsapp/module/arabybot_whatsapp' : 'extension/module/arabybot_whatsapp';
const sql = (q) => execFileSync('docker', ['exec', 'db', 'mariadb', '--default-character-set=utf8mb4', '-uroot', '-ppass', '-N', '-e', q, 'opencart'], { encoding: 'utf8' }).trim();
const config = (key, value) => { sql(`DELETE FROM oc_setting WHERE store_id=0 AND \`key\`='${key}'`); sql(`INSERT INTO oc_setting SET store_id=0, code='config', \`key\`='${key}', value='${value}', serialized=0`); };
const mode = (m) => writeFileSync(process.env.CALLS + '/mode', m), calls = () => { try { return readFileSync(process.env.CALLS + '/log.jsonl', 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
const until = async (what, test) => { for (let i = 0; i < 120; i++) { if (await test()) return; await new Promise((r) => setTimeout(r, 250)); } throw new Error('never: ' + what + ' | calls ' + JSON.stringify(calls().slice(-3)) + ' | queue ' + sql('SELECT reference,status,attempts,reason FROM oc_arabybot_whatsapp')); };
const queue = (where) => sql(`SELECT status FROM oc_arabybot_whatsapp WHERE ${where} ORDER BY message_id DESC LIMIT 1`);
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const ok = (what) => console.log(`ok ${V}: ${what}`);
let page, token;
const errors = [];
const watch = (p) => p.on('pageerror', (e) => { if (/abwa|arabybot/i.test(e.stack || '')) errors.push(e.message); });
const go = (r, more = '') => page.goto(`${U}admin/index.php?route=${r}&user_token=${token}${more}`);
const shot = async (name, whole = false) => { if (shots) await page.screenshot({ path: `${shots}/${V}-${name}.png`, fullPage: whole }); };
try {
  // The owner installs it
  const owner = await browser.newContext({ viewport: { width: 1280, height: 900 } }); page = await owner.newPage(); watch(page);
  await page.goto(U + 'admin/'); await page.fill('#input-username', 'admin'); await page.fill('#input-password', 'admin1234'); await page.click('button[type=submit]'); await page.waitForURL(/user_token=/); token = new URL(page.url()).searchParams.get('user_token');
  await go('marketplace/installer'); const choose = page.waitForEvent('filechooser'); await page.click('#button-upload');
  await (await choose).setFiles(fileURLToPath(new URL(`../dist/${file}`, import.meta.url)));
  if (four) { await page.locator('tr', { hasText: 'ArabyBot WhatsApp' }).locator('a.btn-success').click({ timeout: 20000 }); await page.locator('.alert-success').first().waitFor(); await page.waitForTimeout(2500); }
  else await page.locator('#history', { hasText: file }).waitFor({ timeout: 20000 });
  await go('marketplace/extension', '&type=module'); const row = page.locator('#extension tr', { hasText: 'ArabyBot WhatsApp' });
  await row.locator('a.btn-success').click(); await row.locator('a.btn-primary').first().waitFor(); assert.equal(sql("SELECT COUNT(*) FROM oc_event WHERE code='arabybot_whatsapp' AND status=1"), '1'); ok('uploaded and installed from the admin');

  // and connects it
  config('config_country_id', '63'); if (four) config('config_telephone_display', '0');
  sql("INSERT INTO oc_language (name, code, locale, sort_order, status) SELECT 'العربية', 'ar', 'ar,ar_EG', 2, 1"); const arabic = sql("SELECT language_id FROM oc_language WHERE code='ar'");
  sql(`INSERT INTO oc_order_status (order_status_id, language_id, name) VALUES (3, ${arabic}, 'تم الشحن')`);
  await go(route); await page.waitForSelector('#key'); assert.equal(await page.getByText('does not ask for a phone number').count(), four ? 1 : 0);
  if (four) { config('config_telephone_display', '1'); config('config_telephone_required', '1'); await go(route); await page.waitForSelector('#key'); }
  const wait = async (text) => page.locator('#abwa .say').filter({ hasText: text }).first().waitFor({ timeout: 15000 });
  await page.fill('#key', 'a key'); await page.click('#abwa-save'); await wait('A send key starts with abk_');
  await page.fill('#key', 'abk_not_the_right_one'); await page.getByRole('button', { name: 'Check the connection' }).click(); await wait('The send key is not right.');
  await page.fill('#key', 'abk_for_the_trial'); await page.getByRole('button', { name: 'Check the connection' }).click(); await wait('Nile Linen');
  assert.equal(await page.inputValue('#t-order-en-gb'), 'opencart_order|en'); assert.equal(await page.inputValue('#t-order-ar'), 'opencart_order|ar'); assert.equal(await page.locator('#t-order-en-gb option[value="with_picture|en"]').count(), 0);
  assert.equal(await page.locator('[data-kind=order] .places select').count(), 5); ok('connected, and the ready templates are chosen by themselves');
  for (const k of ['order', 'status', 'note', 'owner']) await page.check('#on-' + k);
  await page.click('#abwa-save'); await wait('Write your number first.');
  await page.fill('#owners', '+20 100 555 0001, 966 55 000 0002'); await page.selectOption('#t-note-ar', ''); await page.check('#status'); await page.click('#abwa-save'); await wait('Saved.');
  assert.equal(sql("SELECT value FROM oc_setting WHERE `key`='module_arabybot_whatsapp_owners'"), '201005550001, 966550000002'); assert.ok(!(await page.content()).includes('abk_for_the_trial')); ok('saved; the key is never written back into the page');
  await go(route); await wait('Nile Linen'); assert.equal(await page.inputValue('#key'), ''); assert.equal(await page.isChecked('#on-owner'), true); assert.equal(await page.inputValue('#owners'), '201005550001, 966550000002');
  if (shots) {
    await page.locator('[data-kind=order] summary').first().click(); await page.waitForTimeout(300); await shot('settings', true); await page.setViewportSize({ width: 1180, height: 1080 }); await shot('doc-en');
    execFileSync('docker', ['exec', 'web', 'sh', '-c', `cd admin/language && mkdir -p ar && for f in en-gb/default.php en-gb/en-gb.php; do [ -f $f ] && sed "s/\\(\\['code'\\] *= *'\\)[a-z-]*/\\1ar/; s/'ltr'/'rtl'/" $f > ar/$(basename $f | sed s/en-gb/ar/); done; true`]);
    config(four ? 'config_language_admin' : 'config_admin_language', 'ar'); await go(route); await wait('Nile Linen'); await page.locator('[data-kind=order] summary').first().click(); await page.waitForTimeout(300); await shot('doc-ar'); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300); await shot('phone-ar', true); await page.setViewportSize({ width: 1280, height: 900 });
    config(four ? 'config_language_admin' : 'config_admin_language', 'en-gb'); await go(route); await wait('Nile Linen'); await page.locator('[data-kind=order] summary').first().click();
  }
  assert.equal(await page.getByText('object Object').count(), 0);
  await page.locator('[data-kind=order] summary').last().click(); await page.fill('#to-order', '+20 100 555 0001'); await page.locator('[data-kind=order] details').last().locator('button').click(); await page.locator('[data-kind=order] .say').filter({ hasText: 'Sent on WhatsApp' }).waitFor();
  assert.deepEqual(calls().pop().variables.slice(0, 2), ['Sara Ali', '1048']); assert.match(calls().pop().reference, /^test-/); ok('a test message');

  // A customer buys as a guest
  let n = 0;
  const buy = async (phone) => {
    n++; page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
    await page.goto(U + 'index.php?route=product/product&product_id=40'); await page.click('#button-cart'); await page.locator('.alert-success').first().waitFor({ timeout: 15000 });
    await page.goto(U + 'index.php?route=checkout/checkout'); await page.waitForTimeout(1200);
    if (four) {
      await page.check('#input-guest'); await page.fill('#input-firstname', 'منى'); await page.fill('#input-lastname', 'O\'Hara & Co'); await page.fill('#input-email', `g${n}@example.com`); await page.fill('#input-telephone', phone);
      await page.fill('#input-shipping-address-1', '12 Tahrir St'); await page.fill('#input-shipping-city', 'Cairo'); await page.fill('#input-shipping-postcode', '11511'); await page.selectOption('#input-shipping-country', '63'); await page.waitForTimeout(1200);
      await page.waitForFunction(() => document.querySelectorAll('#input-shipping-zone option').length > 5); await page.locator('#input-shipping-zone').selectOption({ index: 3 });
      await page.waitForTimeout(400); await page.click('#button-register'); await page.locator('.alert-success').first().waitFor({ timeout: 15000 }); await page.waitForTimeout(700);
      await page.click('#button-shipping-methods'); await page.locator('#modal-shipping input[type=radio]').first().check(); await page.click('#button-shipping-method'); await page.waitForTimeout(1200);
      await page.click('#button-payment-methods'); await page.locator('#modal-payment input[type=radio]').first().check(); await page.click('#button-payment-method'); await page.waitForTimeout(1200);
      await page.locator('#input-checkout-agree').check({ timeout: 1500 }).catch(() => {});
    } else {
      await page.check('[name=account][value=guest]'); await page.click('#button-account'); await page.waitForSelector('#input-payment-firstname'); await page.waitForTimeout(700);
      await page.fill('#input-payment-firstname', 'منى'); await page.fill('#input-payment-lastname', 'O\'Hara & Co'); await page.fill('#input-payment-email', `g${n}@example.com`); await page.fill('#input-payment-telephone', phone);
      await page.fill('#input-payment-address-1', '12 Tahrir St'); await page.fill('#input-payment-city', 'Cairo'); await page.fill('#input-payment-postcode', '11511'); await page.selectOption('#input-payment-country', '63'); await page.waitForTimeout(1200);
      await page.waitForFunction(() => document.querySelectorAll('#input-payment-zone option').length > 5); await page.locator('#input-payment-zone').selectOption({ index: 3 }); await page.waitForTimeout(400);
      await page.click('#button-guest'); await page.locator('#button-shipping-method').waitFor(); await page.waitForTimeout(700); await page.click('#button-shipping-method'); await page.locator('#collapse-payment-method [name=agree]').waitFor(); await page.waitForTimeout(700); await page.locator('#collapse-payment-method [name=agree]').check(); await page.click('#button-payment-method');
    }
    const before = Date.now(); await page.click('#button-confirm', { timeout: 15000 }); await page.waitForURL(/checkout\/success/, { timeout: 25000 }); const took = Date.now() - before;
    return [Number(sql('SELECT MAX(order_id) FROM oc_order WHERE order_status_id > 0')), took];
  };
  let from = calls().length; const [id] = await buy('0100 123 4567');
  await until('three messages for the order', () => calls().length >= from + 3); const got = calls().slice(from), mine = got.find((c) => c.template === 'opencart_order');
  assert.equal(got.length, 3); assert.equal(mine.to, '201001234567'); assert.equal(mine.language, 'en'); assert.equal(mine.variables[0], "منى O'Hara & Co"); assert.equal(mine.variables[1], String(id)); assert.equal(mine.variables[2], 'Your Store'); assert.match(mine.variables[3], /^\$\d/); assert.equal(mine.variables[4], 'Cash On Delivery'); assert.match(mine.reference, new RegExp(`^[0-9a-f]{8}-order-${id}-\\d+$`));
  const own = got.filter((c) => c.template === 'opencart_new_order'); assert.deepEqual(own.map((c) => c.to).sort(), ['201005550001', '966550000002']); assert.equal(own[0].variables[4], 'iPhone'); assert.equal(new Set(got.map((c) => c.reference)).size, 3);
  await until('sent in the log', () => sql("SELECT COUNT(*) FROM oc_arabybot_whatsapp WHERE status='sent'") === '3'); ok('a guest orders: one message to the customer, one to each of the owner\'s numbers');
  if (shots) console.log(JSON.stringify(mine), JSON.stringify(own[0]));

  // The owner moves the order on
  const move = async (order, status, comment, tell) => {
    page = await owner.newPage(); watch(page); await go(`sale/order${four ? '.' : '/'}info`, '&order_id=' + order); if (!four) await page.locator('a[href="#tab-history"]').click();
    const f = four ? '#form-history ' : '#tab-history '; await page.selectOption(f + '#input-order-status', String(status)); await page.setChecked(f + '#input-notify', tell); await page.fill(f + 'textarea[name=comment]', comment); const rows = sql(`SELECT COUNT(*) FROM oc_order_history WHERE order_id=${order}`);
    await page.click('#button-history'); await until('a new line in the history', () => sql(`SELECT COUNT(*) FROM oc_order_history WHERE order_id=${order}`) !== rows); await page.waitForTimeout(800);
  };
  from = calls().length; await move(id, 2, '', false); assert.equal(calls().length, from); ok('"Notify Customer" not ticked: nothing goes out');
  await move(id, 3, '', true); await until('the status message', () => calls().length === from + 1); assert.deepEqual([calls().pop().template, calls().pop().variables[3]], ['opencart_status', 'Shipped']);
  await move(id, 3, 'Tracking number <b>778</b>\n1234', true); await until('the note', () => calls().length === from + 2); assert.deepEqual([calls().pop().template, calls().pop().variables[4]], ['opencart_note', 'Tracking number 778 1234']);
  await move(id, 3, '', true); assert.equal(calls().length, from + 2); ok('a new status, a note with a tracking number, and nothing for the same status again');
  sql(`UPDATE oc_order SET language_id=${arabic} WHERE order_id=${id}`); await move(id, 2, '', false); await move(id, 3, '', true); await until('the Arabic one', () => calls().length === from + 3); assert.deepEqual([calls().pop().language, calls().pop().variables[3]], ['ar', 'تم الشحن']); ok('an Arabic order gets the Arabic template and the status in Arabic');

  // ArabyBot is slow, down, or says no
  const cron = sql("SELECT value FROM oc_setting WHERE `key`='module_arabybot_whatsapp_cron'"), knock = (t) => fetch(`${U}index.php?route=${route}${four ? '.' : '/'}cron&token=${t}`);
  mode('slow'); from = calls().length; const [slow, took] = await buy('+966 55 123 4567'); assert.equal(calls()[from].to, '966551234567');
  if (process.env.FPM) { assert.ok(took < 5000, 'the customer waited ' + took + ' ms'); await until('all three', () => sql(`SELECT COUNT(*) FROM oc_arabybot_whatsapp WHERE order_id=${slow} AND status='sent'`) === '3'); mode(''); }
  else { assert.ok(took < 12000, 'the customer waited ' + took + ' ms'); mode(''); assert.equal(await (await knock(cron)).text(), 'sent 2'); }
  ok(`ArabyBot needs 6 s for each message: the order page opened after ${(took / 1000).toFixed(1)} s and all three messages left`);
  mode('down'); const [down] = await buy('01001234568'); await until('the first try', () => queue(`order_id=${down} AND kind='order'`) === 'waiting' && sql(`SELECT attempts FROM oc_arabybot_whatsapp WHERE order_id=${down} AND kind='order'`) === '1');
  assert.equal((await knock('wrong')).status, 403); assert.equal((await knock('')).status, 403); mode(''); sql('UPDATE oc_arabybot_whatsapp SET next_at=NOW()'); assert.equal(await (await knock(cron)).text(), 'sent 3'); assert.equal(queue(`order_id=${down} AND kind='order'`), 'sent'); assert.equal(await (await knock(cron)).text(), 'sent 0');
  const tries = calls().filter((c) => c.reference.includes(`-order-${down}-`)); assert.equal(tries.length, 2); assert.equal(new Set(tries.map((c) => c.reference)).size, 1); ok('ArabyBot down: the order goes through, the message waits, and the scheduled address sends it once, with the same reference');
  mode('refuse'); const [no] = await buy('01001234569'); await until('refused', () => queue(`order_id=${no} AND kind='order'`) === 'failed'); mode('');
  const [without] = await buy('123'); await until('skipped', () => queue(`order_id=${without} AND kind='order'`) === 'skipped'); ok('refused for good, and a number that is none: written down, not repeated');
  const odd = await fetch(`${U}index.php?route=${route}${four ? '.' : '/'}order`); assert.ok(odd.status < 500, 'status ' + odd.status);

  page = await owner.newPage(); watch(page); await go(route); await wait('Nile Linen'); assert.equal(await page.getByText('No valid phone number in the order').count(), 1); assert.equal(await page.getByText('The number is not on WhatsApp.').count(), 3); if (shots) { await page.locator('#abwa table').scrollIntoViewIfNeeded(); await shot('log'); }
  const rights = sql("SELECT REPLACE(permission, CHAR(92), '') FROM oc_user_group WHERE user_group_id=1"), give = (p) => sql(`UPDATE oc_user_group SET permission='${p}' WHERE user_group_id=1`), some = JSON.parse(rights); some.modify = some.modify.filter((r) => !r.includes('arabybot_whatsapp'));
  give(JSON.stringify(some)); await page.click('#abwa-save'); await wait('may not change this extension'); give(rights); ok('an admin without the right cannot save');

  await go('marketplace/extension', '&type=module'); page.on('dialog', (d) => d.accept()); await page.locator('#extension tr', { hasText: 'ArabyBot WhatsApp' }).locator('a.btn-danger').click(); await until('the table is gone', () => sql("SHOW TABLES LIKE 'oc_arabybot_whatsapp'") === ''); assert.equal(sql("SELECT COUNT(*) FROM oc_event WHERE code='arabybot_whatsapp'"), '0'); assert.equal(sql("SELECT COUNT(*) FROM oc_setting WHERE `key` LIKE 'module_arabybot_whatsapp%'"), '0');
  from = calls().length; await buy('01001234570'); assert.equal(calls().length, from); ok('uninstalled: nothing of it is left and the shop sells as before');
  assert.deepEqual(errors, []);
} catch (e) { await shot('failed'); console.log('FAILED', V, page.url().replace(/user_token=\w+/, '…'), String(e.message).slice(0, 700), String(e.stack).split('\n').filter((l) => l.includes('store.mjs'))[0]); process.exitCode = 1; } finally { await browser.close(); }
