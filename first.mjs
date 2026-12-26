// real Chrome as it is installed, a new profile each time: which protocol does the very first page use?
import { chromium } from 'playwright'; import { spawn } from 'node:child_process'; import { mkdtempSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const out = {}; const wait = (n) => new Promise((f) => setTimeout(f, n)); let port = 9400;
for (const doh of [false, true]) for (const url of ['https://arabyhost.com/en/', 'https://www.cloudflare.com/', 'https://caddyserver.com/']) {
  const L = [];
  for (let i = 0; i < 4; i++) {
    const dir = mkdtempSync(join(tmpdir(), 'c')); mkdirSync(join(dir, 'Default'), { recursive: true }); port++;
    if (doh) writeFileSync(join(dir, 'Local State'), JSON.stringify({ dns_over_https: { mode: 'secure', templates: 'https://cloudflare-dns.com/dns-query' } }));
    const log = join(dir, 'net.json');
    const p = spawn('google-chrome', ['--headless=new', '--no-first-run', '--user-data-dir=' + dir, '--remote-debugging-port=' + port, '--log-net-log=' + log, 'about:blank'], { stdio: 'ignore' });
    try {
      await wait(2500); const b = await chromium.connectOverCDP('http://127.0.0.1:' + port); const pg = b.contexts()[0].pages()[0] || await b.contexts()[0].newPage();
      const hop = async (u) => { await pg.goto(u, { waitUntil: 'load', timeout: 40000 }); await wait(800); return pg.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return [n.nextHopProtocol, Math.round(n.responseStart), Math.round(n.secureConnectionStart)]; }); };
      const a = await hop(url), c = await hop(url + '?again'); if (i === 0) out.version = b.version();
      await b.close().catch(() => {}); p.kill('SIGTERM'); await wait(1200);
      let t = ''; try { t = readFileSync(log, 'utf8'); } catch {}
      L.push([a, c, { https_query: /"dns_query_type":\s*"?(HTTPS|65)|"query_type":"HTTPS"/.test(t), alpn_job: /dns_alpn_h3|DNS_ALPN/i.test(t), size: t.length }]);
      if (i === 0) writeFileSync('../out/netlog-' + (doh ? 'doh-' : '') + new URL(url).host + '.txt', (t.match(/.{0,160}(HTTPS|alpn_h3|"h3"|ipv4hint).{0,200}/g) || []).slice(0, 40).join('\n'));
    } catch (e) { L.push(String(e).slice(0, 200)); p.kill('SIGKILL'); }
  }
  out[(doh ? 'secure dns: ' : 'plain dns: ') + url] = L; writeFileSync('../out/first.json', JSON.stringify(out, null, 1));
}
process.exit(0);
