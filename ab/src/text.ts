import { franco } from "./franco.js";
import type { Piece } from "./franco.js";

export interface ConvertOptions {
  /** Words written in capitals (PDF, API) stay as they are. */
  keepCapitals: boolean;
}

/** One spelling to choose from, and the Latin text it replaces. */
export interface Spelling {
  text: string;
  latin: boolean;
}

/** Parts of a note that are not prose. Each one is copied as it is. */
const KEEP = [
  "```[\\s\\S]*?(?:```|(?![\\s\\S]))", // fenced code, also one that is not closed
  "~~~[\\s\\S]*?(?:~~~|(?![\\s\\S]))",
  "``[^\\n]*?``", // inline code
  "`[^`\\n]*`",
  "\\$\\$[\\s\\S]*?\\$\\$", // math block
  "%%[\\s\\S]*?%%", // comment
  "!\\[\\[[^\\]\\n]*\\]\\]", // embed
  "\\[\\[[^\\]|\\n]*(?:\\||\\]\\])", // link target; the text after | is prose
  "\\]\\((?:[^()\\s]|\\([^()\\s]*\\))*(?:\\s+\"[^\"\\n]*\")?\\)", // address of a Markdown link
  "\\]\\[[^\\]\\n]*\\]",
  "\\[\\^[^\\]\\n]+\\]", // footnote mark
  "\\[![A-Za-z-]+\\][+-]?", // callout type
  "<[^>\\n]+>", // HTML tag or <https://...>
  "&#?\\w+;",
  "(?:https?|ftp|file|obsidian|mailto):\\S+",
  "www\\.\\S+",
  "[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+",
  "[\\w-]+(?:\\.[\\w-]+)*\\.(?:com|net|org|io|app|dev|info|eg|sa|ae|md|pdf|png|jpe?g|docx?|xlsx?)\\b(?:/\\S*)?",
].join("|");

/** The same, for marks that count only after a space or at the start of a line. */
const KEEP_AFTER_SPACE = [
  "#[^\\s#]+", // tag
  "\\$[^\\s$](?:[^$\\n]*[^\\s$])?\\$(?![\\w$])", // inline math; the $ of 3ala$an stands inside a word
  "\\^[A-Za-z0-9-]+(?=\\s*(?:\\n|$))", // block id
  "[\\w-]+::", // inline field
  "[-*+] \\[[^\\]\\n]\\]", // task
].join("|");

/** Where a note keeps text that must not change: [start, end) pairs in order. */
export function keptRanges(text: string): [number, number][] {
  const ranges: [number, number][] = [];
  const front = /^---\r?\n[\s\S]*?\r?\n---(?=\r?\n|$)/.exec(text);
  const find = new RegExp(`(?:${KEEP})|(^|[\\s(>|])(?:${KEEP_AFTER_SPACE})`, "gm");
  if (front) {
    ranges.push([0, front[0].length]);
    find.lastIndex = front[0].length;
  }
  for (let hit = find.exec(text); hit; hit = find.exec(text)) {
    if (!hit[0]) {
      find.lastIndex += 1;
      continue;
    }
    ranges.push([hit.index + (hit[1]?.length ?? 0), hit.index + hit[0].length]);
  }
  return ranges;
}

function convertProse(text: string, options: ConvertOptions, allCapitals: boolean): string {
  if (!options.keepCapitals || allCapitals) return franco.convert(text);
  // Split at words in capitals and convert what lies between them.
  return text
    .split(/((?:^|[^A-Za-z0-9'$])[A-Z][A-Z0-9]*[A-Z][A-Z0-9]*(?![A-Za-z0-9'$]))/)
    .map((part, i) => (i % 2 ? part : franco.convert(part)))
    .join("");
}

/** Converts the prose of a Markdown text and leaves code, links, tags, math and properties alone. */
export function convertMarkdown(text: string, options: ConvertOptions): string {
  const allCapitals = !/[a-z]/.test(text);
  let out = "";
  let from = 0;
  for (const [start, end] of keptRanges(text)) {
    out += convertProse(text.slice(from, start), options, allCapitals) + text.slice(start, end);
    from = end;
  }
  return out + convertProse(text.slice(from), options, allCapitals);
}

/** Small words that belong to the word after them: "el makan" is one word in Arabic. */
const JOINED = new Set(
  "w we wa wi b be le el al il l bel bil lel lil fel fil wel wil 3al mel mil".split(" "),
);

/** The start of an address: https:// or www. */
const ADDRESS = /^(?:https?|ftp|file|mailto|obsidian|www)$/i;

/** The Latin word (with its article) that ends at the cursor, or null when there is nothing to convert. */
export function wordBefore(line: string): string | null {
  const tail = /(?:^|[^A-Za-z0-9'$])((?:[A-Za-z0-9'$]+ ){0,2}[A-Za-z0-9'$]+)$/.exec(line)?.[1];
  if (!tail) return null;
  const last = tail.slice(tail.lastIndexOf(" ") + 1);
  if (last.length < 2 || !/[A-Za-z]/.test(last) || JOINED.has(last.toLowerCase()) || ADDRESS.test(last)) return null;
  const kept = keptRanges(line);
  const start = line.length - last.length;
  if (kept.some(([from, to]) => from < line.length && to > start)) return null;
  // An open backtick, link target or address: the writer is not in prose.
  if (((line.match(/`/g) ?? []).length % 2) || /\[\[[^\]|]*$|\]\([^)]*$|(?:^|\s)[#@/\\]\S*$|\S@\S*$|<[^>\s]*$/.test(line)) return null;
  const pieces = franco.parse(tail).filter((piece) => piece.options);
  return pieces[pieces.length - 1]?.source ?? null;
}

/** Spellings for a word, best first; the Latin word itself comes last. */
export function spellings(source: string, most: number): Spelling[] {
  const piece: Piece | undefined = franco.parse(source).find((one) => one.options);
  const seen = new Set<string>();
  const list: Spelling[] = [];
  for (const option of piece?.options ?? []) {
    if (list.length === most || seen.has(option.text)) continue;
    seen.add(option.text);
    list.push({ text: option.text, latin: false });
  }
  if (list.length) list.push({ text: source, latin: true });
  return list;
}

/** True when the line lies inside a fenced code block or the properties at the top of the note. */
export function insideBlock(lines: (n: number) => string, line: number): boolean {
  let fence = "";
  let properties = lines(0).trimEnd() === "---" && line > 0;
  for (let n = 0; n < line; n++) {
    const text = lines(n);
    if (properties && n > 0 && text.trimEnd() === "---") properties = false;
    const mark = /^\s*(?:>\s*)*(```+|~~~+)/.exec(text)?.[1];
    if (!mark) continue;
    if (!fence) fence = mark;
    else if (mark.startsWith(fence)) fence = "";
  }
  return fence !== "" || properties;
}
