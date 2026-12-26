// Which style of a panel brings the white block under its window
import { start, newFile, install, open, close, shot, log } from "./lib.mjs";
const s = await start(); await newFile(s, "White block");
for (const v of ["v1", "v2", "v3", "v4", "v5", "v6"]) { await install(s, `http://localhost:4400/harness/${v}/manifest.json`, "w"); await open(s, `Variant ${v}`); await shot(s, `w-${v}`);
  log(v, await s.page.evaluate(() => { const m = document.querySelector("plugin-modal"); const r = m.shadowRoot; return JSON.stringify([...r.querySelectorAll("*")].filter((e) => e.tagName !== "STYLE").map((e) => { const b = e.getBoundingClientRect(); return [e.tagName, e.className, b.x, b.y, b.width, b.height].join(" "); }).slice(0, 8)); }));
  await close(s); }
await s.browser.close();
