// Installs the packed addon in a new, small Storybook of each framework and opens one story.
// node frameworks.mjs <tarball> <package name> <panel id> <text expected in the panel> <out folder>
import { execSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(process.cwd() + '/')('@playwright/test');
const [, , tarball, name, panel, expected, out] = process.argv;
const HTML = '<p style="letter-spacing: 2px; margin-left: 12px">مرحبا, بكم</p>';
const V = '11.1.0';
const plain = (render, head = '') => ({ 'src/A.stories.js': `${head}\nexport default { title: 'A' };\nexport const B = { render: () => ${render} };\n` });
const kinds = {
  'react-vite': { deps: { react: '19', 'react-dom': '19' }, files: plain(`h('p', { style: { letterSpacing: 2, marginLeft: 12 } }, 'مرحبا, بكم')`, `import { createElement as h } from 'react';`) },
  'preact-vite': { deps: { preact: '10' }, files: plain(`h('p', { style: 'letter-spacing: 2px; margin-left: 12px' }, 'مرحبا, بكم')`, `import { h } from 'preact';`) },
  'vue3-vite': { deps: { vue: '3', '@vitejs/plugin-vue': 'latest' }, files: plain(`({ template: ${JSON.stringify(HTML)} })`) },
  'html-vite': { deps: {}, files: plain(`${JSON.stringify(HTML)}`) },
  'web-components-vite': { deps: { lit: '3' }, files: plain(`html\`${HTML}\``, `import { html } from 'lit';`) },
  'svelte-vite': {
    deps: { svelte: '5', '@sveltejs/vite-plugin-svelte': 'latest' },
    files: {
      'src/A.svelte': HTML,
      'src/A.stories.js': `import A from './A.svelte';\nexport default { title: 'A', component: A };\nexport const B = {};\n`,
      'vite.config.js': `import { svelte } from '@sveltejs/vite-plugin-svelte';\nexport default { plugins: [svelte()] };\n`,
    },
  },
};
const lines = [];
const browser = await chromium.launch();
async function look(url, label) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${url}/?path=/story/a--b&addonPanel=${panel}`);
  const ok = await page.getByText(expected).first().waitFor({ timeout: 30000 }).then(() => true, () => false);
  if (!ok) await page.screenshot({ path: `${out}/fw-${label}.png` });
  lines.push(`${label}: ${ok ? 'found' : 'NOT FOUND'}${errors.length ? ' errors: ' + errors.join(' | ').slice(0, 300) : ''}`);
  await page.close();
}
let port = 6100;
for (const [kind, { deps, files }] of Object.entries(kinds)) {
  const dir = `/tmp/fw/${kind}`;
  try {
    mkdirSync(`${dir}/src`, { recursive: true });
    mkdirSync(`${dir}/.storybook`);
    const all = {
      'package.json': JSON.stringify({ name: 'try', private: true, type: 'module', dependencies: { storybook: V, [`@storybook/${kind}`]: V, vite: '8', ...deps, [name]: `file:${tarball}` } }),
      '.storybook/main.js': `export default { framework: '@storybook/${kind}', stories: ['../src/*.stories.js'], addons: ['${name}'], core: { disableTelemetry: true } };\n`,
      ...files,
    };
    for (const [file, text] of Object.entries(all)) writeFileSync(`${dir}/${file}`, text);
    execSync('npm install --no-audit --no-fund && npx storybook build -o static', { cwd: dir, stdio: 'pipe' });
    port += 1;
    const server = spawn('npx', ['vite', 'preview', '--outDir', 'static', '--port', String(port), '--strictPort'], { cwd: dir, stdio: 'ignore', detached: true });
    await new Promise((r) => setTimeout(r, 4000));
    await look(`http://localhost:${port}`, kind);
    process.kill(-server.pid);
    if (kind === 'react-vite') {
      const dev = spawn('npx', ['storybook', 'dev', '--ci', '-p', '6190'], { cwd: dir, stdio: 'ignore', detached: true });
      await new Promise((r) => setTimeout(r, 15000));
      await look('http://localhost:6190', 'react-vite in development');
      process.kill(-dev.pid);
    }
  } catch (error) {
    lines.push(`${kind}: FAILED ${String(error.stderr || error.stdout || error).slice(-1500)}`);
  }
}
await browser.close();
console.log(lines.join('\n'));
process.exit(lines.every((l) => l.includes(': found')) ? 0 : 1);
