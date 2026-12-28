// The way in: takes the text of a .htaccess file, gives back what is wrong with it and what it does.
import {Scanner} from "./Scanner";
import {Parser} from "./Parser";
import {Entry, Finding, Lint} from "./Lint";

export interface Report {
    findings: Finding[];
    entries: Entry[];
    lines: number;
}

export function Check(text: string): Report {
    const findings: Finding[] = [];
    if (text.charCodeAt(0) == 0xfeff) {
        findings.push({level: "error", code: "bom", line: 1, words: []});
        text = text.slice(1);
    }
    // Apache joins a line that ends in a backslash with the next one before it reads it
    const lines = text.split(/\r\n|\r|\n/), joined: string[] = [], from: number[] = [];
    for (let i = 0; i < lines.length; i++) {
        let line = lines[i];
        from.push(i + 1);
        while (line.endsWith("\\") && !line.endsWith("\\\\") && i + 1 < lines.length) line = line.slice(0, -1) + lines[++i];
        joined.push(line);
    }
    const parser = new Parser(new Scanner(joined.join("\n") + "\n"));
    const lint = parser.lint = new Lint();
    parser.Parse();
    for (const error of parser.errors.list) {
        lint.findings.push({level: "error", code: "syntax", line: error.line, words: [error.text]});
    }
    const place = (line: number) => from[Math.min(line, from.length) - 1];
    for (const f of lint.findings) findings.push({...f, line: place(f.line)});
    for (const e of lint.entries) e.line = place(e.line);
    const order = {error: 0, warning: 1, note: 2};
    findings.sort((a, b) => a.line - b.line || order[a.level] - order[b.level]);
    return {findings, entries: lint.entries, lines: lines.length};
}
