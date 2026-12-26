import { start, newFile, install, open, shot, log } from "./lib.mjs";
const s = await start();
await newFile(s, "Probe"); await shot(s, "workspace");
await install(s, "http://localhost:4400/probe/manifest.json", "probe");
await open(s, "Probe"); await s.page.waitForTimeout(14000); await shot(s, "probe");
log("frames", s.page.frames().map((f) => f.url()));
await s.browser.close();
