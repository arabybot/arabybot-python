import { start, newFile, install, open, shot, log, frame, save } from "./lib.mjs";
const s = await start(); const p = s.page;
await newFile(s, "Chat screens");
await install(s, "http://localhost:4400/a/public/manifest.json", "a");
await open(s, "Chat Message Templates"); await p.waitForTimeout(1500);
let f = frame(s, "/a/public/index.html"); log("frame", f?.url());
await shot(s, "a1-open"); log("under", await p.evaluate(() => { const e = document.elementFromPoint(1100, 820); return e.tagName + " " + e.className + " " + (e.id || ""); }));
const status = async (k) => log(k, "|", await f.locator("#status").textContent());
await status("start");
await f.locator("#place").click(); await p.waitForTimeout(6000); await status("placed");
await shot(s, "a2-order");
await f.locator("#lang").click(); await p.waitForTimeout(300);
await f.locator("#start").selectOption("visit");
await f.locator('input[name=as][value=screen]').check({ force: true });
await shot(s, "a3-ar-panel");
await f.locator("#place").click(); await p.waitForTimeout(8000); await status("placed ar");
await shot(s, "a4-ar-screen");
await f.locator("#start").selectOption("offer"); await f.locator('input[name=look][value=dark]').check({ force: true });
await f.locator("#place").click(); await p.waitForTimeout(8000); await status("dark");
await shot(s, "a5-ar-dark");
// update it: more text, one more button
await f.locator("#body").fill("مرحبًا {{1}}، وصلت مجموعة الشتاء: *خصم 25%* على المعاطف والأحذية و~الحقائب~ حتى {{2}}.\n\nالتوصيل علينا.");
await f.locator("#addButton").click(); await f.locator("#button-1").fill("فروعنا");
await f.locator("#place").click(); await p.waitForTimeout(8000); await status("updated");
await p.keyboard.press("Shift+1"); await p.waitForTimeout(1500); await shot(s, "a6-updated");
// what the canvas holds, read back by another plugin
await install(s, "http://localhost:4400/harness/tree/manifest.json", "tree"); await open(s, "Tree"); await p.waitForTimeout(3000); await shot(s, "a7-tree");
await s.browser.close();
