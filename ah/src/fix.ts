/* fix-arabic-text 1.x by ArabyHost, MIT licence: https://github.com/arabyhost/fix-arabic-text */
/**
 * Arabic text that shows as symbols: what happened to it, and the text it was.
 *
 * The letters are still there in nearly every case. Their bytes were read with the wrong table, so
 * "السلام" became "Ø§Ù„Ø³Ù„Ø§Ù…", "ط§ظ„ط³ظ„ط§ظ…" or "ÇáÓáÇã". Writing the symbols back to bytes with that same table and
 * reading them with the right one gives the letters again, as many times as it happened.
 * Runs in the reader's browser; nothing here sends anything.
 */

/** The upper half (bytes 80 to FF) of each table that text is read with by mistake. \0 is an unused byte. */
const TABLES = {
  win1252: "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ\u00A0¡¢£¤¥¦§¨©ª«¬\u00AD®¯°±²³´µ¶·¸¹º»¼½¾¿ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿ",
  win1256: "€\u067E‚ƒ„…†‡ˆ‰\u0679‹Œ\u0686\u0698\u0688\u06AF‘’“”•–—\u06A9™\u0691›œ\u200C\u200D\u06BA\u00A0\u060C¢£¤¥¦§¨©\u06BE«¬\u00AD®¯°±²³´µ¶·¸¹\u061B»¼½¾\u061F\u06C1\u0621\u0622\u0623\u0624\u0625\u0626\u0627\u0628\u0629\u062A\u062B\u062C\u062D\u062E\u062F\u0630\u0631\u0632\u0633\u0634\u0635\u0636×\u0637\u0638\u0639\u063A\u0640\u0641\u0642\u0643à\u0644â\u0645\u0646\u0647\u0648çèéêë\u0649\u064Aîï\u064B\u064C\u064D\u064Eô\u064F\u0650÷\u0651ù\u0652ûü\u200E\u200F\u06D2",
  mac: "ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø¿¡¬√ƒ≈∆«»…\u00A0ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›ﬁﬂ‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔ\uF8FFÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ",
  dos437: "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00A0",
  dos850: "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\u00AD±‗¾¶§÷¸°¨·¹³²■\u00A0",
  dos720: "\u0080\u0081éâ\u0084à\u0086çêëèïî\u008D\u008E\u008F\u0090\u0651\u0652ô¤\u0640ûù\u0621\u0622\u0623\u0624£\u0625\u0626\u0627\u0628\u0629\u062A\u062B\u062C\u062D\u062E\u062F\u0630\u0631\u0632\u0633\u0634\u0635«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀\u0636\u0637\u0638\u0639\u063A\u0641µ\u0642\u0643\u0644\u0645\u0646\u0647\u0648\u0649\u064A≡\u064B\u064C\u064D\u064E\u064F\u0650≈°∙·√ⁿ²■\u00A0",
  iso6: "\u0080\u0081\u0082\u0083\u0084\u0085\u0086\u0087\u0088\u0089\u008A\u008B\u008C\u008D\u008E\u008F\u0090\u0091\u0092\u0093\u0094\u0095\u0096\u0097\u0098\u0099\u009A\u009B\u009C\u009D\u009E\u009F\u00A0\u0000\u0000\u0000¤\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u060C\u00AD\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u061B\u0000\u0000\u0000\u061F\u0000\u0621\u0622\u0623\u0624\u0625\u0626\u0627\u0628\u0629\u062A\u062B\u062C\u062D\u062E\u062F\u0630\u0631\u0632\u0633\u0634\u0635\u0636\u0637\u0638\u0639\u063A\u0000\u0000\u0000\u0000\u0000\u0640\u0641\u0642\u0643\u0644\u0645\u0646\u0647\u0648\u0649\u064A\u064B\u064C\u064D\u064E\u064F\u0650\u0651\u0652\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000",
} as const;
export type Table = keyof typeof TABLES;

