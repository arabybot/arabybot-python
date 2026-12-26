import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const V = process.argv[2], out = [];
const say = (...a) => { const l = a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); console.log(l); out.push(l); };
const sh = c => { try { return execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return 'FAILED ' + e.stdout + e.stderr; } };
sh('docker rm -f dir mock; docker network create n');
say(sh(`docker run -d --name mock --network n --network-alias app.arabybot.com -v $PWD:/w node:24-alpine node /w/mock.mjs`));
say(sh(`docker run -d --name dir --network n -p 8055:8055 -v $PWD/ext:/directus/extensions/directus-extension-probe -v $PWD/ca.pem:/ca.pem -e NODE_EXTRA_CA_CERTS=/ca.pem -e KEY=k1 -e SECRET=test-secret-test-secret-test-secret -e ADMIN_EMAIL=admin@example.com -e ADMIN_PASSWORD=Test-password-1 -e DB_CLIENT=sqlite3 -e DB_FILENAME=/directus/database/data.db -e FLOWS_ENV_ALLOW_LIST=MY_KEY -e MY_KEY=abk_env directus/directus:${V}`));
const B = 'http://localhost:8055';
for (let i = 0; i < 90; i++) { try { if ((await fetch(B + '/server/ping')).ok) break; } catch {} await new Promise(r => setTimeout(r, 1000)); }
let token;
const api = async (method, path, body) => { const r = await fetch(B + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body && JSON.stringify(body) }); const t = await r.text(); try { return { status: r.status, ...JSON.parse(t) }; } catch { return { status: r.status, t: t.slice(0, 500) }; } };
const l = await api('POST', '/auth/login', { email: 'admin@example.com', password: 'Test-password-1' });
say('login', l.status, l.errors ?? ''); token = l.data?.access_token;
const info = await api('GET', '/server/info'); say('info', JSON.stringify(info).slice(0, 1500));
say('ext', JSON.stringify(await api('GET', '/extensions')).slice(0, 1500));
const flow = await api('POST', '/flows', { name: 'f', status: 'active', trigger: 'webhook', accountability: 'all', options: { method: 'POST', async: false, return: '$all', error_on_reject: false } });
say('flow', flow);
for (const o of [{ how: 'env', a: '{{$env.MY_KEY}}', b: '{{$trigger.body.nope}}', c: 'x {{$trigger.body.nope}}', d: [{ value: '{{$trigger.body.n}}' }] }, { how: 'json' }, { how: 'string' }, { how: 'object' }, { how: 'error' }, { how: 'slow' }, { path: '/api/v1/ok', method: 'POST', body: { a: [1, 'ب'] } }, { path: '/api/v1/no', method: 'POST', body: { a: 1 } }, { path: '/other' }, { path: '/api/v1/redir' }]) {
  const op = await api('POST', '/operations', { flow: flow.data?.id, name: 'p', key: 'p' + Math.random().toString(36).slice(2, 7), type: 'probe', position_x: 20, position_y: 1, options: o });
  if (!op.data) { say('op', op); continue; }
  say('patch', (await api('PATCH', '/flows/' + flow.data.id, { operation: op.data.id })).status);
  const r = await api('POST', '/flows/trigger/' + flow.data.id, { n: 7 });
  const d = r.data ?? r; say('RUN', o, '=>', r.status, JSON.stringify(d.$last ?? d).slice(0, 3000));
}
const rev = await api('GET', '/revisions?filter[collection][_eq]=directus_flows&sort=-id&limit=10&fields=data'); say('rev', JSON.stringify(rev.data?.filter(x => x.data?.steps)?.at(-1) ?? rev).slice(0, 3000));
say('--- mock', sh('docker logs mock')); say('--- directus', sh('docker logs --tail 60 dir 2>&1'));
writeFileSync(`../out/probe-${V}.txt`, out.join('\n'));
