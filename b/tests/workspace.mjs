// Opens a real Penpot (see .github/workflows/tests.yml), makes a file, and installs a plugin the way a person does.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
const BASE = process.env.PENPOT ?? "http://localhost:9001";
mkdirSync("shots", { recursive: true });

export async function workspace({ theme = "default", name = "Test" } = {}) {
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 950 }, locale: "en-US" })).newPage();
  const errors = [];
  page.on("console", (m) => { if (/\[PENPOT PLUGIN\]|SES_|Value not valid/i.test(m.text()) && m.type() === "error") errors.push(m.text()); });
  const rpc = async (method, data) => {
    const r = await page.request.post(`${BASE}/api/main/methods/${method}`, { data, headers: { accept: "application/json" } });
    if (!r.ok()) throw new Error(`${method}: ${r.status()} ${await r.text()}`);
    return r.json();
  };
  const me = await rpc("login-with-password", { email: "designer@example.com", password: "sample-pass-1" });
  await rpc("update-profile-props", { props: { onboardingViewed: true, onboardingQuestionsAnswered: true, releaseNotesViewed: "9.99", v2InfoShown: true } });
  await rpc("update-profile", { fullname: "Designer", lang: "en", theme });
  const file = await rpc("create-file", { name, projectId: me.defaultProjectId });
  await page.goto(`${BASE}/#/workspace?team-id=${me.defaultTeamId}&project-id=${me.defaultProjectId}&file-id=${file.id}&page-id=${file.data.pages[0]}`);
  const plugins = page.getByPlaceholder(/plugin/i).first();
  const manager = async () => {
    for (let i = 0; i < 20 && !(await plugins.isVisible()); i++) { await page.mouse.click(180, 20); await page.keyboard.press("Control+Alt+P"); await page.waitForTimeout(1500); }
  };
  return {
    page, browser, errors,
    shot: (n) => page.screenshot({ path: `shots/${n}.png` }),
    async close() { const x = page.locator("plugin-modal button").first(); if (await x.count()) await x.click(); await page.waitForTimeout(400); },
    /** Installs from the manifest, allows it, opens it, and gives back its panel */
    async run(manifest, title) {
      await this.close(); await manager();
      if (!(await page.locator("[class*=plugins-list-element]").filter({ hasText: title }).count())) {
        await plugins.fill(manifest); await page.getByRole("button", { name: /^install$/i }).first().click();
        await page.getByRole("button", { name: /^allow$/i }).first().click(); await page.waitForTimeout(1200);
      }
      const row = page.locator("[class*=plugins-list-element]").filter({ hasText: title });
      if (await row.count()) await row.getByRole("button", { name: /^open$/i }).click();
      else await page.getByRole("button", { name: /^open$/i }).first().click();
      const root = new URL(".", manifest).href;
      for (let i = 0; i < 40; i++) { const f = page.frames().find((x) => x.url().startsWith(root)); if (f && (await f.locator("body > *").count())) { await page.waitForTimeout(1200); return f; } await page.waitForTimeout(250); }
      throw new Error(`${title} did not open`);
    },
  };
}