/** What happened to a piece of text, in the order it has to be undone. */
export type Step =
  | { kind: "utf8"; as: Table }
  | { kind: "win1256" | "iso6"; as: "win1252" | "mac" }
  | { kind: "entities" | "escapes" | "percent" | "quoted" | "header" | "shapes" | "reversed" };

export interface Fixed {
  text: string;
  steps: Step[];
  /** letters whose second byte was missing and that were put back by what fits best (ف, ح) */
  guessed: number;
  /** what no tool can bring back: runs of ??? and the replacement character */
  lost: number;
}

const BYTES = Object.fromEntries(
  Object.entries(TABLES).map(([name, chars]) => [name, new Map([...chars].flatMap((c, i) => (c === "\0" ? [] : [[c, i + 128] as const])))]),
) as Record<Table, Map<string, number>>;

const ARABIC = /[\u0621-\u064A\u0671-\u06D3]/g;
const count = (s: string, re: RegExp) => s.match(re)?.length ?? 0;

/** What a repaired sign may be: Arabic, its marks and shapes, emoji, or a sign from the tables themselves (damaged twice). */
const EXPECTED = new RegExp(`[${Object.values(TABLES).join("").replace(/[\0\\\]^-]/g, "")}\\u060C-\\u060F\\u061B-\\u06FF\\u2000-\\u206F\\u20A0-\\u20CF\\u2190-\\u22FF\\u2500-\\u25FF\\uFB50-\\uFDFF\\uFE0F\\uFE70-\\uFEFF\\uFFFD\\u{1F000}-\\u{1FAFF}\\u2600-\\u27BF]`, "u");

/** The bytes 80 and above that a character stands for, or -1. */
const byteOf = (table: Table, c: string) => BYTES[table].get(c) ?? -1;

/**
 * UTF-8 read with a one-byte table. Only whole, valid sequences are put back, so good text beside the
 * symbols stays as it is. A word has to be made of nothing else: "فقط،" is not one of them.
 */
function utf8(text: string, table: Table): { text: string; guessed: number; used: number } | null {
  let guessed = 0;
  let hits = 0;
  let longest = 0;
  const lead = table === "win1256" || table === "dos720";
  const out = text.replace(/[\u0080-\uFFFF]+(?:[ \t][\u0080-\uFFFF]+)*/g, (run) => run.split(/([ \t])/).map((word) => {
    const chars = [...word];
    let made = "";
    let good = 0;
    let used = 0;
    let bad = 0;
    let filled = 0;
    for (let i = 0; i < chars.length; i++) {
      const b = byteOf(table, chars[i] ?? "");
      const size = b >= 0xc2 && b <= 0xdf ? 2 : b >= 0xe0 && b <= 0xef ? 3 : b >= 0xf0 && b <= 0xf4 ? 4 : 0;
      const rest = chars.slice(i + 1, i + size).map((c) => byteOf(table, c));
      if (size && rest.length === size - 1 && rest.every((r) => r >= 0x80 && r <= 0xbf)) {
        const point = rest.reduce((n, r) => (n << 6) | (r & 63), b & (size === 2 ? 31 : size === 3 ? 15 : 7));
        if (point < 0x110000 && EXPECTED.test(String.fromCodePoint(point))) {
          made += String.fromCodePoint(point);
          good++;
          used += size;
          i += size - 1;
          continue;
        }
      }
      // The second byte of ف (81) and of ح (AD) has no visible symbol, and is often lost when text is copied.
      if (b === 0xd9 || b === 0xd8) { made += b === 0xd9 ? "ف" : "ح"; filled++; continue; }
      made += chars[i];
      bad++;
    }
    // These two tables hold Arabic letters themselves, so one letter that doesn't fit means it is real text.
    if (!good || bad * 2 > used || (lead && (bad || filled > good))) return word;
    hits += used;
    longest = Math.max(longest, good);
    guessed += filled;
    return made;
  }).join(""));
  // A lone "ط،" in good text looks like one damaged letter, and a few signs can fit by chance.
  if (!hits || (lead && longest < 2) || hits * 2 < count(text, /[\u0080-\u05FF\u0700-\uFFFF]/g)) return null;
  return { text: out, guessed, used: hits };
}

