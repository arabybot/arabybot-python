import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
export const OUT = process.env.OUT, BASE = "http://localhost:9001";
export const log = (...a) => console.log(...a);
export async function start({ theme = "default", scale = 1, headless = true, width = 1600, height = 950 } = {}) {
  const browser = await chromium.launch({ headless, args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, locale: "en-US", permissions: ["clipboard-read"] });
  const page = await ctx.newPage();
  page.on("console", (m) => { const t = m.text(); if (/PROBE|plugin|error/i.test(t) && !/favicon|Content Security|app.main/.test(t)) log("[console]", m.type(), t.slice(0, 9000)); });
  page.on("pageerror", (e) => log("[pageerror]", String(e).slice(0, 600)));
  const rpc = async (name, body = {}) => {
    const r = await page.request.post(`${BASE}/api/main/methods/${name}`, { data: body, headers: { accept: "application/json", "content-type": "application/json" } });
    const t = await r.text(); if (!r.ok()) log("rpc", name, r.status(), t.slice(0, 500)); try { return JSON.parse(t); } catch { return t; }
  };
  const me = await rpc("login-with-password", { email: "designer@example.com", password: "sample-pass-1" });
  log("login", JSON.stringify(me).slice(0, 700));
  log("props", JSON.stringify(await rpc("update-profile-props", { props: { onboardingViewed: true, onboardingQuestionsAnswered: true, releaseNotesViewed: "9.99", v2InfoShown: true } })).slice(0, 200));
  if (theme) await rpc("update-profile", { fullname: "Designer", lang: "en", theme });
  return { browser, ctx, page, rpc, me };
}
export async function newFile(s, name = "Sample") {
  const teamId = s.me.defaultTeamId ?? s.me["default-team-id"], projectId = s.me.defaultProjectId ?? s.me["default-project-id"];
  const f = await s.rpc("create-file", { name, projectId });
  const pageId = f.data?.pages?.[0]; log("file", f.id, pageId, teamId);
  await s.page.goto(`${BASE}/#/workspace?team-id=${teamId}&project-id=${projectId}&file-id=${f.id}&page-id=${pageId}`);
  await s.page.waitForTimeout(9000);
  return f;
}
export async function shot(s, name) { await s.page.screenshot({ path: `${OUT}/${name}.png` }); }
export async function install(s, manifest, name) {
  const p = s.page; await close(s);
  await p.mouse.click(180, 20); await p.waitForTimeout(200);
  await p.keyboard.press("Control+Alt+P"); await p.waitForTimeout(1200);
  const box = p.getByPlaceholder(/plugin/i).first(); await box.fill(manifest);
  await p.getByRole("button", { name: /^install$/i }).first().click(); await p.waitForTimeout(2000);
  await shot(s, `install-${name}`);
  const ok = p.getByRole("button", { name: /^(allow|accept)$/i }); if (await ok.count()) await ok.first().click();
  await p.waitForTimeout(1500); await shot(s, `installed-${name}`);
}
export async function open(s, name) {
  const p = s.page;
  if (!(await p.getByRole("button", { name: /^open$/i }).count())) { await p.keyboard.press("Control+Alt+P"); await p.waitForTimeout(1200); }
  const row = p.locator("[class*=plugins-list-element]").filter({ hasText: name });
  await (await row.count() ? row : p).getByRole("button", { name: /^open$/i }).first().click(); await p.waitForTimeout(2500);
}
export const frame = (s, part) => s.page.frames().find((f) => f.url().includes(part));
export const save = (name, data) => writeFileSync(`${OUT}/${name}`, typeof data === "string" ? data : JSON.stringify(data, null, 1));
export async function close(s) { const b = s.page.locator("plugin-modal button").first(); if (await b.count()) await b.click(); await s.page.waitForTimeout(400); }
