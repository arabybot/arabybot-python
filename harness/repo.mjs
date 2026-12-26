// The commands of each repository's own workflow, in its own folder
import { spawnSync } from "node:child_process";
import { cpSync, existsSync } from "node:fs";
spawnSync("pkill", ["-f", "harness/serve.mjs"]);
for (const d of ["a", "b"]) {
  const cwd = `${process.env.ROOT}/${d}`;
  for (const c of ["npm install --no-audit --no-fund --silent", "npm test --silent", "npm run types --silent", "npm run penpot --silent"]) {
    const r = spawnSync(c, { cwd, shell: true, encoding: "utf8", timeout: 240000 });
    console.log(`--- ${d}: ${c} -> ${r.status}`); const t = (r.stdout + r.stderr).split("\n").filter((l) => !/^(TAP|\s+---|\s+\.\.\.|\s+duration|\s+type)/.test(l)); console.log(t.slice(-60).join("\n"));
  }
  for (const f of ["order", "arabic", "updated", "findings", "shown"]) if (existsSync(`${cwd}/shots/${f}.png`)) cpSync(`${cwd}/shots/${f}.png`, `${process.env.OUT}/repo-${d}-${f}.png`);
}