/** One-byte Arabic read as a Western table: "ÇáÓáÇã". */
function oneByte(text: string, from: "win1256" | "iso6", as: "win1252" | "mac"): { text: string; left: number } | null {
  // In Arabic text with « » or » signs, the signs are the only thing that fits.
  if (count(text, ARABIC) >= count(text, /[\u0080-\u05FF\u0700-\uFFFF]/g)) return null;
  let hits = 0;
  let left = 0;
  const out = text.replace(/[\u0080-\uFFFF]+/g, (run) => {
    const bytes = [...run].map((c) => byteOf(as, c));
    const made = bytes.map((b) => (b < 0 ? "\0" : TABLES[from][b - 128])).join("");
    if (made.includes("\0")) { left += run.length; return run; }
    hits += count(made, ARABIC);
    return made;
  });
  // French and Spanish have such letters too, but always beside plain ones: "déjà", never whole words of them.
  const words = (text.match(/[A-Za-z\u0080-\uFFFF]{2,}/g) ?? []).filter((w) => /[\u0080-\uFFFF]/.test(w));
  const whole = words.filter((w) => !/[A-Za-z]/.test(w)).length;
  return hits >= 2 && whole && whole * 2 >= words.length ? { text: out, left } : null;
}

/** How often each letter comes in Arabic, per thousand. Tells two readings of the same bytes apart. */
const COMMON: Record<string, number> = {
  ا: 150, ل: 115, ي: 80, م: 65, ن: 60, و: 60, ر: 50, ت: 50, ب: 40, ة: 38, ع: 35, د: 32, س: 30, ف: 28, ه: 28, ك: 22, أ: 22, ق: 22, ح: 20, ج: 15,
  ش: 12, ص: 11, ى: 11, خ: 9, إ: 9, ط: 9, ز: 7, ض: 6, ث: 6, ذ: 5, غ: 4, ئ: 4, ء: 4, آ: 2, ظ: 2, ؤ: 2,
};
const likely = (s: string) => {
  const signs = s.match(/[\u0621-\u0652\u0671-\u06D3]/g) ?? [];
  return (signs.reduce((sum, c) => sum + Math.log((COMMON[c] ?? (c > "\u064A" && c < "\u0653" ? 1 : 0.05)) / 1000), 0) - 4 * count(s, /[À-ÿ]/g)) / (signs.length || 1) + 2 * (count(s, /(^|[^\u0621-\u064A])[وفبك]?ال/g) / (signs.length || 1));
};

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00A0", laquo: "«", raquo: "»", zwnj: "\u200C", zwj: "\u200D", rlm: "\u200F", lrm: "\u200E", hellip: "…", ndash: "–", mdash: "—" };
const ENTITY = /&(?:#(\d{2,7})|#[xX]([0-9a-fA-F]{2,6})|(\w{2,6}));/g;
const point = (n: number, or: string) => (n > 0 && n < 0x110000 && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : or);
const asUtf8 = (bytes: number[]) => {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes)); } catch { return null; }
};

