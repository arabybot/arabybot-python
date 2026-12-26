// One file, main.js, as Obsidian loads it.
import { build } from "esbuild";
import { readFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync("manifest.json", "utf8"));
await build({
  entryPoints: ["src/main.ts"],
  outfile: "main.js",
  bundle: true,
  format: "cjs",
  target: "es2021",
  minify: true,
  charset: "utf8",
  external: ["obsidian"],
  banner: {
    js: `/*! Arabic Text Repair ${version}, by ArabyHost (https://arabyhost.com). MIT licence. Source: https://github.com/arabyhost/obsidian-arabic-text-repair */`,
  },
});
