"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Check = void 0;
// The way in: takes the text of a .htaccess file, gives back what is wrong with it and what it does.
const Scanner_1 = require("./Scanner");
const Parser_1 = require("./Parser");
const Lint_1 = require("./Lint");
function Check(text) {
    const findings = [];
    if (text.charCodeAt(0) == 0xfeff) {
        findings.push({ level: "error", code: "bom", line: 1, words: [] });
        text = text.slice(1);
    }
    // Apache joins a line that ends in a backslash with the next one before it reads it
    const lines = text.split(/\r\n|\r|\n/), joined = [], from = [];
    for (let i = 0; i < lines.length; i++) {
        let line = lines[i];
        from.push(i + 1);
        while (line.endsWith("\\") && !line.endsWith("\\\\") && i + 1 < lines.length)
            line = line.slice(0, -1) + lines[++i];
        joined.push(line);
    }
    const parser = new Parser_1.Parser(new Scanner_1.Scanner(joined.join("\n") + "\n"));
    const lint = parser.lint = new Lint_1.Lint();
    parser.Parse();
    for (const error of parser.errors.list) {
        lint.findings.push({ level: "error", code: "syntax", line: error.line, words: [error.text] });
    }
    const place = (line) => from[Math.min(line, from.length) - 1];
    for (const f of lint.findings)
        findings.push({ ...f, line: place(f.line) });
    for (const e of lint.entries)
        e.line = place(e.line);
    const order = { error: 0, warning: 1, note: 2 };
    findings.sort((a, b) => a.line - b.line || order[a.level] - order[b.level]);
    return { findings, entries: lint.entries, lines: lines.length };
}
exports.Check = Check;