function written(text: string): { text: string; kind: "entities" | "escapes" | "percent" | "quoted" | "header" } | null {
  if (/&#(?:x0?6|1[5-7]\d\d)/i.test(text)) {
    return { kind: "entities", text: text.replace(ENTITY, (all: string, d?: string, h?: string, n?: string) => (d ? point(+d, all) : h ? point(parseInt(h, 16), all) : NAMED[n ?? ""] ?? all)) };
  }
  if (/(?:\\+u|%u)0?6[0-9a-f]{2}|(?:\\+u|%u)f[bde][0-9a-f]{2}/i.test(text)) {
    return { kind: "escapes", text: text.replace(/(?:\\+u|%u)\{?([0-9a-fA-F]{4})\}?/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))).replace(/\\+([/"])/g, "$1").replace(/\\r?n/g, "\n") };
  }
  if (/=\?[\w-]+\?[bq]\?/i.test(text)) {
    const made = text.replace(/\?=\s+=\?/g, "?==?").replace(/=\?([\w-]+)\?([bq])\?([^?]*)\?=/gi, (all, set: string, way: string, body: string) => {
      let bytes: number[];
      try {
        bytes = way.toLowerCase() === "b" ? [...atob(body)].map((c) => c.charCodeAt(0))
          : [...body.replace(/_/g, " ").replace(/=([0-9a-f]{2})/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16)))].map((c) => c.charCodeAt(0));
      } catch { return all; }
      if (/^windows-1256$/i.test(set)) return bytes.map((b) => (b < 128 ? String.fromCharCode(b) : TABLES.win1256[b - 128])).join("");
      return asUtf8(bytes) ?? all;
    });
    if (made !== text) return { kind: "header", text: made };
  }
  const runs = (mark: "%" | "=") => {
    let done = false;
    const made = text.replace(mark === "=" ? /=\r?\n/g : /$^/, "").replace(new RegExp(`(?:${mark}[0-9a-fA-F]{2})+`, "g"), (all) => {
      const s = asUtf8(all.slice(1).split(mark).map((h) => parseInt(h, 16)));
      if (s === null) return all;
      if (count(s, ARABIC)) done = true;
      return s;
    });
    return done ? made : null;
  };
  if (/%[dD][89]%[89abAB]/.test(text)) { const made = runs("%"); if (made) return { kind: "percent", text: made }; }
  if (/=[dD][89]=(?:\r?\n=)?[89abAB]/.test(text)) { const made = runs("="); if (made) return { kind: "quoted", text: made }; }
  return null;
}

// Letters stored as finished shapes, which is how many PDF files and old programs keep Arabic.
const SHAPE = /[\uFB50-\uFD3D\uFD50-\uFDC7\uFE70-\uFEFC]/;
const SHAPES = /[\uFB50-\uFD3D\uFD50-\uFDC7\uFE70-\uFEFC]/g;
/** Where a shape stands in its word, from the order of the block: alone, last, first or middle. */
const FORMS: Record<string, "alone" | "last" | "first" | "middle"> = {};
{
  // letter → how many shapes it has in FE80..FEFC, in the order of the block
  const sizes = "ء1آ2أ2ؤ2إ2ئ4ا2ب4ة2ت4ث4ج4ح4خ4د2ذ2ر2ز2س4ش4ص4ض4ط4ظ4ع4غ4ف4ق4ك4ل4م4ن4ه4و2ى2ي4";
  let at = 0xfe80;
  for (const [, n = "0"] of sizes.matchAll(/\D(\d)/g)) for (let i = 0; i < +n; i++) FORMS[String.fromCharCode(at++)] = (["alone", "last", "first", "middle"] as const)[i] ?? "alone";
  for (; at <= 0xfefc; at += 2) { FORMS[String.fromCharCode(at)] = "alone"; FORMS[String.fromCharCode(at + 1)] = "last"; }
}

/** True when the shapes run backwards: words that begin with a last shape and end with a first one. */
function backwards(text: string) {
  let yes = 0;
  let no = 0;
  for (const word of text.match(/(?:[\uFE80-\uFEFC]|[\u064B-\u0652])+/g) ?? []) {
    const f = [...word].map((c) => FORMS[c]).filter(Boolean);
    for (let i = 0; i + 1 < f.length; i++) {
      const joins = (f[i] === "first" || f[i] === "middle") && (f[i + 1] === "middle" || f[i + 1] === "last");
      const mirrored = (f[i] === "last" || f[i] === "middle") && (f[i + 1] === "middle" || f[i + 1] === "first");
      if (joins) no++;
      if (mirrored) yes++;
    }
  }
  return yes > no;
}

