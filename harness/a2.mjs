// Light theme, keyboard only, a draft with faults, undo, and editing a message again after a reload
import { start, newFile, install, open, close, shot, log, frame } from "./lib.mjs";
const s = await start({ theme: "light" }); const p = s.page;
await newFile(s, "Chat screens, light");
await install(s, "http://localhost:4400/a/public/manifest.json", "a"); await open(s, "Chat Message Templates"); await p.waitForTimeout(1500);
const get = () => frame(s, "/a/public/index.html"); let f = get(); log("frame", f.url());
const status = async (k) => log(k, "|", await f.locator("#status").textContent());
await shot(s, "a2-1-light");
const el = await p.evaluateHandle(() => document.querySelector("plugin-modal").shadowRoot?.querySelector("iframe") ?? document.querySelector("plugin-modal iframe"));
await el.evaluate((i) => { i.style.visibility = "hidden"; }); await shot(s, "a2-2-noframe"); await el.evaluate((i) => { i.style.visibility = ""; });
log("frame box", JSON.stringify(await el.boundingBox()), await el.evaluate((i) => i.outerHTML.slice(0, 500) + " | " + getComputedStyle(i).cssText.slice(0, 0) + [getComputedStyle(i).height, getComputedStyle(i).position, getComputedStyle(i.parentElement).overflow].join(" ")));
// keyboard only, from the first field to the button
await f.locator("#start").focus(); const way = [];
for (let i = 0; i < 60; i++) { const id = await f.evaluate(() => { const a = document.activeElement; return a.id || a.name + "=" + a.value || a.textContent; }); way.push(id); if (id === "place") break; await p.keyboard.press("Tab"); }
log("tab order", way.join(" > ")); await p.keyboard.press("Enter"); await p.waitForTimeout(6000); await status("placed by keyboard"); await shot(s, "a2-3-placed");
// a draft with faults
await f.locator("#body").fill("{{1}} your order {{3}} and {2} are ready bit.ly/abc"); await f.locator("#footer").fill("Reply to {{4}}"); await f.locator("#header").fill("*Order* " + "x".repeat(60));
await f.locator("#addButton").click(); await f.locator("#button-2").fill("This label is a good deal longer than forty characters"); await f.locator('input[name=show][value=vars]').check({ force: true });
await p.waitForTimeout(400); log("checks", JSON.stringify(await f.locator("#checks li").allInnerTexts())); await status("faults"); await f.locator("#checksTitle").scrollIntoViewIfNeeded(); await shot(s, "a2-4-faults");
await f.locator("#start").selectOption("visit"); await p.waitForTimeout(300); await f.locator("#place").click(); await p.waitForTimeout(6000); await status("second, with {{1}}"); await shot(s, "a2-5-vars");
// one undo takes one message away
await close(s); await p.mouse.click(180, 20); await p.keyboard.press("Escape"); await p.keyboard.press("Escape"); await p.waitForTimeout(300);
const names = async () => (await p.getByTestId("left-sidebar").getByText(/^Message template: /).allInnerTexts());
for (let i = 0; i < 6; i++) { log("after", i, "undo:", JSON.stringify(await names())); if ((await names()).length < 2) break; await p.keyboard.press("Control+z"); await p.waitForTimeout(2000); }
await shot(s, "a2-6-undone");
await p.waitForTimeout(3000); await p.reload(); await p.waitForTimeout(9000);
await open(s, "Chat Message Templates"); f = get(); await p.getByTestId("left-sidebar").getByText("Message template: Order 10482").first().click(); await p.waitForTimeout(1200);
log("offered again", await f.locator("#found").isVisible(), await f.locator("#found").innerText()); await shot(s, "a2-7-found"); await f.locator("#load").click(); await p.waitForTimeout(500);
log("read back", JSON.stringify([await f.locator("#header").inputValue(), await f.locator("#body").inputValue(), await f.locator("#footer").inputValue()]));
await f.locator("#header").fill("Your order {{1}}"); await f.locator("#place").click(); await p.waitForTimeout(6000); await status("updated"); await shot(s, "a2-8-updated");
await close(s); await p.mouse.click(180, 20); await p.keyboard.press("Escape"); await p.keyboard.press("Escape"); for (let i = 0; i < 6; i++) { log("update, after", i, "undo:", JSON.stringify(await names())); if ((await names())[0]?.includes("Order 10482") && !(await names())[0].includes("Your")) break; await p.keyboard.press("Control+z"); await p.waitForTimeout(2000); }
await install(s, "http://localhost:4400/harness/tree/manifest.json", "tree"); await open(s, "Tree"); await p.waitForTimeout(3000);
await s.browser.close();
// is the white block below the window a trait of the headless browser?
const h = await start({ theme: "light", headless: false }); await newFile(h, "Headed"); await open(h, "Chat Message Templates"); await h.page.waitForTimeout(2000); await shot(h, "a2-9-headed"); await h.browser.close();
