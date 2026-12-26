// The pictures for the hub, taken from the program itself at twice the size
import { start, newFile, install, open, close, shot, log, frame } from "./lib.mjs";
const url = (p) => `http://localhost:4400/${p}/manifest.json`;
async function view(s, ...ms) { await install(s, url("harness/view"), "v"); await open(s, "View"); const f = frame(s, "/harness/view/index.html"); for (const m of ms) { await f.evaluate((x) => parent.postMessage(x, "*"), m); await s.page.waitForTimeout(700); } await close(s); }
const A = "/a/public/index.html", B = "/b/public/index.html";
{ // the message plugin, light, English, then a chat screen in Arabic
  const s = await start({ theme: "light", scale: 2, width: 1600, height: 850 }); const p = s.page; await newFile(s, "Order updates");
  await install(s, url("a/public"), "a"); await open(s, "Chat Message Templates"); let f = frame(s, A); await p.waitForTimeout(1000);
  await f.locator("#place").click(); await p.waitForTimeout(6000); await p.mouse.move(700, 800); await shot(s, "pa1"); await close(s); await p.mouse.click(400, 790);
  await view(s, { fit: 1.6 }); await shot(s, "pa1-close");
  await s.browser.close();
}
{
  const s = await start({ theme: "light", scale: 2, width: 1600, height: 850 }); const p = s.page; await newFile(s, "رسائل العيادة");
  await install(s, url("a/public"), "a"); await open(s, "Chat Message Templates"); const f = frame(s, A); await p.waitForTimeout(1000);
  await f.locator("#lang").click(); await f.locator("#start").selectOption("visit"); await f.locator("input[name=as][value=screen]").check({ force: true }); await f.locator("#place").click(); await p.waitForTimeout(8000);
  await f.locator("#body").scrollIntoViewIfNeeded(); await f.evaluate(() => scrollTo(0, 0)); await f.locator("form").evaluate((e) => { e.scrollTop = 0; for (const x of document.querySelectorAll("*")) x.scrollTop = 0; }); await p.mouse.move(700, 800); await shot(s, "pa2"); await close(s); await p.mouse.click(360, 790);
  await f.page; await s.browser.close();
}
{ // a dark Arabic offer, close, for the cover; and a draft with faults
  const s = await start({ theme: "light", scale: 2, width: 1600, height: 850 }); const p = s.page; await newFile(s, "Winter offer");
  await install(s, url("a/public"), "a"); await open(s, "Chat Message Templates"); const f = frame(s, A); await p.waitForTimeout(1000);
  await f.locator("#start").selectOption("offer"); await f.locator("#place").click(); await p.waitForTimeout(6000);
  await f.locator("#body").fill("{{1}}, our winter collection is here: *25% off* coats and shoes until {{3}}. See it at bit.ly/winter"); await f.locator("#button-0").fill("See the whole winter collection in our store"); await p.waitForTimeout(500);
  await f.locator("#checksTitle").evaluate((e) => e.scrollIntoView({ block: "start" })); await p.waitForTimeout(300); await shot(s, "pa3");
  await s.browser.close();
}
{ // the same offer in Arabic, dark, alone
  const s = await start({ theme: "light", scale: 2, width: 1600, height: 850 }); const p = s.page; await newFile(s, "Winter offer");
  await install(s, url("a/public"), "a"); await open(s, "Chat Message Templates"); const f = frame(s, A); await p.waitForTimeout(1000);
  await f.locator("#lang").click(); await f.locator("#start").selectOption("offer"); await f.locator("input[name=look][value=dark]").check({ force: true }); await f.locator("#place").click(); await p.waitForTimeout(7000); await close(s); await p.mouse.click(360, 790);
  await install(s, url("harness/tree"), "t"); await open(s, "Tree"); await p.waitForTimeout(1500); await close(s);
  await view(s, { fit: 1.6 }); await shot(s, "pa3-close"); await s.browser.close();
}
{ // the check, light
  const s = await start({ theme: "light", scale: 2, width: 1600, height: 830 }); const p = s.page; await newFile(s, "Nile Bakery website");
  await install(s, url("harness/sample"), "s"); await open(s, "Sample site"); await p.waitForTimeout(9000); await close(s);
  await view(s, { zoom: 0.7, center: { x: 638, y: 345 } });
  await open(s, "Placeholder and Link Check"); const n = !frame(s, B); if (n) { await install(s, url("b/public"), "b"); await open(s, "Placeholder and Link Check"); } const f = frame(s, B); await p.waitForTimeout(2500);
  await shot(s, "pb1");
  await f.locator("#list li").filter({ hasText: "gmial" }).getByRole("button", { name: "Show" }).click(); await p.waitForTimeout(1500); await shot(s, "pb1-shown");
  await f.locator("#scope").selectOption("file"); await p.waitForTimeout(2000); await f.locator("#tab-domains").click(); await f.locator("#ask").click(); await p.waitForTimeout(4000); await close(s); await view(s, { zoom: 0.7, center: { x: 638, y: 345 } }); await open(s, "Placeholder and Link Check"); const g = frame(s, B); await p.waitForTimeout(2500); await g.locator("#scope").selectOption("file"); await p.waitForTimeout(2000); await g.locator("#tab-domains").click(); await g.locator("#ask").click(); await p.waitForTimeout(4000); await p.mouse.move(700, 800); await shot(s, "pb2");
  await g.locator("#lang").click(); await g.locator("#tab-findings").click(); await g.locator("#scope").selectOption("page"); await p.waitForTimeout(2000); await close(s);
  await view(s, { zoom: 0.85, center: { x: 1333, y: 352 } }); await open(s, "Placeholder and Link Check"); const h = frame(s, B); await p.waitForTimeout(2500); await h.locator("#chips button").filter({ hasText: "العربية" }).click(); await p.waitForTimeout(500); await p.mouse.move(700, 800); await shot(s, "pb3");
  await s.browser.close();
}
