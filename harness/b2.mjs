// Light theme, keyboard only, one selected board, an empty page, and a text changed behind the panel's back
import { start, newFile, install, open, close, shot, log, frame } from "./lib.mjs";
const s = await start({ theme: "light" }); const p = s.page;
await newFile(s, "Nile Bakery, light");
await install(s, "http://localhost:4400/b/public/manifest.json", "b"); await open(s, "Placeholder and Link Check"); await p.waitForTimeout(1500);
const get = () => frame(s, "/b/public/index.html"); let f = get(); await shot(s, "b2-1-empty"); log("empty", await f.locator("#panel-findings").innerText()); await close(s);
await install(s, "http://localhost:4400/harness/sample/manifest.json", "sample"); await open(s, "Sample site"); await p.waitForTimeout(9000); await close(s);
await open(s, "Placeholder and Link Check"); await p.waitForTimeout(2500); f = get(); await shot(s, "b2-2-light");
const sum = async (k) => log(k, "|", (await f.locator("#summary").innerText()).replace(/\s+/g, " "), "|", await f.locator("#note").innerText());
await f.locator("#scope").selectOption("selection"); await p.waitForTimeout(1200); await sum("nothing selected"); log(await f.locator("#none").innerText());
await p.getByText("Home, Arabic").first().click(); await p.waitForTimeout(500); await f.locator("#go").click(); await p.waitForTimeout(1500); await sum("one board"); await shot(s, "b2-3-board");
// a text edited by hand after the check must not be overwritten
await f.locator("#scope").focus(); const way = [];
for (let i = 0; i < 14; i++) { way.push(await f.evaluate(() => (document.activeElement.id || document.activeElement.textContent).trim())); await p.keyboard.press("Tab"); }
log("tab order", way.join(" > "));
await f.locator("#tab-findings").focus(); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(300); log("arrow opens", await f.locator("#panel-domains").isVisible(), await f.evaluate(() => document.activeElement.id)); await p.keyboard.press("ArrowLeft");
await f.locator("#scope").selectOption("page"); await p.waitForTimeout(1500);
await p.evaluate(() => 0); const second = f.locator("#list li").filter({ hasText: "gmial" }).first(); await second.getByRole("button", { name: "Show" }).focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(1500); await shot(s, "b2-4-shown");
await p.keyboard.press("Tab"); await p.keyboard.press("Enter"); await p.waitForTimeout(1500); await sum("changed by keyboard"); log("focus after a change", await f.evaluate(() => (document.activeElement.id || document.activeElement.textContent).trim()));
await s.browser.close();
