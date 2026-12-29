import path from 'node:path'; import {execSync} from 'node:child_process';
const root = execSync('npm root -g').toString().trim();
const m = await import(path.join(root, '@earendil-works/pi-coding-agent/dist/index.js'));
console.log('exports', Object.keys(m).filter(k => /skill|package/i.test(k)).join(' '));
if (m.loadSkillsFromDir) {
  const r = m.loadSkillsFromDir({ dir: path.resolve('../pk/package/skills'), source: 'test' });
  console.log('SKILLS', JSON.stringify(r.skills.map(s => [s.name, s.description.length, s.filePath])));
  console.log('DIAGNOSTICS', JSON.stringify(r.diagnostics));
}
