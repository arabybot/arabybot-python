// Starts Directus in Docker with the packed extension in it, as a person would install it, and drives it.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const ADMIN = { email: 'admin@example.com', password: 'Test-password-1' };
const URL_ = 'http://localhost:8055';

export const run = (command, ...args) => execFileSync(command, args, { encoding: 'utf8', cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
export const work = mkdtempSync(join(tmpdir(), 'directus-'));
export const wait = ms => new Promise(done => { setTimeout(done, ms); });

export async function start(version, name, docker = []) {
  run('npm', 'pack', '--pack-destination', work);
  mkdirSync(join(work, 'extension'));
  run('tar', 'xzf', join(work, readdirSync(work).find(file => file.endsWith('.tgz'))), '-C', join(work, 'extension'), '--strip-components=1');
  try { run('docker', 'rm', '-f', 'directus'); } catch {}
  run('docker', 'run', '-d', '--name', 'directus', '-p', '8055:8055', '-v', `${join(work, 'extension')}:/directus/extensions/${name}`,
    '-e', 'KEY=test', '-e', 'SECRET=only-for-this-test-only-for-this-test', '-e', `ADMIN_EMAIL=${ADMIN.email}`, '-e', `ADMIN_PASSWORD=${ADMIN.password}`,
    '-e', 'DB_CLIENT=sqlite3', '-e', 'DB_FILENAME=/directus/database/data.db', '-e', `PUBLIC_URL=${URL_}`, ...docker, `directus/directus:${version}`);
  for (let left = 90; ; left--) {
    if (await fetch(`${URL_}/server/ping`).then(answer => answer.ok, () => false)) break;
    if (!left) throw new Error('Directus did not start:\n' + run('docker', 'logs', 'directus'));
    await wait(1000);
  }
  token = (await api('POST', '/auth/login', ADMIN)).access_token;
  return (await api('GET', '/server/info')).version;
}

let token;

export async function api(method, path, body) {
  const answer = await fetch(URL_ + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  const text = await answer.text();
  if (!answer.ok) throw new Error(`${method} ${path}: ${answer.status} ${text}`);
  return text ? JSON.parse(text).data ?? JSON.parse(text) : null;
}

/** Makes a flow of { key, type, options, x, y, resolve, reject } steps, the first one after the trigger. Gives { id, steps }. */
export async function flow(name, trigger, options, steps) {
  const { id } = await api('POST', '/flows', { name, status: 'active', trigger, accountability: 'all', options });
  const ids = {};
  for (const { resolve, reject, x, y, ...step } of steps.toReversed()) {
    ids[step.key] = (await api('POST', '/operations', { flow: id, name: step.key, position_x: x, position_y: y, ...step, resolve: ids[resolve] ?? null, reject: ids[reject] ?? null })).id;
  }
  await api('PATCH', `/flows/${id}`, { operation: ids[steps[0].key] });
  return { id, steps: ids };
}

/** Runs one operation in a flow of its own and gives what the flow has after it. */
export async function once(type, options, body = {}) {
  const { id } = await flow('Test', 'webhook', { method: 'POST', async: false, return: '$last' }, [{ key: 'step', type, options, x: 20, y: 1 }]);
  const result = await api('POST', `/flows/trigger/${id}`, body);
  // Directus 12 without a licence key holds a few flows only.
  await api('DELETE', `/flows/${id}`);
  return result;
}

/** The newest entry of a flow's log. */
export async function log(id) {
  const [entry] = await api('GET', `/revisions?filter[collection][_eq]=directus_flows&filter[item][_eq]=${id}&filter[activity][action][_eq]=run&sort=-id&limit=1&fields=data`);
  return entry?.data;
}

/** Waits until Directus has written this to its own log. */
export async function written(pattern) {
  for (let left = 30; left; left--) {
    if (pattern.test(run('docker', 'logs', 'directus'))) return;
    await wait(500);
  }
  throw new Error(`Not in the log of Directus: ${pattern}`);
}

/** Pictures of the Data Studio, when Playwright is installed. */
export async function pictures(version, shots) {
  let chromium;
  try { ({ chromium } = await import('playwright')); } catch { return console.log('No pictures: Playwright is not installed.'); }
  mkdirSync(join(ROOT, 'shots'), { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1.5 });
  await page.goto(`${URL_}/admin/login`);
  await page.fill('input[type=email], input[autocomplete=username]', ADMIN.email);
  await page.fill('input[type=password]', ADMIN.password);
  await page.keyboard.press('Enter');
  await page.waitForURL(url => !url.pathname.endsWith('/login'));
  for (const { name, language, flow: id, step, height = 900 } of shots) {
    await api('PATCH', '/users/me', { language, text_direction: language.startsWith('ar') ? 'rtl' : 'ltr' });
    await page.setViewportSize({ width: step ? 1280 : 1720, height });
    await page.goto(`${URL_}/admin/${version.startsWith('12') ? '' : 'settings/'}flows/${id}${step ? `/${step}` : ''}`);
    await page.waitForLoadState('networkidle');
    // Directus 11 asks for the project's owner here, and Directus 12 for a licence key first.
    const later = page.getByRole('button', { name: /^(Skip|Remind Later)$/ });
    while (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) {
      await later.click();
      await wait(1000);
    }
    const area = step ? page.locator('.v-drawer').last() : page.locator('body');
    await area.screenshot({ path: join(ROOT, 'shots', `${name}-${version}.png`) });
  }
  await browser.close();
}
