import { chromium, firefox, webkit } from 'playwright';
import { writeFileSync } from 'node:fs';
const out = {};
for (const [name, type] of Object.entries({ chromium, firefox, webkit })) {
  try {
    const b = await type.launch(); const p = await b.newPage({ viewport: { width: 960, height: 1250 } });
    await p.goto('file://' + process.cwd() + '/ls.html'); out[name] = { version: b.version(), ...(await p.evaluate(() => run())) };
    await p.screenshot({ path: `../out/ls-${name}.png` }); await b.close();
  } catch (e) { out[name] = String(e).slice(0, 600); }
}
writeFileSync('../out/ls-playwright.json', JSON.stringify(out, null, 1));
