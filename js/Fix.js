"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Fix = void 0;
/** The file with this one thing put right, or undefined where only its owner can know what was meant. */
function Fix(text, finding) {
    if (finding.code == "bom")
        return text.replace(/^\ufeff/, "");
    const lines = text.split(/\r\n|\r|\n/), end = (/\r\n|\r|\n/.exec(text) || ["\n"])[0];
    const i = finding.line - 1, line = lines[i], [first, second, third] = finding.words;
    // a line that goes on below stands on several lines of the file: leave it to a person
    if (line === undefined || line.endsWith("\\"))
        return undefined;
    const swap = (from, to) => {
        const at = from ? line.indexOf(from) : -1;
        if (at < 0)
            return undefined;
        lines[i] = line.slice(0, at) + to + line.slice(at + from.length);
        return lines.join(end);
    };
    const put = (whole) => {
        lines[i] = whole;
        return lines.join(end);
    };
    switch (finding.code) {
        case "typo":
        case "dash":
        case "ruleSlash":
        case "expiresCapital":
            return swap(first, second);
        case "needsQuotes":
            return third ? swap(third.slice(1, -1), third) : undefined;
        case "curly":
            return put(line.replace(/[\u201c\u201d\u201e\u00ab\u00bb]/g, "\"").replace(/[\u2018\u2019]/g, "'"));
        case "flagSpace":
            return put(line.replace(/\[[^\]]*\](?=[^\]]*$)/, flags => flags.replace(/\s+/g, "")));
        case "noBracket":
            return put(line.replace(/\s*$/, ">"));
        case "sameLine": {
            const parts = /^(\s*)(<[^>]*>)\s*(.*?)\s*(<\/[^>]*>)\s*$/.exec(line);
            if (!parts)
                return undefined;
            const [, indent, open, inside, close] = parts;
            lines.splice(i, 1, indent + open, ...(inside ? [indent + "    " + inside] : []), indent + close);
            return lines.join(end);
        }
        case "comment": {
            // Apache has no comments at the end of a line, so it moves to a line of its own
            const at = line.indexOf(first);
            if (at < 1)
                return undefined;
            const indent = (/^\s*/.exec(line) || [""])[0];
            lines.splice(i, 1, indent + line.slice(at).trim(), line.slice(0, at).replace(/\s+$/, ""));
            return lines.join(end);
        }
        case "engineOff": {
            let at = i;
            while (at > 0 && /^\s*RewriteCond\b/i.test(lines[at - 1]))
                at--;
            lines.splice(at, 0, (/^\s*/.exec(line) || [""])[0] + "RewriteEngine On");
            return lines.join(end);
        }
        case "unclosed": {
            // it ends where its own block of lines does: at the first empty line, or with the file
            let last = i + 1, depth = 0;
            for (; last < lines.length && (lines[last].trim() || depth > 0); last++) {
                if (/^\s*<\/\w/.test(lines[last]))
                    depth--;
                else if (/^\s*<\w/.test(lines[last]))
                    depth++;
                if (depth < 0)
                    break;
            }
            if (depth > 0)
                last = lines.length;
            while (last > i + 1 && !lines[last - 1].trim())
                last--;
            lines.splice(last, 0, (/^\s*/.exec(line) || [""])[0] + second);
            return lines.join(end);
        }
    }
    return undefined;
}
exports.Fix = Fix;
