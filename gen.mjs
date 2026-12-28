// Hashes made by our library for awkward passwords; PHP and WordPress judge them. Then the other way round.
import fs from "fs"; import { make, read, fits } from "./wphash.mjs";
const P = ["admin", "Tr0ub4dor&3", "كلمة سر عربية ٢٠٢٦", "  spaces around  ", "a'b\"c\\d$e", "x".repeat(72), "x".repeat(73) + "y", "ğüşıöç€😀", "0", "tab\tinside", "p4ss\u00a0word", "é".repeat(60)];
if (process.argv[2] === "make") {
  const out = [];
  for (const kind of ["wp", "phpass", "bcrypt", "phpbb", "md5"]) for (const p of P) out.push({ kind, p, h: await make(kind, p) });
  fs.writeFileSync("ours.json", JSON.stringify(out)); console.log(out.length, "made");
} else {
  let ok = 0, bad = 0; const L = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
  for (const { p, h } of L) for (const [q, want] of [[p, true], [p + "x", h.startsWith("$2") && Buffer.byteLength(p) >= 72 ? true : false]]) {
    const f = read(h), r = f && await fits(f, q); if (r === want) ok++; else { bad++; console.log("BAD", JSON.stringify(q).slice(0, 40), h, r, want); }
  }
  console.log(process.argv[3], "checked", ok, "ok", bad, "bad");
}
