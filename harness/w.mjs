// Is the white block under a plugin window ours? The same picture with a plugin that has no styles at all.
import { start, newFile, install, open, shot } from "./lib.mjs";
const s = await start(); await newFile(s, "White block");
await install(s, "http://localhost:4400/harness/tree/manifest.json", "w"); await open(s, "Tree"); await shot(s, "w1-other-plugin"); await s.browser.close();
