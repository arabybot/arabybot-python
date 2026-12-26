// Starts the real Joplin with a new, empty profile and the packed plugin, and gives a hold of its windows.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';

export const wait = ms => new Promise(go => setTimeout(go, ms));

/** Closes the notice of newer versions about the editor, which would be in the way of the pictures */
export const tidy = main => main.getByText('Keep it enabled').click({ timeout: 3000 }).catch(() => {});

export async function until(what, check, patience = 60000) {
  const end = Date.now() + patience;
  let error;
  while (Date.now() < end) {
    try {
      const found = await check();
      if (found) return found;
    } catch (one) { error = one; }
    await wait(150);
  }
  throw new Error(`Waited too long for ${what}${error ? `: ${error.message}` : ''}`);
}

/** Gives up on work that never answers, for example behind a message of the system that nobody closes */
export const within = (what, ms, work) => {
  let timer;
  const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`${what} took longer than ${ms / 1000} seconds`)), ms); });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
};

/** app is Joplin's program; id the plugin's; a new profile takes the language of the system, so that is what is set */
export async function start({ app, jpl, id, language = 'en_GB', port = 9333 }) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'joplin-'));
  fs.mkdirSync(path.join(profile, 'plugins'));
  fs.copyFileSync(jpl, path.join(profile, 'plugins', path.basename(jpl)));
  const child = spawn(app, ['--no-sandbox', `--remote-debugging-port=${port}`, '--disable-gpu', '--no-welcome', '--profile', profile], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, LANG: `${language}.UTF-8`, LC_ALL: `${language}.UTF-8`, LANGUAGE: language },
  });
  let output = '';
  child.stdout.on('data', part => { output += part; });
  child.stderr.on('data', part => { output += part; });
  try {
    const browser = await until('Joplin to start', () => chromium.connectOverCDP(`http://127.0.0.1:${port}`, { noDefaults: true }), 90000);
    const pages = () => browser.contexts().flatMap(one => one.pages());
    const main = await until('the main window', () => pages().find(one => /\/index\.html/.test(one.url())));
    const plugin = await until('the plugin', () => pages().find(one => one.url().includes(`pluginId=${encodeURIComponent(id)}`)));
    await until('the plugin to run', () => plugin.evaluate(() => typeof joplin !== 'undefined'));
    const stop = async () => {
      await within('closing', 5000, browser.close()).catch(() => {});
      child.kill();
      await wait(1500);
      child.kill('SIGKILL');
      child.stdout.destroy();
      child.stderr.destroy();
    };
    return {
      main, plugin, profile, stop, pages,
      log: () => (fs.existsSync(path.join(profile, 'log.txt')) ? fs.readFileSync(path.join(profile, 'log.txt'), 'utf8') : ''),
      post: (to, body) => plugin.evaluate(([a, b]) => joplin.data.post(a, null, b), [to, body]),
      put: (to, body) => plugin.evaluate(([a, b]) => joplin.data.put(a, null, b), [to, body]),
      get: (to, query) => plugin.evaluate(([a, b]) => joplin.data.get(a, b), [to, query]),
      remove: to => plugin.evaluate(a => joplin.data.delete(a), to),
    };
  } catch (error) {
    child.kill('SIGKILL');
    error.message += `\n${output.split('\n').filter(line => !/dbus|bus\.cc/.test(line)).join('\n').slice(-3000)}`;
    throw error;
  }
}
