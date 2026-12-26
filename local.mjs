// a server of our own with a certificate that is not public: does the browser use HTTP/3?
import { chromium, firefox } from 'playwright'; import { writeFileSync } from 'node:fs';
const out = {};
const go = async (name, launch) => { try { const b = await launch(); const c = await b.newContext({ ignoreHTTPSErrors: true }); const p = await c.newPage(); const L = []; for (let i = 0; i < 4; i++) { await p.goto('https://localhost/?' + i); await p.waitForTimeout(800); L.push(await p.evaluate(() => performance.getEntriesByType('navigation')[0].nextHopProtocol)); } out[name] = L; await b.close(); } catch (e) { out[name] = String(e).slice(0, 400); } };
await go('chrome', () => chromium.launch({ channel: 'chrome' }));
await go('chrome, forced', () => chromium.launch({ channel: 'chrome', args: ['--origin-to-force-quic-on=localhost:443', '--ignore-certificate-errors-spki-list=' + process.argv[2]] }));
await go('firefox', () => firefox.launch());
await go('firefox, pref off', () => firefox.launch({ firefoxUserPrefs: { 'network.http.http3.disable_when_third_party_roots_found': false } }));
writeFileSync('../out/h3-local.json', JSON.stringify(out, null, 1)); process.exit(0);
