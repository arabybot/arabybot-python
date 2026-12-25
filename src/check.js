import {LETTER, isDialect, known, order} from "./arabic.js";

export const PUBLIC_SERVER = "https://api.languagetool.org/v2";
// The public service takes 20 KB a request and 75 KB a minute (https://dev.languagetool.org/public-http-api).
const MOST_BYTES = 18_000;
const MOST_PIECES = 3;
const MOST_SUGGESTIONS = 5;

export class ProofreaderError extends Error {
  constructor(code, issues = []) {
    super(code);
    this.name = "ProofreaderError";
    /** "long" | "busy" | "offline" | "refused" */
    this.code = code;
    /** What was found without the server. */
    this.issues = issues;
  }
}

const bytes = (text) => new TextEncoder().encode(text).length;

/** Cuts a long text at the end of a paragraph, a sentence or a word: [{text, at}]. */
export function pieces(text, most = MOST_BYTES) {
  const out = [];
  let at = 0;
  while (bytes(text.slice(at)) > most) {
    let end = at + most;
    while (bytes(text.slice(at, end)) > most) end = at + Math.floor((end - at) * 0.9);
    const part = text.slice(at, end);
    const ends = [part.lastIndexOf("\n"), Math.max(...[". ", "؟ ", "! "].map((mark) => part.lastIndexOf(mark))) + 1, part.lastIndexOf(" ")];
    const cut = ends.find((i) => i > part.length / 2);
    if (cut !== undefined) end = at + cut + 1;
    else if (/[\uD800-\uDBFF]$/.test(part)) end--;
    out.push({text: text.slice(at, end), at});
    at = end;
  }
  out.push({text: text.slice(at), at});
  return out;
}

const AR_WORD = /[\u0621-\u0652\u0670-\u06D3]+/g;

/** Mistakes found without a server: everyday Arabic spellings and Latin punctuation inside Arabic text. */
export function local(text, {dialect = false} = {}) {
  const found = [];
  const words = [...text.matchAll(AR_WORD)];
  words.forEach((w, i) => {
    const near = (o) => (o && /^[ \t]+$/.test(text.slice(Math.min(o.index + o[0].length, w.index + w[0].length), Math.max(o.index, w.index))) ? o[0] : "");
    const before = near(words[i - 1]);
    const after = near(words[i + 1]);
    if (dialect && isDialect(w[0])) return;
    if (/^(انشاء|إنشاء)$/.test(w[0]) && /^الل[هة]$/.test(after)) {
      found.push({start: w.index, end: w.index + w[0].length, kind: "spelling", suggestions: ["إن شاء"], message: "", own: true});
      return;
    }
    const right = known(w[0], before, after);
    if (right) found.push({start: w.index, end: w.index + w[0].length, kind: "spelling", suggestions: right, message: "", own: true});
  });
  const marks = {",": "،", ";": "؛", "?": "؟"};
  for (const m of text.matchAll(/[,;?]/g)) {
    const before = text.slice(0, m.index).trimEnd().slice(-1);
    if (LETTER.test(before)) found.push({start: m.index, end: m.index + 1, kind: "punctuation", suggestions: [marks[m[0]]], message: "", own: true});
  }
  return found.sort((a, b) => a.start - b.start);
}

const KINDS = {TYPOS: "spelling", CONFUSED_WORDS: "spelling", CASING: "spelling", GRAMMAR: "grammar", PUNCTUATION: "punctuation", TYPOGRAPHY: "punctuation", STYLE: "style", REDUNDANCY: "style"};

