import { chromium, firefox, webkit } from 'playwright';
import { writeFileSync } from 'node:fs';
const out = {}; const tag = process.argv[2] || 'open';
const SEQ = {
  'https record and alt-svc': ['https://arabyhost.com/en/', 'https://arabyhost.com/en/pricing/', 'https://arabyhost.com/en/tools/', 'https://arabyhost.com/en/'],
  'alt-svc only': ['https://caddyserver.com/', 'https://caddyserver.com/features', 'https://caddyserver.com/docs/', 'https://caddyserver.com/'],
  'neither': ['https://github.com/', 'https://github.com/pricing'],
};
const runs = [['chromium', () => chromium.launch()], ['chrome', () => chromium.launch({ channel: 'chrome' })], ['firefox', () => firefox.launch()], ['webkit', () => webkit.launch()]];
for (const [name, launch] of runs) {
  try {
    const b = await launch(); out[name] = { version: b.version() };
    for (const [k, urls] of Object.entries(SEQ)) {
      const c = await b.newContext(); const p = await c.newPage(); const L = [];
      for (const u of urls) {
        const t = Date.now(); await p.goto(u, { waitUntil: 'load', timeout: 45000 }); await p.waitForTimeout(1500);
        L.push([u, await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; const r = {}; for (const e of performance.getEntriesByType('resource')) if (new URL(e.name).host === location.host) r[e.nextHopProtocol || '(empty)'] = (r[e.nextHopProtocol || '(empty)'] || 0) + 1; return { page: n.nextHopProtocol, files: r }; }), Date.now() - t]);
      }
      // the same file asked for again and again, as the page's own check does
      if (k !== 'neither') L.push(await p.evaluate(async () => { const r = []; for (let i = 0; i < 4; i++) { const u = location.origin + '/robots.txt?check=' + i + Math.random(); await (await fetch(u, { cache: 'no-store' })).text(); await new Promise(f => setTimeout(f, 400)); r.push(performance.getEntriesByName(u)[0]?.nextHopProtocol); } return r; }));
      out[name][k] = L; await c.close();
    }
    await b.close();
  } catch (e) { out[name] = { ...(out[name] || {}), error: String(e).slice(0, 500) }; }
}
writeFileSync(`../out/h3-browsers-${tag}.json`, JSON.stringify(out, null, 1)); process.exit(0);