const MIRROR: Record<string, string> = { "(": ")", ")": "(", "[": "]", "]": "[", "«": "»", "»": "«", "<": ">", ">": "<" };
/** A line written from left to right as it looks, put back in reading order. Numbers and Latin words keep theirs. */
const turn = (line: string) => [...line].reverse().map((c) => MIRROR[c] ?? c).join("")
  .replace(/[0-9A-Za-z\u0660-\u0669\u06F0-\u06F9][0-9A-Za-z\u0660-\u0669\u06F0-\u06F9.,:/%@_+-]*[0-9A-Za-z\u0660-\u0669\u06F0-\u06F9]/g, (s) => [...s].reverse().join(""));

/** Plain letters in reverse: "ةبتكملا" for "المكتبة". No word begins with ة, and none of these ends with it. */
function backwardsPlain(text: string) {
  const words = text.match(/[\u0621-\u0652]{3,}/g) ?? [];
  const right = words.filter((w) => /ة$/.test(w) || /^(?:[وفبك]|)ال/.test(w)).length;
  const wrong = words.filter((w) => /^ة/.test(w) || /.لا$/.test(w)).length;
  return words.some((w) => /^ة/.test(w)) && wrong > right * 2;
}

/** Shapes to letters. A phrase kept as one sign (ﷺ, ﷻ, ﷽) is typed on purpose and stays; ﷲ among shapes is just a word of the line. */
const letters = (s: string) => s.replace(SHAPES, (c) => c.normalize("NFKC")).replace(/\uFDF2/g, "الله");

function step(text: string): { text: string; step: Step; guessed: number } | null {
  const plain = written(text);
  if (plain && plain.text !== text) return { text: plain.text, step: { kind: plain.kind }, guessed: 0 };

  const tries: { text: string; step: Step; guessed: number; score: number }[] = [];
  for (const as of ["win1252", "win1256", "mac", "dos437", "dos850", "dos720"] as const) {
    const made = utf8(text, as);
    if (!made) continue;
    const gained = count(made.text, ARABIC) + count(made.text, SHAPES);
    // No letters yet can still be right: it was damaged more than once, and the next round goes on.
    tries.push({ text: made.text, step: { kind: "utf8", as }, guessed: made.guessed, score: made.used - made.guessed + (gained ? 1 : 0) });
  }
  if (!tries.length) {
    for (const as of ["win1252", "mac"] as const) for (const kind of ["win1256", "iso6"] as const) {
      const made = oneByte(text, kind, as);
      if (made) tries.push({ text: made.text, step: { kind, as }, guessed: 0, score: likely(made.text) - made.left * 2 + (kind === "win1256" ? 0.4 : 0) });
    }
  }
  const best = tries.sort((a, b) => b.score - a.score)[0];
  if (best) return best;

  if (SHAPE.test(text)) {
    if (backwards(text)) return { text: letters(text.split("\n").map(turn).join("\n")), step: { kind: "reversed" }, guessed: 0 };
    return { text: letters(text), step: { kind: "shapes" }, guessed: 0 };
  }
  if (backwardsPlain(text)) return { text: text.split("\n").map(turn).join("\n"), step: { kind: "reversed" }, guessed: 0 };
  return null;
}

/** The text as it was, with what had happened to it. No steps means nothing was found to repair. */
export function fix(input: string): Fixed {
  let text = input;
  const steps: Step[] = [];
  let guessed = 0;
  for (let round = 0; round < 6; round++) {
    const next = step(text);
    if (!next || next.text === text) break;
    text = next.text;
    guessed += next.guessed;
    steps.push(next.step);
  }
  return { text, steps, guessed, lost: count(text, /\uFFFD+|\?{3,}/g) };
}

/** Undoes one known step, whatever share of the text it is in. */
function undo(text: string, s: Step): { text: string; guessed: number } {
  if (s.kind === "utf8") return utf8(text, s.as) ?? { text, guessed: 0 };
  if (s.kind === "win1256" || s.kind === "iso6") return { text: oneByte(text, s.kind, s.as)?.text ?? text, guessed: 0 };
  if (s.kind === "shapes") return { text: letters(text), guessed: 0 };
  if (s.kind === "reversed") return { text: letters(text.split("\n").map(turn).join("\n")), guessed: 0 };
  return { text: written(text)?.text ?? text, guessed: 0 };
}

