'use strict';
// Makes publish/<id>.jpl and publish/<id>.json out of src/. A .jpl file is a tar archive with index.js and manifest.json in it.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const from = path.join(root, 'src');
const dist = path.join(root, 'dist');
const publish = path.join(root, 'publish');
const manifest = JSON.parse(fs.readFileSync(path.join(from, 'manifest.json'), 'utf8'));
const pack = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
if (pack.version !== manifest.version) throw new Error(`package.json has version ${pack.version} and manifest.json ${manifest.version}`);

// Joplin runs one file, so the modules of src/ go into one, each in a function of its own.
const modules = {};
const add = name => {
  if (modules[name] !== undefined) return;
  modules[name] = fs.readFileSync(path.join(from, name), 'utf8');
  for (const [, wanted] of modules[name].matchAll(/require\('\.\/([^']+)'\)/g)) add(wanted);
};
add('index.js');
const body = Object.keys(modules).map(name => `${JSON.stringify('./' + name)}: function (module, exports, require) {\n${modules[name]}}`).join(',\n');
const bundle = `(() => {
const modules = {\n${body}\n};
const loaded = {};
const load = name => {
  if (!modules[name]) return require(name);
  if (!loaded[name]) {
    loaded[name] = { exports: {} };
    modules[name](loaded[name], loaded[name].exports, load);
  }
  return loaded[name].exports;
};
load('./index.js');
})();
`;

for (const folder of [dist, publish]) {
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder);
}
fs.writeFileSync(path.join(dist, 'index.js'), bundle);
fs.copyFileSync(path.join(from, 'manifest.json'), path.join(dist, 'manifest.json'));
fs.cpSync(path.join(from, 'dialog'), path.join(dist, 'dialog'), { recursive: true });
fs.copyFileSync(path.join(root, 'LICENSE'), path.join(dist, 'LICENSE'));

// The archive is written here, not by the system's tar, so that the same source gives the same file on every computer.
function archive(folder) {
  const parts = [];
  for (const name of fs.readdirSync(folder, { recursive: true }).map(one => one.split(path.sep).join('/')).sort()) {
    const file = path.join(folder, name);
    if (!fs.statSync(file).isFile()) continue;
    const content = fs.readFileSync(file);
    const head = Buffer.alloc(512);
    const octal = (number, digits) => number.toString(8).padStart(digits, '0') + '\0';
    head.write(name, 0, 100, 'utf8');
    head.write(octal(0o644, 7), 100);
    head.write(octal(0, 7), 108); // no user and no group
    head.write(octal(0, 7), 116);
    head.write(octal(content.length, 11), 124);
    head.write(octal(1767225600, 11), 136); // 1 January 2026
    head.write('        ', 148);
    head.write('0', 156);
    head.write('ustar\0' + '00', 257);
    head.write(octal(head.reduce((sum, byte) => sum + byte, 0), 6) + ' ', 148);
    parts.push(head, content, Buffer.alloc((512 - (content.length % 512)) % 512));
  }
  return Buffer.concat([...parts, Buffer.alloc(1024)]);
}

const jpl = path.join(publish, manifest.id + '.jpl');
fs.writeFileSync(jpl, archive(dist));
manifest._publish_hash = 'sha256:' + crypto.createHash('sha256').update(fs.readFileSync(jpl)).digest('hex');
let commit = '';
try { commit = 'main:' + execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* not a repository */ }
manifest._publish_commit = commit;
fs.writeFileSync(path.join(publish, manifest.id + '.json'), JSON.stringify(manifest, null, '\t') + '\n');
console.log(`${path.basename(jpl)}: ${fs.statSync(jpl).size} bytes, ${Object.keys(modules).length} modules`);
