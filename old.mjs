// old.mjs <name> <chrome|firefox> <path>
import puppeteer from 'puppeteer-core'; import { writeFileSync } from 'node:fs';
const [, , name, browser, executablePath] = process.argv; let r;
try {
  const b = await puppeteer.launch({ browser, executablePath, headless: true, args: browser === 'chrome' ? ['--no-sandbox'] : [] });
  const p = await b.newPage(); await p.setViewport({ width: 960, height: 1250 });
  await p.goto('http://localhost:8099/ls.html'); r = { version: await b.version(), ...(await p.evaluate(() => run())) };
  await p.screenshot({ path: `../out/ls-${name}.png` }); await b.close();
} catch (e) { r = String(e).slice(0, 600); }
writeFileSync(`../out/ls-old-${name}.json`, JSON.stringify(r, null, 1)); process.exit(0);
