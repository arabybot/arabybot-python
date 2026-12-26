import { start, newFile, install, open, close, shot, log, frame, save } from "./lib.mjs";
const s = await start(); const p = s.page;
await newFile(s, "Nile Bakery website");
// A home page with ordinary mistakes in it, drawn by a plugin of the harness
await install(s, "http://localhost:4400/harness/sample/manifest.json", "sample"); await open(s, "Sample site"); await p.waitForTimeout(9000); await close(s);
await shot(s, "b0-sample");
await install(s, "http://localhost:4400/b/public/manifest.json", "b");
await open(s, "Placeholder and Link Check"); await p.waitForTimeout(2500);
const f = frame(s, "/b/public/index.html"); log("frame", f?.url());
const state = async (k) => log(k, "|", (await f.locator("#summary").innerText()).replace(/\s+/g, " "), "|", await f.locator("#note").innerText(), "|", JSON.stringify(await f.locator("#list li").evaluateAll((l) => l.map((x) => [x.querySelector(".tag").textContent, x.querySelector("h3").textContent, x.querySelector("mark").textContent, x.querySelector(".place").textContent.replace(/[\u2068\u2069]/g, "")].join(" / ")))));
await state("page"); await shot(s, "b1-findings");
await f.locator("#scope").selectOption("file"); await p.waitForTimeout(2500); await state("file"); await shot(s, "b2-file");
// show, then correct one by one
const row = (t) => f.locator("#list li").filter({ hasText: t }).first();
await row("Mistyped email address").getByRole("button", { name: /^Show/ }).click(); await p.waitForTimeout(1500); await shot(s, "b3-show");
await row("Mistyped email address").getByRole("button", { name: /^Change to/ }).click(); await p.waitForTimeout(1200); await state("fixed email");
await row("Old copyright year").getByRole("button", { name: /^Change all/ }).click(); await p.waitForTimeout(3500); await state("fixed years on two pages");
await row("Arabic pasted").getByRole("button", { name: /^Change to/ }).click(); await p.waitForTimeout(2500); await state("fixed shapes");
await row("نخبز من الفجر").getByRole("button", { name: /^Change to/ }).click(); await p.waitForTimeout(2500); await state("mixed styles: refused"); await shot(s, "b3-mixed");
await row("ساخنًا").getByRole("button", { name: /^Change to/ }).click(); await p.waitForTimeout(1500); await state("question mark");
await row("sentence set left").getByRole("button", { name: /right to left/ }).click(); await p.waitForTimeout(1500); await state("direction");
await row("A stand-in name").getByRole("button", { name: "Ignore" }).click(); await p.waitForTimeout(800); await state("ignored"); await shot(s, "b4-after");
await p.mouse.click(700, 930); await p.keyboard.press("Control+z"); await p.waitForTimeout(1500); await f.locator("#go").click(); await p.waitForTimeout(2500); await state("after one undo and a new check");
await f.locator("#tab-domains").click(); await p.waitForTimeout(300); await f.locator("#ask").click(); await p.waitForTimeout(5000);
log("domains", JSON.stringify(await f.locator("#domains li").evaluateAll((l) => l.map((x) => x.innerText.replace(/\s+/g, " "))))); await shot(s, "b5-domains");
await f.locator("#lang").click(); await p.waitForTimeout(400); await shot(s, "b6-ar-domains"); await f.locator("#tab-findings").click(); await shot(s, "b7-ar-findings");
await f.locator("#copy").click(); await p.waitForTimeout(300); await state("copied"); log("clip", (await p.evaluate(() => navigator.clipboard.readText().catch((e) => String(e)))).slice(0, 600));
// what the canvas holds now, and that the ignored list came back with the file
await install(s, "http://localhost:4400/harness/tree/manifest.json", "tree"); await open(s, "Tree"); await p.waitForTimeout(3000); await close(s);
await p.reload(); await p.waitForTimeout(9000);
await open(s, "Placeholder and Link Check"); await p.waitForTimeout(3000);
const g = frame(s, "/b/public/index.html"); log("after reload", (await g.locator("#summary").innerText()).replace(/\s+/g, " "), "|", await g.locator("#dropped").innerText());
await s.browser.close();
