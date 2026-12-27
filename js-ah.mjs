// what photo-privacy.ts sees in every photo of a folder, and the cleaned photos: node js-ah.mjs <folder> <out>
import { readPhoto, cleanPhoto } from "./js/photo-privacy.ts";
import fs from "node:fs"; import path from "node:path";
const [, , from, to] = process.argv; fs.mkdirSync(to, { recursive: true });
let ok = 0, bad = 0; const is = (what, got, want) => { if (JSON.stringify(got) === JSON.stringify(want)) ok++; else { bad++; console.log("WRONG", what, "\n  got ", JSON.stringify(got), "\n  want", JSON.stringify(want)); } };
for (const n of fs.readdirSync(from).sort()) {
  if (!/\.(jpe?g|png|webp)$/.test(n)) continue;
  const b = new Uint8Array(fs.readFileSync(path.join(from, n)));
  let r; try { r = await readPhoto(b); } catch (e) { console.log(n, "ERROR", e.message); bad++; continue; }
  console.log(`${n} ${r.width}x${r.height}: ${r.tells.map((t) => JSON.stringify(t)).join(" ") || "nothing"} | keeps ${r.keeps.join(",") || "-"} | thumb ${r.thumb?.length ?? "-"}`);
  const c = await cleanPhoto(b), a = await readPhoto(c);
  is(n + " tells after", a.tells, []); is(n + " keeps after", a.keeps, r.keeps); is(n + " size", [a.width, a.height], [r.width, r.height]);
  is(n + " twice", Buffer.from(await cleanPhoto(c)).equals(Buffer.from(c)), true);
  fs.writeFileSync(path.join(to, n), c);
}
console.log(`ok ${ok}, wrong ${bad}`); process.exit(bad ? 1 : 0);
