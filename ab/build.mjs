// One file, main.js, as Obsidian loads it. The word list goes in as text.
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
  legalComments: "inline",
  external: ["obsidian"],
  loader: { ".txt": "text" },
  banner: {
    js: `/*! Franco to Arabic ${version}, by ArabyBot (https://arabybot.com). MIT licence. Source: https://github.com/arabybot/obsidian-franco-to-arabic\n` +
      " * Word list: CC BY-SA 4.0, ArabyBot and FrequencyWords by Hermit Dave (https://github.com/hermitdave/FrequencyWords). */",
  },
});
