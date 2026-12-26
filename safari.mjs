// Safari through safaridriver, plain WebDriver
import { writeFileSync } from 'node:fs';
const [, , name, capsText] = process.argv; const D = 'http://localhost:4444';
const call = async (m, u, b) => { const r = await fetch(D + u, { method: m, headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); const j = await r.json(); if (j.value && j.value.error) throw new Error(JSON.stringify(j.value).slice(0, 500)); return j.value; };
let r;
try {
  const s = await call('POST', '/session', { capabilities: { alwaysMatch: JSON.parse(capsText) } }); const S = '/session/' + s.sessionId;
  await call('POST', S + '/timeouts', { script: 60000 });
  await call('POST', S + '/url', { url: 'http://localhost:8099/ls.html' });
  r = { caps: s.capabilities, ...(await call('POST', S + '/execute/async', { script: 'const d=arguments[arguments.length-1];run().then(d,e=>d({error:String(e)}))', args: [] })) };
  writeFileSync(`out/ls-${name}.png`, Buffer.from(await call('GET', S + '/screenshot'), 'base64'));
  r.hop = [];
  for (const u of ['https://arabyhost.com/en/', 'https://arabyhost.com/en/pricing/', 'https://arabyhost.com/en/tools/', 'https://caddyserver.com/', 'https://caddyserver.com/docs/', 'https://caddyserver.com/features', 'https://github.com/']) {
    await call('POST', S + '/url', { url: u }); await new Promise(f => setTimeout(f, 2500));
    r.hop.push([u, await call('POST', S + '/execute/sync', { script: 'const n=performance.getEntriesByType("navigation")[0];return n&&n.nextHopProtocol', args: [] })]);
  }
  await call('DELETE', S);
} catch (e) { r = { ...(r || {}), error: String(e).slice(0, 900) }; }
writeFileSync(`out/ls-${name}.json`, JSON.stringify(r, null, 1));
