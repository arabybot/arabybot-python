import {Token} from "./Scanner";
import {ALLOWED, SERVER_ONLY} from "./Directives";
import {ReadExpression} from "./ReadExpression";

/** One word after a directive. "open" is a quoted one that never ends. */
export class Arg {
    constructor(public kind: "word" | "quoted" | "open" | "comment", public text: string, public token: Token) {
    }
}

/** Takes the quotes off: inside them \" is a quote and \\ a backslash, and nothing else changes. */
export function Unquote(text: string): string {
    const quote = text[0];
    return text.slice(1, -1).replace(/\\(["'\\])/g, (all, ch) => ch == quote || ch == "\\" ? ch : all);
}

export type Level = "error" | "warning" | "note";

/** One remark. The page turns code and words into a sentence in the visitor's language. */
export interface Finding {
    level: Level;     // error: Apache answers 500 for every page of the folder
    code: string;
    line: number;     // a line of the joined text; Check.ts turns it into a line of the file
    words: string[];
}

/** One directive or section, for the line-by-line explanation. */
export interface Entry {
    line: number;
    name: string;
    args: string[];
    depth: number;
    section: boolean;
}

const names = new Map<string, { name: string, module: string, section: boolean, here: boolean }>();
for (const [table, here] of [[ALLOWED, true], [SERVER_ONLY, false]] as const) {
    for (const module in table) {
        for (const word of table[module].split(" ")) {
            const section = word[0] == "<", name = section ? word.slice(1) : word;
            names.set(name.toLowerCase(), {name, module, section, here});
        }
    }
}

// Names from modules that Apache itself does not ship, with the module they need.
const EXTRA: [RegExp, string][] = [
    [/^php_(value|flag)$/i, "mod_php"], [/^passenger/i, "Phusion Passenger"], [/^rails/i, "Phusion Passenger"],
    [/^(sec[a-z]+|<?secif)/i, "ModSecurity"], [/^modpagespeed/i, "mod_pagespeed"], [/^(lsapi_|cachelookup|cachekey|esi|litemage|lscache)/i, "LiteSpeed"],
    [/^wsgi/i, "mod_wsgi"], [/^suphp/i, "suPHP"], [/^fcgid/i, "mod_fcgid"], [/^security?/i, "ModSecurity"], [/^geoip/i, "mod_geoip"],
    [/^maxmind/i, "mod_maxminddb"], [/^brotli/i, "mod_brotli"], [/^shib/i, "Shibboleth"], [/^oidc/i, "mod_auth_openidc"], [/^mod_gzip/i, "mod_gzip"],
    [/^perl/i, "mod_perl"], [/^python/i, "mod_python"], [/^h264/i, "mod_h264_streaming"], [/^xsendfile/i, "mod_xsendfile"], [/^hotlink/i, ""],
];

// How many words a directive takes: [from, to].
const MANY = 999;
const COUNT: { [name: string]: [number, number] } = {
    acceptpathinfo: [1, 1], adddefaultcharset: [1, 1], addcharset: [2, MANY], addencoding: [2, MANY], addhandler: [2, MANY], addlanguage: [2, MANY],
    addoutputfilter: [2, MANY], addoutputfilterbytype: [2, MANY], addtype: [2, MANY], authname: [1, 1], authtype: [1, 1], authuserfile: [1, 1], authgroupfile: [1, 1],
    directoryindex: [0, MANY], directoryslash: [1, MANY], errordocument: [2, 2], expiresactive: [1, MANY], expiresbytype: [2, 2], expiresdefault: [1, 1],
    fallbackresource: [1, 1], fileetag: [0, MANY], forcetype: [1, 1], limitrequestbody: [1, 1], options: [0, MANY], php_flag: [2, 2], php_value: [2, 2],
    redirect: [1, 3], redirectmatch: [2, 3], redirectpermanent: [2, 2], redirecttemp: [2, 2], removehandler: [1, MANY], removetype: [1, MANY], removeencoding: [1, MANY],
    rewritebase: [1, 1], rewriteengine: [1, MANY], satisfy: [1, 1], serversignature: [1, 1], sethandler: [1, 2], setoutputfilter: [1, 1], setenv: [1, 2],
    setenvif: [3, MANY], setenvifnocase: [3, MANY], browsermatch: [2, MANY], browsermatchnocase: [2, MANY], setenvifexpr: [2, MANY], unsetenv: [1, MANY], passenv: [1, MANY],
    indexignore: [1, MANY], indexoptions: [1, MANY], adddescription: [2, MANY], rewriteoptions: [1, MANY], indexorderdefault: [2, 2], headername: [1, 1], readmename: [1, 1], defaultlanguage: [1, 1],
    sslrequiressl: [0, 0], indexignorereset: [1, 1], allow: [2, MANY], deny: [2, MANY], order: [1, 1], require: [1, MANY],
    files: [1, 2], filesmatch: [1, 1], if: [1, 1], elseif: [1, 1], else: [0, 0], ifmodule: [1, 1], ifdefine: [1, 1], iffile: [1, 1], ifversion: [1, 2], limit: [1, MANY], limitexcept: [1, MANY],
    requireall: [0, 0], requireany: [0, 0], requirenone: [0, 0],
};
const ON_OFF = /^(rewriteengine|expiresactive|directoryslash|php_flag)$/;
const VALUES: { [name: string]: RegExp } = {
    serversignature: /^(on|off|email)$/i, acceptpathinfo: /^(on|off|default)$/i, satisfy: /^(all|any)$/i,
};
const ETAG = /^[+-]?(all|none|inode|mtime|size|digest)$/i;
const CODES = /^(1(0[0-3])|2(0[0-8]|26)|3(0[0-8])|4(0\d|1\d|2[1-689]|31|51)|5(0[0-8]|1[01]))$/;
const OPTIONS = /^(all|none|indexes|includes|includesnoexec|followsymlinks|symlinksifownermatch|execcgi|multiviews)$/i;
const PROVIDERS = /^(all|env|method|expr|local|ip|host|forward-dns|user|group|valid-user|valid-group|file-owner|file-group|ldap-[a-z-]+|dbm-[a-z-]+|dbd-[a-z-]+|ssl|ssl-verify-client)$/;
const FLAGS = /^(b|backrefescaping|bctls|bne|backrefnoplus|bnp|c|chain|co|cookie|dpi|discardpath|e|env|end|f|forbidden|g|gone|h|handler|l|last|n|next|nc|nocase|ne|noescape|ns|nosubreq|p|proxy|pt|passthrough|qsa|qsappend|qsd|qsdiscard|qsl|qslast|r|redirect|s|skip|t|type|unsafeallow3f|unsafeprefixstat|unsafeprefixstatus|unc)$/i;
const CONDITION_FLAGS = /^(nc|nocase|or|ornext|nv|novary)$/i;
const HEADER_ACTIONS: { [action: string]: [number, number] } = {
    set: [2, 3], setifempty: [2, 3], append: [2, 3], add: [2, 3], merge: [2, 3], unset: [1, 2], echo: [1, 2], edit: [3, 4], "edit*": [3, 4], note: [2, 3],
};
const REWRITE_OPTIONS = /^(inherit(before|down|downbefore)?|ignoreinherit|allownoslash|allowanyuri|mergebase|ignorecontextinfo|legacyprefixdocroot|legacycookiedomain|unsafeprefixstat|unsafeallow3f|longurloptimization|maxredirects=\d+)$/i;
const INDEX_OPTIONS = /^([+-]?(none|fancyindexing|foldersfirst|htmltable|iconsarelinks|ignorecase|ignoreclient|scanhtmltitles|showforbidden|suppress(columnsorting|description|htmlpreamble|icon|lastmodified|rules|size)|trackmodified|versionsort|xhtml|useolddateformat|addaltclass|iconheight|iconwidth|namewidth|descriptionwidth)|\+?(iconheight|iconwidth)=\d+|\+?(namewidth|descriptionwidth)=(\d+|\*)|(charset|type)=.+)$/i;
const FILTERS = /^(deflate|inflate|includes(noexec)?|brotli_compress|substitute|rate_limit|reflector|sed|buffer|xml2enc|proxy-html|content_length|charset|php|chunk)$/i;
const CURLY = /[\u201c\u201d\u201e\u2018\u2019\u00ab\u00bb]/;

export class Lint {
    public findings: Finding[] = [];
    public entries: Entry[] = [];
    private open: { token: Token, name: string, args: Arg[] }[] = [];
    private afterIf: boolean[] = [];        // for each depth: does an <Else> have its <If> here?
    private engine?: Token;
    private firstRule?: Token;
    private conditions = 0;
    private condition?: Token;
    private oldAccess?: Token;
    private newAccess?: Token;
    private authType = false;
    private needsLogin?: Token;
    private visitors = "";      // the search engines a condition of the next rule looks for

    private Say(level: Level, code: string, at: Token, ...words: string[]) {
        // a part for another version of Apache, or for a server started with a certain switch: this one skips it
        if (level == "error" && this.open.some(s => /^if(version|define)$/i.test(s.name))) level = "warning";
        this.findings.push({level, code, line: at.line, words});
    }

    // ---------------------------------------------------------------- sections

    public IsOpen(name: string): boolean {
        return this.open.some(section => section.name.toLowerCase() == name.toLowerCase());
    }

    public Closes(name: string): boolean {
        const last = this.open[this.open.length - 1];
        return !!last && last.name.toLowerCase() == name.toLowerCase();
    }

    public Open(t: Token, name: string, args: Arg[]) {
        this.entries.push({line: t.line, name: "<" + name, args: args.map(a => a.text), depth: this.open.length, section: true});
        if (/^else(if)?$/i.test(name) && !this.afterIf[this.open.length]) this.Say("error", "elseAlone", t, "<" + name + ">");
        this.open.push({token: t, name, args});
        this.afterIf[this.open.length] = false;
        const known = names.get(name.toLowerCase());
        if (!known || !known.section) return this.Unknown(t, "<" + name, true);
        if (!known.here) return this.Say("error", "notHere", t, "<" + known.name + ">");
        // <IfModule x>Header set A b</IfModule>: to Apache all of this is the name of a module
        if (args.some(a => a.kind == "word" && a.text.includes("</"))) return this.Say("error", "sameLine", t, "<" + known.name + ">");
        // Apache looks for the last > of the line and does not read what comes after it
        let end = args.length - 1;
        while (end >= 0 && (args[end].kind != "word" || !args[end].text.endsWith(">"))) end--;
        if (end >= 0 && end < args.length - 1 && !args.slice(end + 1).some(a => a.text.includes(">"))) {
            this.Say("note", args[end + 1].kind == "comment" ? "comment" : "afterBracket", t, args.slice(end + 1).map(a => a.text).join(" "));
            args.length = end + 1;
        }
        const last = args[args.length - 1];
        if (!last || last.kind == "comment" || !last.text.endsWith(">") || last.kind == "quoted") {
            return this.Say("error", "noBracket", t, "<" + known.name);
        }
        last.text = last.text.slice(0, -1);
        if (!last.text) args.pop();
        if (!this.Count(t, "<" + known.name + ">", name.toLowerCase(), args)) return;
        if (/^filesmatch$/i.test(name)) this.Pattern(args[0]);
        if (/^files$/i.test(name) && args.length == 2) args[0].text == "~" ? this.Pattern(args[1]) : this.Say("error", "count", t, "<Files>", "1", "2");
        if (/^(else)?if$/i.test(name)) this.Expression(args[0]);
    }

    public Close(t: Token, args: Arg[]) {
        const {name} = this.open.pop()!;
        this.afterIf[this.open.length] = /^(else)?if$/i.test(name);
        if (!args.length || !args[0].text.startsWith(">") && args.every(a => !a.text.includes(">"))) this.Say("error", "noBracket", t, t.val);
        else if (args.length > 1 || args[0].text != ">" || args[0].token.col != t.col + t.val.length) this.Say("error", "afterTag", t, t.val + ">");
    }

    public Unclosed() {
        const {token, name} = this.open.pop()!;
        // Apache forgives an open <IfModule> at the end of the file, but only when the module is there
        this.Say(/^if(module|define|version|file)$/i.test(name) ? "warning" : "error", "unclosed", token, "<" + name + ">", "</" + name + ">");
    }

    public Stray(t: Token, name: string) {
        this.Say("error", "stray", t, "</" + name + ">", "<" + name + ">");
    }

    // -------------------------------------------------------------- directives

    public Directive(t: Token, args: Arg[]) {
        const name = t.val, key = name.toLowerCase();
        this.entries.push({line: t.line, name, args: args.map(a => a.text), depth: this.open.length, section: false});
        const known = names.get(key);
        if (/^php_admin_(value|flag)$/.test(key)) return this.Say("error", "notHere", t, name);
        if (/^php_value$/.test(key) && args.length == 2 && /^auto_(prepend|append)_file$/i.test(args[0].text)) {
            this.Say("warning", "prepend", t, args[1].text);
        }
        if (!known || known.section) return this.Unknown(t, name, false);
        if (!known.here) return this.Say("error", "notHere", t, known.name);

        // mod_rewrite reads its line by itself and ignores what is left at the end
        const rewrite = key == "rewriterule" || key == "rewritecond";
        const comment = args.find(a => a.kind == "comment");
        const forgiven = ON_OFF.test(key) && key != "php_flag";
        if (comment && !(rewrite && args.indexOf(comment) < 2)) {
            this.Say(forgiven || rewrite && args.indexOf(comment) > 2 ? "note" : "error", "comment", t, comment.text);
            if (!rewrite && !forgiven) return;
            args = args.slice(0, args.indexOf(comment));
        }
        const curly = args.find(a => CURLY.test(a.text));
        if (curly) this.Say("warning", "curly", t, curly.text);
        const unended = args.find(a => a.kind == "open");
        if (unended) this.Say(key == "errordocument" ? "note" : "warning", "quote", t, unended.token.val);
        if (rewrite) return key == "rewriterule" ? this.Rule(t, args) : this.Condition(t, args);
        if (key == "header" || key == "requestheader") return this.Header(t, args);
        if (!this.Count(t, known.name, key, args)) return;
        if (ON_OFF.test(key)) {
            const value = args[key == "php_flag" ? 1 : 0].text;
            if (!/^(on|off)$/i.test(value)) return this.Say("error", "onOff", t, known.name, value);
        }
        if (VALUES[key] && !VALUES[key].test(args[0].text)) return this.Say("error", "value", t, known.name, args[0].text);
        if (!args.length && /^(options|directoryindex|fileetag)$/.test(key)) return this.Say("warning", "empty", t, known.name);
        const check = this.checks[key];
        if (check) check.call(this, t, args);
    }

    private Unknown(t: Token, name: string, section: boolean) {
        for (const [pattern, module] of EXTRA) {
            if (!section && pattern.test(name)) {
                const inside = this.open.some(s => /^(if|ifmodule)$/i.test(s.name));
                if (module == "mod_php") return this.Say(inside ? "note" : "warning", "php", t, name);
                return this.Say(inside ? "note" : "warning", "extra", t, name, module);
            }
        }
        const bare = name.replace(/^</, "").toLowerCase();
        let best = "", distance = bare.length > 6 ? 3 : 2;
        for (const [key, known] of names) {
            const d = known.here && known.section == section ? Distance(bare, key) : 9;
            if (d < distance) [best, distance] = [(section ? "<" : "") + known.name, d];
        }
        const inside = this.open.slice(0, section ? -1 : undefined).some(s => /^ifmodule$/i.test(s.name));
        this.Say(inside && !best && name != "<" ? "warning" : "error", best ? "typo" : "unknown", t, name, best);
    }

    private Count(t: Token, shown: string, key: string, args: Arg[]): boolean {
        const [from, to] = COUNT[key] || [0, MANY];
        if (args.length >= from && args.length <= to) return true;
        const quote = args.length > to && to > 0 && args.slice(to - 1).every(a => a.kind == "word");
        this.Say("error", args.length < from ? "tooFew" : quote ? "needsQuotes" : "tooMany", t, shown,
            args.length < from ? String(from) : String(to), quote ? "\"" + args.slice(to - 1).map(a => a.text).join(" ") + "\"" : "");
        return false;
    }

    /** Only what is wrong in every kind of regular expression: a bracket that never closes, a + after nothing. */
    private Pattern(arg: Arg) {
        const pattern = arg.text.replace(/^!/, "");
        if (/\(\?[^:=!]|\[\[:|\\Q|[+*?}]\+|\\[AzZGKRXhHvV]/.test(pattern)) return;
        try {
            new RegExp(pattern);
        } catch (e) {
            const message = String(e);
            if (/unterminated (group|character class|parenthetical)|unmatched|nothing to repeat|missing \)/i.test(message)) {
                this.Say("error", "pattern", arg.token, arg.text);
            }
        }
    }

    private Expression(arg: Arg) {
        const problem = ReadExpression(arg.text);
        if (problem !== undefined) this.Say("error", "expression", arg.token, arg.text, problem);
    }

    // ------------------------------------------------------------- mod_rewrite

    private Flags(t: Token, arg: Arg | undefined, more: Arg | undefined, allowed: RegExp): string[] | undefined {
        if (!arg) return [];
        const text = arg.text;
        if (text[0] != "[" || !text.endsWith("]")) {
            const spaced = text[0] == "[" && !!more;
            this.Say("error", spaced ? "flagSpace" : "flagBrackets", t, spaced ? text + " " + more!.text : text);
            return undefined;
        }
        const flags = text.slice(1, -1).split(",").map(f => f.trim());
        for (const flag of flags) {
            const [name, value] = flag.split("=");
            if (!name) {
                this.Say("error", "flagEmpty", t, text);
                return undefined;
            }
            if (!allowed.test(name)) {
                this.Say("error", "flag", t, name);
                return undefined;
            }
            if (/^(r|redirect)$/i.test(name) && value && !/^(permanent|temp|seeother|[1-5]\d\d)$/.test(value)) {
                this.Say("error", "status", t, value);
                return undefined;
            }
        }
        return flags.map(f => f.toLowerCase());
    }

    private Condition(t: Token, args: Arg[]) {
        this.conditions++;
        this.condition = t;
        if (args.length < 2) return this.Say("error", "tooFew", t, "RewriteCond", "2");
        const flags = this.Flags(t, args[2], args[3], CONDITION_FLAGS);
        if (!flags) return;
        const test = args[0].text, pattern = args[1];
        const engines = /HTTP_(USER_AGENT|REFERER)/i.test(test) && /google|bing|yahoo|yandex/i.exec(pattern.text);
        if (engines && pattern.text[0] != "!") this.visitors = engines[0];
        if (test.toLowerCase() == "expr") return this.Expression(pattern);
        if (!/%|\$|^expr/i.test(test)) this.Say("warning", "conditionText", t, test);
        if (!/^!?(-[a-z]+$|-(eq|ne|lt|le|gt|ge)|[<>=])/i.test(pattern.text)) this.Pattern(pattern);
    }

    private Rule(t: Token, args: Arg[]) {
        const conditions = this.conditions, visitors = this.visitors, name = "RewriteRule";
        this.conditions = 0;
        this.visitors = "";
        this.condition = undefined;
        this.firstRule = this.firstRule || t;
        if (args.length < 2) return this.Say("error", "tooFew", t, name, "2");
        const flags = this.Flags(t, args[2], args[3], FLAGS);
        if (!flags) return;
        const pattern = args[0].text, target = args[1].text;
        this.Pattern(args[0]);
        if (/^!?\^\//.test(pattern)) this.Say("warning", "ruleSlash", t, pattern, pattern.replace("^/", "^"));
        const away = /^https?:\/\//i.test(target);
        if (away && !conditions && /^https?:\/\/%\{(HTTP_HOST|SERVER_NAME)\}/i.test(target) && /^(\^?\(?\.\*\)?\$?|\^)$/.test(pattern)) {
            this.Say("warning", "loop", t, target.replace(/%\{(HTTP_HOST|SERVER_NAME)\}.*/i, "").toLowerCase());
        }
        if (visitors && /^https?:\/\/[^%$]/i.test(target)) this.Say("warning", "cloaking", t, visitors, target);
        const redirect = flags.find(f => /^(r|redirect)\b/.test(f));
        if (redirect && !flags.some(f => /^(l|last|end)$/.test(f))) this.Say("note", "redirectLast", t);
        if (flags.some(f => /^(p|proxy)$/.test(f))) this.Say("warning", "proxy", t);
    }

    // ------------------------------------------------------------ mod_headers

    private Header(t: Token, args: Arg[]) {
        const name = t.val;
        let rest = args;
        if (rest[0] && /^(always|onsuccess|early)$/i.test(rest[0].text)) rest = rest.slice(1);
        const action = rest[0] ? rest[0].text.toLowerCase() : "";
        const count = HEADER_ACTIONS[action];
        if (!count) return this.Say("error", rest.length ? "headerAction" : "tooFew", t, rest.length ? action : name, "2");
        rest = rest.slice(1);
        if (action == "unset" && !rest.length) return this.Say("warning", "empty", t, name + " " + action);
        if (rest.length < count[0]) return this.Say("error", "tooFew", t, name + " " + action, String(count[0] + 1));
        const last = rest[rest.length - 1];
        const extra = rest.length > count[0] && /^(env=|expr=|early$)/i.test(last.text);
        if (rest.length > count[0] && !extra) {
            const value = rest.slice(count[0] - 1).map(a => a.text).join(" ");
            return this.Say("error", "needsQuotes", t, name + " " + action, String(count[0] + 1), "\"" + value + "\"");
        }
        if (/^edit/.test(action)) this.Pattern(rest[1]);
        else if (rest[1] && action != "echo" && !/^expr=/i.test(rest[1].text)) {
            // %t, %D, %{NAME}e and a few more stand for something, a plain % is written %%
            for (const [all, , letter] of rest[1].text.matchAll(/%(\{[^}]*\})?([^])?/g)) {
                if (letter !== undefined && !/[%tDlibes]/.test(letter)) return this.Say("error", "percent", t, rest[1].text, all);
            }
        }
        if (extra && /^expr=/i.test(last.text)) this.Expression(new Arg("quoted", last.text.slice(5), last.token));
    }

    // -------------------------------------------------------------- the others

    private checks: { [name: string]: (t: Token, args: Arg[]) => void } = {
        options(t, args) {
            const signs = args.filter(a => /^[+-]/.test(a.text)).length;
            for (const arg of args) {
                const word = arg.text.replace(/^[+-]/, "");
                if (/^[\u2010-\u2015\u2212]/.test(word)) return this.Say("error", "dash", t, arg.text, "-" + word.slice(1));
                if (!OPTIONS.test(word)) return this.Say("error", "option", t, arg.text);
            }
            const whole = args.find(a => /^[+-](all|none)$/i.test(a.text));
            if (whole) return this.Say("error", "optionWhole", t, whole.text);
            if (signs && signs < args.length) return this.Say("error", "optionSigns", t, args.map(a => a.text).join(" "));
            if (args.some(a => /^\+?indexes$/i.test(a.text))) this.Say("note", "listing", t);
        },
        rewriteengine(t, args) {
            if (/^on$/i.test(args[0].text)) this.engine = t;
        },
        rewriteoptions(t, args) {
            const bad = args.find(a => !REWRITE_OPTIONS.test(a.text));
            if (bad) this.Say("error", "value", t, "RewriteOptions", bad.text);
        },
        indexoptions(t, args) {
            const bad = args.find(a => !INDEX_OPTIONS.test(a.text));
            if (bad) this.Say("error", "value", t, "IndexOptions", bad.text);
        },
        addoutputfilterbytype(t, args) {
            const bad = args[0].text.split(";").find(name => !FILTERS.test(name));
            if (bad) this.Say("error", "value", t, "AddOutputFilterByType", bad);
        },
        rewritebase(t, args) {
            if (args[0].text[0] != "/") this.Say("error", "baseSlash", t, args[0].text);
        },
        order(t, args) {
            this.Old(t);
            if (!/^(allow,deny|deny,allow|mutual-failure)$/i.test(args[0].text)) this.Say("error", "order", t, args[0].text);
        },
        allow: AllowOrDeny,
        deny: AllowOrDeny,
        require(t, args) {
                this.newAccess = this.newAccess || t;
            let list = args;
            if (/^not$/i.test(list[0].text)) {
                list = list.slice(1);
                const around = [...this.open].reverse().find(s => /^require/i.test(s.name));
                if (!around || /^requireany$/i.test(around.name)) return this.Say("error", "requireNot", t);
                if (!list.length) return this.Say("error", "tooFew", t, "Require", "2");
            }
            const provider = list[0].text;
            if (!PROVIDERS.test(provider)) return this.Say("error", "provider", t, list[0].text);
            if (provider == "all" && !(list.length == 2 && /^(granted|denied)$/i.test(list[1].text))) return this.Say("error", "requireAll", t);
            if (provider == "ip") {
                if (list.length < 2) return this.Say("error", "tooFew", t, "Require ip", "2");
                const bad = list.slice(1).find(a => !IsAddress(a.text));
                if (bad) return this.Say("error", "address", t, bad.text);
            }
            if (provider == "expr") {
                // here the line is taken as it stands, and one pair of quotes around all of it is allowed
                const text = list.length == 2 ? list[1].text : list.slice(1).map(a => a.token.val).join(" ");
                return this.Expression(new Arg("quoted", text, t));
            }
            if (/^(user|group|valid-user)$/.test(provider)) this.needsLogin = this.needsLogin || t;
        },
        authtype() {
            this.authType = true;
        },
        errordocument(t, args) {
            const [code, target] = args.map(a => a.text);
            if (!CODES.test(code)) return this.Say("error", "errorCode", t, code);
            if (!/^[45]/.test(code)) return this.Say("warning", "errorCode", t, code);
            if (/^https?:\/\//i.test(target)) this.Say("warning", "errorAway", t, code, target);
        },
        redirect(t, args) {
            Redirect.call(this, t, args, false);
        },
        redirectmatch(t, args) {
            Redirect.call(this, t, args, true);
        },
        redirectpermanent(t, args) {
            Redirect.call(this, t, args, false, true);
        },
        redirecttemp(t, args) {
            Redirect.call(this, t, args, false, true);
        },
        addhandler: Scripts,
        addtype: Scripts,
        expiresdefault(t, args) {
            Expires.call(this, t, args[0]);
        },
        expiresbytype(t, args) {
            Expires.call(this, t, args[1]);
        },
        setenvif(t, args) {
            this.Pattern(args[1]);
        },
        setenvifnocase(t, args) {
            this.Pattern(args[1]);
        },
        browsermatch(t, args) {
            this.Pattern(args[0]);
        },
        browsermatchnocase(t, args) {
            this.Pattern(args[0]);
        },
        setenvifexpr(t, args) {
            this.Expression(args[0]);
        },
        fileetag(t, args) {
            const bad = args.find(a => !ETAG.test(a.text));
            if (bad) this.Say("error", "value", t, "FileETag", bad.text);
        },
        indexorderdefault(t, args) {
            const [way, by] = args.map(a => a.text);
            if (!/^(ascending|descending)$/i.test(way)) return this.Say("error", "value", t, "IndexOrderDefault", way);
            if (!/^(name|date|size|description)$/i.test(by)) this.Say("error", "value", t, "IndexOrderDefault", by);
        },
        limitrequestbody(t, args) {
            if (!/^\d+$/.test(args[0].text)) this.Say("error", "number", t, "LimitRequestBody", args[0].text);
        },
    };

    public Remark(code: string, t: Token, ...words: string[]) {
        this.Say("warning", code, t, ...words);
    }

    public Error(code: string, t: Token, ...words: string[]) {
        this.Say("error", code, t, ...words);
    }

    public CheckPattern(arg: Arg) {
        this.Pattern(arg);
    }

    public Old(t: Token) {
        // <IfModule !mod_authz_core.c> Order ... </IfModule> is how one file serves Apache 2.2 and 2.4
        if (this.open.some(s => /^if(module|version)$/i.test(s.name) && s.args.some(a => /^!|^</.test(a.text) || /access_compat/i.test(a.text)))) return;
        this.oldAccess = this.oldAccess || t;
    }

    /** The whole file was read. */
    public End() {
        if (this.firstRule && !this.engine) this.Say("warning", "engineOff", this.firstRule);
        if (this.condition) this.Say("warning", "conditionAlone", this.condition);
        if (this.oldAccess) this.Say(this.newAccess ? "warning" : "note", this.newAccess ? "accessMixed" : "accessOld", this.oldAccess);
        if (this.needsLogin && !this.authType) this.Say("warning", "noAuthType", this.needsLogin);
    }
}

function AllowOrDeny(this: Lint, t: Token, args: Arg[]) {
    this.Old(t);
    if (!/^from$/i.test(args[0].text)) this.Error("from", t, t.val, args[0].text);
    for (const {text} of args.slice(1)) {
        if (/^\d[\d.]*(\/.*)?$/.test(text) && !IsAddress(text)) return this.Error("address", t, text);
    }
}

function Redirect(this: Lint, t: Token, args: Arg[], match: boolean, fixed = false) {
    const texts = args.map(a => a.text);
    let status = "302", i = 0;
    if (!fixed && texts.length > 1 && /^(permanent|temp|seeother|gone|\d+)$/i.test(texts[0])) {
        status = texts[0].toLowerCase();
        i = 1;
        if (/^\d+$/.test(status) && !/^[1-5]\d\d$/.test(status)) return this.Error("status", t, texts[0]);
    }
    const from = texts[i], to = texts[i + 1];
    const gone = status == "gone" || /^[^3]\d\d$/.test(status);
    if (match) this.CheckPattern(args[i]);
    // one address only: Apache sends every page of the folder there
    if (!gone && !to) return this.Remark("redirectAll", t, from);
    if (!match && from[0] != "/") return this.Remark("redirectFrom", t, from);
    if (gone && to) return this.Error("redirectGone", t, status);
    if (to && !match && !/^([a-z][a-z0-9+.-]*:|\/)/i.test(to)) return this.Error("redirectUrl", t, to);
}

function Scripts(this: Lint, t: Token, args: Arg[]) {
    if (!/php|cgi-script/i.test(args[0].text)) return;
    const media = args.slice(1).find(a => /^\.?(jpe?g|png|gif|webp|ico|svg|txt|css|js|pdf)$/i.test(a.text));
    if (media) this.Remark("phpInImages", t, media.text);
}

// As mod_expires reads it: a unit may be cut short, "1 mon" is "1 months".
const UNITS = ["years", "months", "weeks", "days", "hours", "minutes", "seconds"];

function Expires(this: Lint, t: Token, arg: Arg) {
    const text = arg.text.trim();
    if (/^[AM]/.test(text)) {        // the old form, A300. "Access plus 1 month" is read as A and nothing
        if (!/^[AM]\d+$/.test(text)) this.Remark("expiresCapital", t, text, text[0].toLowerCase() + text.slice(1));
        return;
    }
    const words = text.split(/\s+/);
    let good = /^(access|now|modification)$/i.test(words[0]), i = 1;
    if (/^plus$/i.test(words[1] || "")) i++;
    for (; good && i < words.length; i += 2) {
        const unit = (words[i + 1] || "").toLowerCase();
        good = /^\d/.test(words[i]) && !!unit && UNITS.some(u => u.startsWith(unit));
    }
    if (!good) this.Error("expires", t, arg.text);
}

/** 10.0.0.1, 10.0, 10.0.0.0/8, 10.0.0.0/255.0.0.0, 2001:db8::/32 */
function IsAddress(text: string): boolean {
    const [address, mask, more] = text.split("/");
    if (more !== undefined || mask === "") return false;
    if (address.includes(":")) {
        const parts = address.split("::");
        const groups = parts.join(":").split(":").filter(Boolean);
        return parts.length <= 2 && groups.every(g => /^[0-9a-f]{1,4}$/i.test(g)) && (parts.length == 2 ? groups.length < 8 : groups.length == 8)
            && (mask === undefined || /^\d+$/.test(mask) && +mask <= 128);
    }
    const bytes = (part: string) => part.split(".").every(n => /^\d{1,3}$/.test(n) && +n < 256);
    const count = address.replace(/\.$/, "").split(".").length;
    return bytes(address.replace(/\.$/, "")) && count <= 4 && (mask === undefined || /^\d+$/.test(mask) && +mask <= 32 || mask.split(".").length == 4 && bytes(mask));
}

function Distance(a: string, b: string): number {
    let row = Array.from({length: b.length + 1}, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        const next = [i];
        for (let j = 1; j <= b.length; j++) {
            next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] == b[j - 1] ? 0 : 1));
        }
        row = next;
    }
    return row[b.length];
}
