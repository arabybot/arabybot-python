// The way in: folds the spelling, runs the parser, and turns the first problem into a code a page can word.
import {Scanner} from "./Scanner";
import {Parser} from "./Parser";
import {Trouble} from "./Sum";
import {VOCABULARY} from "./Vocabulary";

const FOLD: { [ch: string]: string } = {
    "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ئ": "ي", "ؤ": "و", "ة": "ه",
    "گ": "ك", "ک": "ك", "ی": "ي", "٫": ".", "٬": ",", "،": " ", "\u00a0": " ",
};

/** The folded text, and for each of its characters the place it had in the original. */
export function Prepare(original: string): { text: string, at: number[] } {
    let text = "";
    const at: number[] = [];
    for (let i = 0; i < original.length; i++) {
        const ch = original[i], code = ch.charCodeAt(0);
        // vowel signs, the small alef, the stretching line and invisible direction marks
        if (code >= 0x64b && code <= 0x65f || code == 0x670 || code == 0x640
            || code >= 0x200b && code <= 0x200f || code >= 0x202a && code <= 0x202e
            || code >= 0x2066 && code <= 0x2069) continue;
        let out = FOLD[ch] ?? ch;
        if (code >= 0x660 && code <= 0x669) out = String(code - 0x660);
        else if (code >= 0x6f0 && code <= 0x6f9) out = String(code - 0x6f0);
        else if (code == 10 || code == 13 || code == 9) out = " ";
        // وأحد, وإحدى: "and" + "one". Without the hamza it would be the word واحد
        if ((ch == "أ" || ch == "إ") && text.endsWith("و") && /(^|\s)و$/.test(text)) {
            text += " ";
            at.push(i);
        }
        text += out;
        at.push(i);
    }
    at.push(original.length);
    return {text, at};
}

export interface Reading {
    ok: boolean;
    value?: number;
    unit?: string;       // pound, riyal, dirham, dinar, lira, dollar, euro
    code?: string;       // EGP ..., only when the text names the country
    problem?: string;    // a code, see the README
    from?: number;       // the word the problem is at, as places in the original text
    to?: number;
    word?: string;
    suggestion?: string;
    detail?: string;
}

export function Read(original: string): Reading {
    const {text, at} = Prepare(original);
    if (!text.trim()) return {ok: false, problem: "empty"};
    const parser = new Parser(new Scanner(text));
    let trouble: Trouble | undefined, value = 0;
    try {
        parser.Parse();
        if (!parser.errors.count) value = parser.money.Value(parser.sum);
    } catch (e) {
        if (!(e instanceof Trouble)) throw e;
        trouble = e;
    }
    // a syntax error comes before anything the parser did after it
    if (parser.errors.count) return Place(original, text, at, parser.errors.list[0].col - 1, "");
    if (trouble) {
        const pos = trouble.token ? trouble.token.pos : text.search(/\S/);
        return {...Place(original, text, at, pos, trouble.code), detail: trouble.word || undefined};
    }
    return {ok: true, value, unit: parser.money.unit || undefined, code: parser.money.code || undefined};
}

/** Finds the whole word at a place of the folded text. */
function Place(original: string, text: string, at: number[], pos: number, code: string): Reading {
    if (pos >= text.length || !text.slice(pos).trim()) return {ok: false, problem: "unfinished", from: original.length, to: original.length};
    let a = pos, b = pos;
    while (a > 0 && (text[a - 1] != " " || at[a - 1] == at[a])) a--;
    while (b < text.length && (text[b] != " " || at[b] == at[b + 1])) b++;
    const place = {ok: false, from: at[a], to: at[b], word: original.slice(at[a], at[b])};
    const folded = text.slice(a, b);
    if (Known(folded)) return {...place, problem: code || "place"};
    const near = Nearest(folded);
    return {...place, problem: "unknown", suggestion: near};
}

/** Can the scanner cut this word into words it knows? */
function Known(word: string): boolean {
    const scanner = new Scanner(word);
    for (; ;) {
        const t = scanner.Scan();
        if (t.kind == 0) return true;
        if (t.kind == Parser.maxT) return false;
    }
}

function Nearest(word: string): string | undefined {
    const and = word[0] == "و" && word.length > 3 ? "و" : "", bare = word.slice(and.length);
    let best: string | undefined, distance = bare.length > 5 ? 3 : bare.length > 3 ? 2 : 1;
    for (const known of VOCABULARY) {
        const d = Distance(bare, known.folded);
        if (d < distance) [best, distance] = [known.written, d];
    }
    return best && and + best;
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
