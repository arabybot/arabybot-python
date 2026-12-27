import { chromium } from 'playwright';
import fs from 'fs';
const js = fs.readFileSync('arabizi/build/arabizi.js', 'utf8');
const T = JSON.parse(fs.readFileSync('cases.json', 'utf8'));
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1000, height: 700 } });
await p.route('https://test.local/**', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset=utf-8><textarea id=t style="width:900px;height:200px;font-size:24px"></textarea>' }));
await p.goto('https://test.local/');
await p.addScriptTag({ url: 'https://s.keyman.com/kmw/engine/18.0.255/keymanweb.js' });
await p.evaluate(async () => { await keyman.init({ attachType: 'auto' }); });
await p.route('**/arabizi.js', r => r.fulfill({ contentType: 'text/javascript', body: js }));
await p.evaluate(async () => { await keyman.addKeyboards({ id: 'arabizi', name: 'Arabizi', filename: 'https://test.local/arabizi.js', languages: { id: 'ar', name: 'Arabic' } }); });
await p.unroute('https://test.local/**').catch(() => {});
await p.click('#t'); await p.evaluate(async () => { await keyman.setActiveKeyboard('arabizi', 'ar'); });
await p.waitForTimeout(1500);
console.log('active', await p.evaluate(() => keyman.getActiveKeyboard()));
let bad = 0;
for (const [keys, want] of T) {
  await p.evaluate(() => { t.value = ''; keyman.resetContext(); }); await p.focus('#t');
  for (const k of keys.split(/(\{[^}]+\})/).filter(Boolean)) {
    if (k[0] === '{') await p.keyboard.press(k.slice(1, -1)); else await p.keyboard.type(k);
  }
  const got = await p.evaluate(() => t.value);
  if (got !== want) bad++;
  console.log(got === want ? 'ok  ' : 'BAD ', keys, '->', got, got === want ? '' : `(want ${want})`);
}
console.log(T.length, 'cases,', bad, 'bad');
await p.screenshot({ path: '../out/desk.png' });
const m = await b.newPage({ viewport: { width: 400, height: 800 }, isMobile: false, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Mobile Safari/537.36' });
await b.close();
const c2 = await chromium.launch(); const ctx = await c2.newContext({ viewport: { width: 400, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Mobile Safari/537.36' });
const q = await ctx.newPage();
await q.route('https://test.local/**', r => r.fulfill(r.request().url().endsWith('.js') ? { contentType: 'text/javascript', body: js } : { contentType: 'text/html', body: '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><textarea id=t style="width:95%;height:200px;font-size:24px"></textarea>' }));
await q.goto('https://test.local/');
await q.addScriptTag({ url: 'https://s.keyman.com/kmw/engine/18.0.255/keymanweb.js' });
await q.evaluate(async () => { await keyman.init({ attachType: 'auto' }); await keyman.addKeyboards({ id: 'arabizi', name: 'Arabizi', filename: 'https://test.local/arabizi.js', languages: { id: 'ar', name: 'Arabic' } }); });
await q.tap('#t'); await q.evaluate(async () => { await keyman.setActiveKeyboard('arabizi', 'ar'); }); await q.waitForTimeout(2500);
await q.screenshot({ path: '../out/phone.png' });
const tap = async id => { const e = await q.$(`[id="${id}"]`); if (!e) { console.log('no key', id); return; } const r = await e.boundingBox(); await q.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await q.waitForTimeout(250); };
console.log('phone keys', (await q.$$eval('.kmw-key', e => e.map(x => x.id))).slice(0, 60).join(' '));
for (const k of ['default-K_7', 'default-K_B', 'default-K_I', 'default-K_B', 'default-K_I']) await tap(k);
console.log('phone typed', await q.evaluate(() => t.value));
await tap('default-K_SHIFT'); await q.waitForTimeout(400); await q.screenshot({ path: '../out/phone-shift.png' }); await tap('shift-K_S'); await q.waitForTimeout(400);
console.log('phone shift typed', await q.evaluate(() => t.value));
await tap('default-K_NUMERALS'); await q.waitForTimeout(400); await q.screenshot({ path: '../out/phone-num.png' }); await tap('numeric-U_0033');
console.log('phone number typed', await q.evaluate(() => t.value));
await c2.close();