/** A whole file. What happened is found on the first damaged lines, then undone everywhere at once. */
export function fixFile(text: string): Fixed {
  if (text.length < 60_000) return fix(text);
  let sample = "";
  for (const line of text.matchAll(/[^\n]*(?:[\u0080-\uFFFF]|\\u0|&#|=D|%D)[^\n]*\n?/g)) {
    sample += line[0].slice(0, 2000);
    if (sample.length > 60_000) break;
  }
  const found = fix(sample);
  const out = found.steps.reduce((done, s) => {
    const next = undo(done.text, s);
    return { text: next.text, guessed: done.guessed + next.guessed };
  }, { text, guessed: 0 });
  return { ...out, steps: found.steps, lost: count(out.text, /\uFFFD+|\?{3,}/g) };
}

/** A file as text: UTF-8 when it is that, and the old Arabic table when it isn't. */
export function decodeFile(bytes: Uint8Array): { text: string; table: "utf-8" | "windows-1256" | "utf-16" } {
  if ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff)) {
    return { text: new TextDecoder(bytes[0] === 0xff ? "utf-16le" : "utf-16be").decode(bytes), table: "utf-16" };
  }
  try { return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes), table: "utf-8" }; } catch { /* not UTF-8 */ }
  return { text: new TextDecoder("windows-1256").decode(bytes), table: "windows-1256" };
}

/**
 * SQL that repairs a column holding the damaged text, for the mistakes a database can undo by itself.
 * A row changes only when damaging the repaired text again gives back exactly what is stored, so good
 * rows, French ones and rows that are part good and part damaged stay as they are.
 */
export function sqlFor(steps: Step[], table: string, column: string): string | null {
  if (!steps.length || steps.some((s) => (s.kind !== "utf8" && s.kind !== "win1256") || s.as !== "win1252")) return null;
  const name = (s: string) => "`" + s.trim().replace(/`/g, "``") + "`";
  const c = name(column);
  const bytes = (x: string, set: string) => `CAST(CONVERT(${x} USING ${set}) AS BINARY)`;
  const fixed = steps.reduce((x, s) => (s.kind === "utf8" ? `CONVERT(${bytes(x, "latin1")} USING utf8mb4)` : `CONVERT(CONVERT(${bytes(x, "latin1")} USING cp1256) USING utf8mb4)`), c);
  const again = [...steps].reverse().reduce((x, s) => `CONVERT(CONVERT(${bytes(x, s.kind === "utf8" ? "utf8mb4" : "cp1256")} USING latin1) USING utf8mb4)`, fixed);
  const where = [
    `CAST(${again} AS BINARY) = CAST(${c} AS BINARY)`,
    steps.some((s) => s.kind === "win1256") ? `LENGTH(${c}) > CHAR_LENGTH(${c}) AND CHAR_LENGTH(${c}) > 1 AND ${c} NOT REGEXP '[A-Za-z]'` : `CHAR_LENGTH(${fixed}) < CHAR_LENGTH(${c})`,
  ].join("\n  AND ");
  return `-- 1\nSELECT ${c}, ${fixed} AS fixed\nFROM ${name(table)}\nWHERE ${where}\nLIMIT 50;\n\n-- 2\nSET SESSION sql_mode = '';\nUPDATE ${name(table)}\nSET ${c} = ${fixed}\nWHERE ${where};`;
}

/** The other direction, for the examples on the page and the tests: how a text looks after a mistake. */
export function garble(text: string, as: Table, from: "utf8" | "win1256" | "iso6" = "utf8"): string {
  const bytes = from === "utf8" ? [...new TextEncoder().encode(text)] : [...text].map((c) => (c < "\x80" ? c.charCodeAt(0) : BYTES[from].get(c) ?? 63));
  return bytes.map((b) => (b < 128 ? String.fromCharCode(b) : TABLES[as][b - 128])).join("");
}
