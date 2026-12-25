// Joins src/*.js into one script for pages without a bundler: window.TextareaProofreader.
import {mkdirSync, readFileSync, writeFileSync} from "node:fs";

const root = new URL("../", import.meta.url);
const text = (path) => readFileSync(new URL(path, root), "utf8");
const {version} = JSON.parse(text("package.json"));
const ORDER = ["arabic", "check", "words", "marks", "textarea"];
const body = ORDER.map((name) => text(`src/${name}.js`)
  .replace(/^import .+;\n/gm, "")
  .replace(/^export (async function|function|const|class) /gm, "$1 ")).join("\n");
if (/^\s*(import|export)\b/m.test(body)) throw new Error("build.mjs knows one-line imports and plain exports only");
const names = [...text("src/index.js").matchAll(/\{([^}]+)\}/g)].flatMap((m) => m[1].split(",").map((n) => n.trim())).sort();
const script = `/* textarea-proofreader ${version} | MIT | github.com/arabybot/textarea-proofreader */
(function (global) {
"use strict";

${body}
global.TextareaProofreader = {${names.join(", ")}};
const ready = () => attachAll();
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready);
else ready();
}(window));
`;
const files = {"textarea-proofreader.js": script, "textarea-proofreader.css": text("src/textarea-proofreader.css")};
mkdirSync(new URL("dist", root), {recursive: true});
for (const [name, content] of Object.entries(files)) {
  if (!process.argv.includes("--check")) writeFileSync(new URL(`dist/${name}`, root), content);
  else if (text(`dist/${name}`) !== content) throw new Error(`dist/${name} is old: run npm run build`);
}