/** LanguageTool's answer as our own list, for a piece that starts at `at`. */
export function read(answer, text, at = 0, {dialect = false} = {}) {
  const found = [];
  for (const match of answer.matches || []) {
    let start = at + match.offset;
    let end = start + match.length;
    const kind = KINDS[match.rule?.category?.id] || (match.rule?.issueType === "misspelling" ? "spelling" : "grammar");
    const span = text.slice(start, end);
    if (kind === "spelling" && LETTER.test(span)) {
      const words = [...span.matchAll(AR_WORD)];
      // Of two words marked together only one is wrong: the one we know, or none when both are dialect.
      const odd = words.filter((w) => known(w[0]) || !(dialect && isDialect(w[0])));
      if (!odd.length) continue;
      const one = words.length > 1 ? odd.find((w) => known(w[0])) : null;
      if (one) {
        start += one.index;
        end = start + one[0].length;
      }
      if (dialect && words.length > 1 && !one && odd.length < words.length) continue;
    }
    const word = text.slice(start, end);
    const suggestions = order(word, (match.replacements || []).map((r) => r.value)).slice(0, MOST_SUGGESTIONS);
    found.push({start, end, kind, suggestions, message: match.message || "", own: false});
  }
  return found;
}

/** One list without overlaps. What we know ourselves comes first, with LanguageTool's suggestions behind it. */
export function merge(mine, theirs) {
  const out = mine.map((m) => ({...m}));
  for (const t of theirs) {
    const met = out.find((m) => m.start < t.end && t.start < m.end);
    if (!met) out.push(t);
    else if (met.own && met.start === t.start && met.end === t.end) met.message ||= t.message;
  }
  return out.sort((a, b) => a.start - b.start);
}

/**
 * Checks a text. Sends it to `server` (LanguageTool's public service unless you run your own).
 * @returns {Promise<{language: string, issues: object[]}>}
 */
export async function check(text, {language = "auto", server = PUBLIC_SERVER, dialect = false, signal, fetch = globalThis.fetch} = {}) {
  const parts = pieces(text);
  const guess = language === "auto" ? LETTER.test(text) : language.startsWith("ar");
  const fail = (code) => new ProofreaderError(code, guess ? local(text, {dialect}) : []);
  if (parts.length > MOST_PIECES && server === PUBLIC_SERVER) throw fail("long");
  let heard = language;
  const theirs = [];
  for (const part of parts) {
    if (!part.text.trim()) continue;
    let answer;
    try {
      answer = await fetch(`${server.replace(/\/+$/, "")}/check`, {method: "POST", body: new URLSearchParams({language, text: part.text}), signal});
    } catch (e) {
      if (e?.name === "AbortError") throw e;
      throw fail("offline");
    }
    if (answer.status === 429) throw fail("busy");
    if (!answer.ok) throw fail("refused");
    const json = await answer.json();
    if (language === "auto") heard = json.language?.detectedLanguage?.code || json.language?.code || heard;
    theirs.push(...read(json, text, part.at, {dialect}));
  }
  const arabic = heard === "auto" ? guess : heard.startsWith("ar");
  return {language: heard, issues: merge(arabic ? local(text, {dialect}) : [], theirs)};
}

/** The text and the list after one correction. */
export function correct(text, issues, issue, value) {
  const by = value.length - (issue.end - issue.start);
  return {
    text: text.slice(0, issue.start) + value + text.slice(issue.end),
    issues: issues.filter((i) => i !== issue).map((i) => (i.start >= issue.end ? {...i, start: i.start + by, end: i.end + by} : i)),
  };
}

/** The list after the writer typed: moved with the text, without the places that changed. */
export function follow(before, after, issues) {
  let head = 0;
  const most = Math.min(before.length, after.length);
  while (head < most && before[head] === after[head]) head++;
  let tail = 0;
  while (tail < most - head && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++;
  const end = before.length - tail;
  const by = after.length - before.length;
  const part = /[\p{L}\p{M}\p{N}]/u;
  return issues.flatMap((i) => {
    if (i.end < head || (i.end === head && !(head < after.length - tail && part.test(after[head])))) return [i];
    if (i.start >= end) return i.start === end && end - head + by > 0 && part.test(after[end + by - 1] ?? "") ? [] : [{...i, start: i.start + by, end: i.end + by}];
    return [];
  });
}
