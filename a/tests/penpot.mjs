// The plugin in a real Penpot: installed from its manifest, used like a person would, and the layers read back.
import assert from "node:assert/strict";
import { server } from "./serve.mjs";
import { workspace } from "./workspace.mjs";
const ROOT = "http://localhost:4400";
const flat = (l) => l.flatMap((s) => [s, ...flat(s.children ?? [])]);
const step = (t) => console.log("ok", t);

const w = await workspace({ name: "Chat screens" });
let f = await w.run(`${ROOT}/public/manifest.json`, "Chat Message Templates");
const placed = async (text) => { await f.locator("#status", { hasText: text }).waitFor({ timeout: 30000 }).catch(async () => { throw new Error(`Waited for "${text}", saw "${await f.locator("#status").textContent()}"`); }); await w.page.waitForTimeout(1500); };
if ((await f.locator("html").getAttribute("lang")) !== "en") await f.locator("#lang").click();

await f.locator("#place").focus(); await w.page.keyboard.press("Enter"); await placed("Placed"); await w.shot("order");
step("an English message is placed with the keyboard");

await f.locator("#lang").click(); await f.locator("#start").selectOption("visit");
await f.locator("input[name=as][value=screen]").check({ force: true }); await f.locator("#place").click(); await placed("وُضعت"); await w.shot("arabic");
step("an Arabic chat screen is placed");
await f.locator("#lang").click();

await f.locator("#body").fill("{{1}} is ready"); await f.locator("#checks li").first().waitFor();
assert.ok((await f.locator("#checks").innerText()).length > 20); step("a variable at the start is reported");

const t = await w.run(`${ROOT}/tests/tree/manifest.json`, "Test reader"); await t.locator("#out", { hasText: "layers" }).waitFor();
const all = flat(JSON.parse(await t.locator("#out").textContent())[0].layers);
const en = all.find((s) => s.name === "Message template: Order 10482"), ar = all.find((s) => s.name === "Message template: موعدك"), screen = all.find((s) => s.name === "Chat screen");
assert.ok(en && ar && screen);
const body = (m) => flat(m.children).find((s) => s.name === "Body");
assert.equal(body(en).direction, "ltr"); assert.match(body(en).text, /^Hello Salma, your order/); assert.ok(!/[*{}]/.test(body(en).text));
assert.equal(body(ar).direction, "rtl"); assert.equal(body(ar).align, "right"); assert.equal(body(ar).weight, "mixed");
assert.equal(ar.x + ar.width, screen.x + screen.width - 12, "an Arabic message sits on the right");
assert.equal(flat(en.children).filter((s) => /^Button \d/.test(s.name)).length, 2); assert.equal(flat(ar.children).filter((s) => /^Button \d/.test(s.name)).length, 3);
step("the layers are real texts and boards, in the right direction");

f = await w.run(`${ROOT}/public/manifest.json`, "Chat Message Templates");
await w.page.getByTestId("left-sidebar").getByText("Message template: Order 10482").first().click(); await f.locator("#load").click();
assert.match(await f.locator("#body").inputValue(), /\{\{1\}\}/);
await f.locator("#header").fill("Your order {{1}}"); await f.locator("#place").click(); await placed("Updated"); await w.shot("updated");
assert.equal(await w.page.getByTestId("left-sidebar").getByText("Message template: Your order 10482").count(), 1); assert.equal(await w.page.getByText("Message template: Order 10482").count(), 0);
step("a placed message is read back, changed and updated in its place");
assert.deepEqual(w.errors, []); step("Penpot reported no error from the plugin");
await w.browser.close(); server.close();
