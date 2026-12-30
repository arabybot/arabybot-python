// Goes through a running shop as its owner and as a customer who buys as a guest.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const U = 'http://localhost:8080/', V = process.env.SHOP, shots = process.argv[2];
const sql = (q) => execFileSync('docker', ['exec', 'db', 'mariadb', '--default-character-set=utf8mb4', '-uroot', '-ppass', '-N', '-e', q, 'prestashop'], { encoding: 'utf8' }).trim();
const mode = (m) => writeFileSync(process.env.CALLS + '/mode', m), calls = () => { try { return readFileSync(process.env.CALLS + '/log.jsonl', 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
const until = async (what, test) => { for (let i = 0; i < 160; i++) { if (await test()) return; await new Promise((r) => setTimeout(r, 250)); } throw new Error('never: ' + what + ' | calls ' + JSON.stringify(calls().slice(-3)) + ' | queue ' + sql('SELECT reference,status,attempts,reason FROM ps_arabybotwhatsapp')); };
const queue = (where) => sql(`SELECT status FROM ps_arabybotwhatsapp WHERE ${where} ORDER BY id_message DESC LIMIT 1`);
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const ok = (what) => console.log(`ok ${V}: ${what}`);
let page, step = 'start';
const errors = [];
const watch = (p) => p.on('pageerror', (e) => { if (/abwa|arabybot/i.test(e.stack || '')) errors.push(e.message); });
const shot = async (name, whole = false) => { if (shots) await page.screenshot({ path: `${shots}/${V}-${name}.png`, fullPage: whole }).catch(() => {}); };
try {
  // The owner installs it
  step = 'sign in';
  const owner = await browser.newContext({ viewport: { width: 1360, height: 950 } }); page = await owner.newPage(); watch(page);
  await page.goto(U + 'backoffice/', { timeout: 120000 }); await page.locator('input[type=email]:visible, #email:visible').first().fill('owner@example.com'); await page.locator('input[type=password]:visible').first().fill('Prestashop-demo-1'); await page.locator('button[type=submit]:visible').first().click();
  await page.waitForURL((u) => !/AdminLogin|\/login/.test(String(u)), { timeout: 120000 }); await page.waitForLoadState();
  step = 'module manager';
  const manager = page.locator('a[href*="modules/manage"], a[href*="AdminModulesManage"], a[href*="AdminModulesSf"]').first(); await page.goto(new URL(await manager.getAttribute('href'), page.url()).href, { timeout: 120000 }); await page.waitForTimeout(1500);
  await page.evaluate(() => document.querySelectorAll('.onboarding, .modal.show .close, [data-dismiss=modal]').forEach((e) => { if (e.matches('.close')) e.click(); }));
  await page.locator('#page-header-desc-configuration-add_module').click(); await page.waitForTimeout(1200);
  step = 'upload'; await page.locator('input.dz-hidden-input').first().setInputFiles(fileURLToPath(new URL('../dist/arabybotwhatsapp.zip', import.meta.url)));
  await until('the module is installed', () => sql("SELECT COUNT(*) FROM ps_module WHERE name='arabybotwhatsapp' AND active=1") === '1'); const configure = page.locator('.module-import-success-configure, a.btn:has-text("Configure")').first();
  await until('its two hooks', () => sql("SELECT COUNT(*) FROM ps_hook_module hm JOIN ps_module m USING(id_module) JOIN ps_hook h USING(id_hook) WHERE m.name='arabybotwhatsapp' AND h.name IN ('actionOrderHistoryAddAfter','actionObjectOrderCarrierUpdateAfter')") === '2'); ok('uploaded and installed in the Module Manager');

  // and connects it
  step = 'settings'; await configure.waitFor({ timeout: 60000 }); await configure.click(); await page.waitForSelector('#abwa #key', { timeout: 60000 }); const settings = page.url();
  const go = async () => { await page.goto(settings, { timeout: 60000 }); await page.waitForSelector('#abwa #key'); };
  assert.equal(await page.getByText('optional in your store').count(), 1);
  const wait = async (text) => page.locator('#abwa .say').filter({ hasText: text }).first().waitFor({ timeout: 20000 });
  const press = (name) => page.locator('#abwa').getByRole('button', { name }).first().click();
  await page.fill('#abwa #key', 'a key'); await page.click('#abwa-save'); await wait('A send key starts with abk_');
  await page.fill('#abwa #key', 'abk_not_the_right_one'); await press('Check the connection'); await wait('The send key is not right.');
  await page.fill('#abwa #key', 'abk_for_the_trial'); await press('Check the connection'); await wait('Nile Linen');
  assert.equal(await page.inputValue('#t-order-en'), 'prestashop_order|en'); assert.equal(await page.inputValue('#t-order-ar'), 'prestashop_order|ar'); assert.equal(await page.locator('#t-order-en option[value="with_picture|en"]').count(), 0);
  assert.equal(await page.locator('[data-kind=order] .places select').count(), 5); ok('connected, and the ready templates are chosen by themselves');
  for (const k of ['order', 'status', 'tracking', 'owner']) await page.check('#on-' + k);
  await page.click('#abwa-save'); await wait('Write your number first.');
  await page.fill('#owners', '+33 6 55 50 00 01, 212 655 000 002'); await page.selectOption('#t-tracking-ar', ''); await page.check('#abwa #status'); await page.click('#abwa-save'); await wait('Saved.');
  assert.equal(sql("SELECT value FROM ps_configuration WHERE name='ABWA_OWNERS'"), '33655500001, 212655000002'); assert.ok(!(await page.content()).includes('abk_for_the_trial'));
  await go(); await wait('Nile Linen'); assert.equal(await page.inputValue('#abwa #key'), ''); assert.equal(await page.isChecked('#on-owner'), true); assert.equal(await page.inputValue('#owners'), '33655500001, 212655000002'); ok('saved; the key is never written back into the page');
  const cron = (await page.locator('#abwa .addr').textContent()).trim();
  if (shots) {
    await page.locator('[data-kind=order] summary').first().click(); await page.waitForTimeout(300); await shot('settings', true); await shot('doc-en');
    const arabic = sql("SELECT id_lang FROM ps_lang WHERE iso_code='ar'");
    if (arabic) { sql(`UPDATE ps_employee SET id_lang=${arabic}`); await go(); await page.locator('#abwa .say').first().waitFor(); await page.locator('[data-kind=order] summary').first().click(); await page.waitForTimeout(300); await shot('doc-ar'); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400); await shot('phone-ar', true); await page.setViewportSize({ width: 1360, height: 950 }); sql("UPDATE ps_employee SET id_lang=(SELECT id_lang FROM ps_lang WHERE iso_code='en')"); await go(); await wait('Nile Linen'); }
  }
  assert.equal(await page.locator('#abwa').getByText('object Object').count(), 0);
  step = 'test message'; await page.locator('[data-kind=order] summary').last().click(); await page.fill('#to-order', '+33 6 55 50 00 01'); await page.locator('[data-kind=order] details').last().locator('button').click(); await page.locator('[data-kind=order] .say').filter({ hasText: 'Sent on WhatsApp' }).waitFor();
  assert.deepEqual(calls().pop().variables.slice(0, 2), ['Sara Ali', 'XKBKNABJK']); assert.match(calls().pop().reference, /^test-/); ok('a test message');
  const stranger = await fetch(settings + (settings.includes('?') ? '&' : '?') + 'abwa=log', { method: 'POST', body: '{}', redirect: 'manual' }); assert.ok(!(await stranger.text()).includes('"log"')); ok('nobody reads the log without signing in');

  // A customer buys as a guest
  let n = 0;
  const buy = async (phone) => {
    n++; step = 'purchase ' + n; page = await (await browser.newContext({ viewport: { width: 1280, height: 950 } })).newPage(); const press = async (s) => { await page.locator(s + ':visible').first().click({ timeout: 20000 }); };
    await page.goto(U + 'index.php?controller=product&id_product=8', { timeout: 60000 }); await press('[data-button-action="add-to-cart"]'); await page.locator('#blockcart-modal, .cart-products-count, .header-block__badge').first().waitFor({ timeout: 20000 }); await page.waitForTimeout(1500);
    await page.goto(U + 'index.php?controller=order'); const me = '#checkout-personal-information-step ';
    await page.locator('#customer-form [name=firstname]:visible, ' + me + '[name=firstname]:visible').first().fill('Mona'); await page.locator(me + '[name=lastname]:visible').first().fill("O'Hara"); await page.locator(me + '[name=email]:visible').first().fill(`g${n}@example.com`);
    for (const box of await page.locator(me + 'input[type=checkbox][required]').all()) await box.check({ force: true }); await press(me + 'button[name=continue]');
    const at = '#checkout-addresses-step '; await page.locator(at + '[name=address1]:visible').first().fill('12 rue de Rivoli'); await page.locator(at + '[name=postcode]:visible').first().fill('75001'); await page.locator(at + '[name=city]:visible').first().fill('Paris'); if (phone) await page.locator(at + '[name=phone]:visible').first().fill(phone);
    await press('button[name=confirm-addresses]'); await press('button[name=confirmDeliveryOption]');
    step = 'payment ' + n; await page.locator('#checkout-payment-step input[type=radio][name=payment-option]').first().check({ force: true }); await page.locator('input[name="conditions_to_approve[terms-and-conditions]"]').check({ force: true }).catch(() => {}); await page.waitForTimeout(600);
    const before = Date.now(); await press('#payment-confirmation button'); await page.waitForURL(/order-confirmation|controller=order-confirmation/, { timeout: 40000 });
    return [Number(sql('SELECT MAX(id_order) FROM ps_orders')), Date.now() - before];
  };
  let from = calls().length; const [id] = await buy('06 12 34 56 78');
  await until('three messages for the order', () => calls().length >= from + 3); const got = calls().slice(from), mine = got.find((c) => c.template === 'prestashop_order'), reference = sql(`SELECT reference FROM ps_orders WHERE id_order=${id}`);
  assert.equal(got.length, 3); assert.equal(mine.to, '33612345678'); assert.equal(mine.language, 'en'); assert.equal(mine.variables[0], "Mona O'Hara"); assert.equal(mine.variables[1], reference); assert.equal(mine.variables[2], sql("SELECT value FROM ps_configuration WHERE name='PS_SHOP_NAME'")); assert.match(mine.variables[3], /^€\d+\.\d\d$|^\d+[.,]\d\d €$/); assert.ok(mine.variables[4].length > 3); assert.match(mine.reference, new RegExp(`^[0-9a-f]{8}-order-${id}-\\d+$`));
  const own = got.filter((c) => c.template === 'prestashop_new_order'); assert.deepEqual(own.map((c) => c.to).sort(), ['212655000002', '33655500001']); assert.match(own[0].variables[4], /mug|cushion/i); assert.equal(new Set(got.map((c) => c.reference)).size, 3);
  await until('sent in the log', () => sql("SELECT COUNT(*) FROM ps_arabybotwhatsapp WHERE status='sent'") === '3'); ok('a guest orders: one message to the customer, one to each of the owner\'s numbers'); console.log(JSON.stringify(mine), JSON.stringify(own[0]));

  // The owner moves the order on
  step = 'order page'; page = await owner.newPage(); watch(page); await go(); await wait('Nile Linen'); const link = new URL(await page.locator('#abwa table a').first().getAttribute('href'), page.url()).href, order = (o) => link.replace(/orders\/\d+/, 'orders/' + o);
  const state = (name) => Number(sql(`SELECT id_order_state FROM ps_order_state_lang l JOIN ps_lang USING(id_lang) WHERE iso_code='en' AND l.name='${name}' LIMIT 1`));
  const move = async (o, name) => { step = 'status ' + name; await page.goto(order(o), { timeout: 60000 }); const lines = sql(`SELECT COUNT(*) FROM ps_order_history WHERE id_order=${o}`); await page.locator('#update_order_status_action_input').first().selectOption(String(state(name)), { force: true }); await page.locator('#update_order_status_action_btn').first().click(); await until('a new line in the history', () => sql(`SELECT COUNT(*) FROM ps_order_history WHERE id_order=${o}`) !== lines); await page.waitForLoadState(); await page.waitForTimeout(900); };
  from = calls().length; await move(id, 'Processing in progress'); await until('the status message', () => calls().length === from + 1); assert.deepEqual([calls().pop().template, calls().pop().variables[3]], ['prestashop_status', 'Processing in progress']);
  await move(id, 'Delivered'); assert.equal(calls().length, from + 1); ok('a new status is told; one that PrestaShop writes no email for is not');
  const track = async (number) => { step = 'tracking number'; await page.goto(order(id)); await page.locator('#orderShippingTab, a[href="#orderShippingTabContent"]').first().click(); await page.locator('.js-update-shipping-btn').first().click(); await page.locator('#update_order_shipping_tracking_number').waitFor(); await page.waitForTimeout(500); await page.fill('#update_order_shipping_tracking_number', number); await page.locator('#updateOrderShippingModal button[type=submit], form[name=update_order_shipping] button[type=submit]').first().click(); await until('the number is saved', () => sql(`SELECT tracking_number FROM ps_order_carrier WHERE id_order=${id}`) === number); await page.waitForTimeout(900); };
  await track('LP123456789FR'); await until('the tracking message', () => calls().length === from + 2); assert.deepEqual([calls().pop().template, calls().pop().variables[4]], ['prestashop_tracking', 'LP123456789FR']); assert.ok(calls().pop().variables[3].length > 1);
  await track('LP123456789FR'); assert.equal(calls().length, from + 2); ok('the tracking number goes out once, with the carrier\'s name'); console.log(JSON.stringify(calls().pop()));
  const arabic = sql("SELECT id_lang FROM ps_lang WHERE iso_code='ar'"); assert.ok(arabic, 'the Arabic language pack'); sql(`UPDATE ps_orders SET id_lang=${arabic} WHERE id_order=${id}`);
  await move(id, 'Shipped'); await until('the Arabic one', () => calls().length === from + 3); assert.equal(calls().pop().language, 'ar'); assert.equal(calls().pop().variables[3], sql(`SELECT name FROM ps_order_state_lang WHERE id_lang=${arabic} AND id_order_state=${state('Shipped')}`)); ok('an Arabic order gets the Arabic template and the status in Arabic: ' + calls().pop().variables[3]);

  // ArabyBot is slow, down, or says no
  const knock = async (t) => { const r = await fetch(cron.replace(/token=[^&]*/, 'token=' + t)); return [r.status, await r.text()]; }, secret = new URL(cron).searchParams.get('token');
  mode('slow'); from = calls().length; const [slow, took] = await buy('+212 6 55 12 34 56'); await until('the first one', () => calls().length > from); assert.equal(calls()[from].to, '212655123456');
  if (process.env.FPM) { assert.ok(took < 6000, 'the customer waited ' + took + ' ms'); await until('all three', () => sql(`SELECT COUNT(*) FROM ps_arabybotwhatsapp WHERE id_order=${slow} AND status='sent'`) === '3'); mode(''); }
  else { assert.ok(took < 14000, 'the customer waited ' + took + ' ms'); mode(''); await until('the first was sent', () => queue(`id_order=${slow} AND kind='order'`) === 'sent'); assert.deepEqual(await knock(secret), [200, 'Sent: 2']); }
  ok(`ArabyBot needs 6 s for each message: the order page opened after ${(took / 1000).toFixed(1)} s and all three messages left`);
  mode('down'); const [down] = await buy('0612345679'); await until('the first try', () => sql(`SELECT CONCAT(status, attempts) FROM ps_arabybotwhatsapp WHERE id_order=${down} AND kind='order'`) === 'waiting1');
  assert.equal((await knock('wrong'))[0], 403); assert.equal((await knock(''))[0], 403); mode(''); sql('UPDATE ps_arabybotwhatsapp SET next_at=NOW()'); assert.deepEqual(await knock(secret), [200, 'Sent: 3']); assert.equal(queue(`id_order=${down} AND kind='order'`), 'sent'); assert.deepEqual(await knock(secret), [200, 'Sent: 0']);
  const tries = calls().filter((c) => c.reference.includes(`-order-${down}-`)); assert.equal(tries.length, 2); assert.equal(new Set(tries.map((c) => c.reference)).size, 1); ok('ArabyBot down: the order goes through, the message waits, and the scheduled address sends it once, with the same reference');
  mode('refuse'); const [no] = await buy('0612345670'); await until('refused', () => queue(`id_order=${no} AND kind='order'`) === 'failed'); mode('');
  const [without] = await buy(''); await until('skipped', () => queue(`id_order=${without} AND kind='order'`) === 'skipped'); ok('refused for good, and a customer without a number: written down, not repeated');

  step = 'log'; page = await owner.newPage(); watch(page); await go(); await wait('Nile Linen'); assert.equal(await page.getByText('No valid phone number in the order').count(), 1); assert.equal(await page.getByText('The number is not on WhatsApp.').count(), 3); if (shots) { await page.locator('#abwa table').scrollIntoViewIfNeeded(); await shot('log'); }
  step = 'uninstall'; const left = execFileSync('docker', ['exec', '-u', 'www-data', 'web', 'php', '-d', 'memory_limit=1G', 'bin/console', 'prestashop:module', 'uninstall', 'arabybotwhatsapp'], { encoding: 'utf8' });
  assert.equal(sql("SHOW TABLES LIKE 'ps_arabybotwhatsapp'"), '', left); assert.equal(sql("SELECT COUNT(*) FROM ps_configuration WHERE name LIKE 'ABWA%'"), '0'); assert.equal(sql("SELECT COUNT(*) FROM ps_hook_module hm JOIN ps_module m USING(id_module) WHERE m.name='arabybotwhatsapp'"), '0');
  from = calls().length; await buy('0612345671'); assert.equal(calls().length, from); ok('uninstalled: nothing of it is left and the shop sells as before');
  assert.deepEqual(errors, []);
} catch (e) { await shot('failed'); console.log('FAILED', V, 'at', step, page ? page.url().replace(/_?token=[\w-]+/g, '…') : '', String(e.message).slice(0, 900), String(e.stack).split('\n').filter((l) => l.includes('store.mjs'))[0]); process.exitCode = 1; } finally { await browser.close(); }
