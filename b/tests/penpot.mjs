// The plugin in a real Penpot: a sample site with known mistakes is drawn, checked, corrected, and read back.
import assert from "node:assert/strict";
import { server } from "./serve.mjs";
import { workspace } from "./workspace.mjs";
const ROOT = "http://localhost:4400", NAME = "Placeholder and Link Check";
const flat = (l) => l.flatMap((s) => [s, ...flat(s.children ?? [])]);
const step = (t) => console.log("ok", t);

const w = await workspace({ name: "Nile Bakery" });
const s = await w.run(`${ROOT}/tests/sample/manifest.json`, "Sample site"); await s.locator("#out", { hasText: "drawn" }).waitFor({ timeout: 60000 });
const f = await w.run(`${ROOT}/public/manifest.json`, NAME);
if ((await f.locator("html").getAttribute("lang")) !== "en") await f.locator("#lang").click();
const row = (t) => f.locator("#list li").filter({ hasText: t }).first();
const titles = () => f.locator("#list h3").allTextContents();
const noted = (t) => f.locator("#note", { hasText: t }).waitFor({ timeout: 30000 });

await f.locator("#scope").selectOption("file"); await f.locator(".place", { hasText: "Contact" }).first().waitFor();
const first = await titles();
for (const t of ["Lorem ipsum left in place", "Example web address", "Mistyped email address", "Text that waits for the real text", "Arabic pasted as ready-made shapes", "A stand-in name", "Old copyright year", "XX instead of a value", "Arabic sentence set left to right", "Latin comma or question mark in Arabic"]) assert.ok(first.includes(t), t);
await w.shot("findings"); step(`${first.length} findings on two pages`);

await row("Mistyped email address").getByRole("button", { name: "Show" }).click(); await w.page.waitForTimeout(1200); await w.shot("shown");
await row("Mistyped email address").getByRole("button", { name: /^Change to/ }).click(); await noted("Changed");
assert.ok(!(await titles()).includes("Mistyped email address")); step("an email is corrected");
await row("Old copyright year").getByRole("button", { name: /^Change all/ }).click();
await row("Old copyright year").waitFor({ state: "detached", timeout: 30000 }); step("the year is corrected on both pages");
await row("نخبز من الفجر").getByRole("button", { name: /^Change to/ }).click(); await noted("mixes several styles"); step("a text with two styles is left alone and selected");
await row("Arabic pasted").getByRole("button", { name: /^Change to/ }).click(); await row("Arabic pasted").waitFor({ state: "detached", timeout: 30000 });
await row("sentence set left").getByRole("button", { name: "Set right to left" }).click(); await row("sentence set left").waitFor({ state: "detached", timeout: 30000 }); step("Arabic shapes and direction are corrected");
await row("A stand-in name").getByRole("button", { name: "Ignore" }).click(); assert.ok(!(await titles()).includes("A stand-in name")); step("a finding is ignored");

const t = await w.run(`${ROOT}/tests/tree/manifest.json`, "Test reader"); await t.locator("#out", { hasText: "layers" }).waitFor();
const pages = JSON.parse(await t.locator("#out").textContent()); const all = pages.flatMap((p) => flat(p.layers));
const by = (n) => all.filter((x) => x.name === n), year = new Date().getFullYear();
assert.deepEqual(by("Copyright").map((x) => x.text), Array(3).fill(`© ${year} Nile Bakery`));
assert.equal(by("Second email")[0].text, "nilebakerycairo@gmail.com"); assert.equal(by("Address")[0].text, "العنوان: الزمالك");
assert.equal(by("Call line")[0].direction, "rtl"); assert.equal(by("Quote by")[0].text, "John Doe, regular customer");
assert.ok(all.some((x) => x.weight === "mixed" && x.text.startsWith("نخبز من الفجر,")), "the mixed text kept its styles and its comma");
step("Penpot holds exactly those changes");

const again = await w.run(`${ROOT}/public/manifest.json`, NAME); await again.locator("#dropped", { hasText: "Ignored: 1" }).waitFor(); step("the ignored finding is remembered in the file");
assert.deepEqual(w.errors, []); step("Penpot reported no error from the plugin");
await w.browser.close(); server.close();
