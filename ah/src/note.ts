import { fix } from "./fix.ts";
import type { Fixed, Step } from "./fix.ts";

export type Cause = "symbols" | "backwards" | "shapes" | "codes";

export interface Repair {
  text: string;
  /** Lines that changed. */
  lines: number;
  causes: Set<Cause>;
  /** Letters that were missing and were filled in by what fits best. */
  guessed: number;
  /** Runs of ??? and the replacement sign: these letters were never saved. */
  lost: number;
  /** The first changed line, before and after. */
  sample: { before: string; after: string } | null;
}

/** Parts of a line that are not prose and stay as they are. */
const KEEP = new RegExp(
  [
    "``[^\\n]*?``",
    "`[^`\\n]*`",
    "!?\\[\\[[^\\]|\\n]*(?:\\||\\]\\])", // link target; the text after | is prose
    "\\]\\((?:[^()\\s]|\\([^()\\s]*\\))*(?:\\s+\"[^\"\\n]*\")?\\)", // address of a Markdown link
    "<[^>\\n]+>",
    "(?:https?|ftp|file|obsidian|mailto):\\S+",
    "www\\.\\S+",
    "[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+",
  ].join("|"),
  "g",
);

/** What stands before the prose of a line: quote marks, list marks, tasks, headings. */
const MARKS = /^\s*(?:>\s*)*(?:(?:[-*+]|\d+[.)])\s+(?:\[.\]\s+)?|#{1,6}\s+)?/;

const causeOf = (step: Step): Cause =>
  step.kind === "utf8" || step.kind === "win1256" || step.kind === "iso6"
    ? "symbols"
    : step.kind === "reversed"
      ? "backwards"
      : step.kind === "shapes"
        ? "shapes"
        : "codes";

const none = (text: string): Repair => ({ text, lines: 0, causes: new Set(), guessed: 0, lost: 0, sample: null });

/** True when a text can hold damage at all. Most notes stop here. */
export const worthALook = (text: string): boolean => /[\u0080-\uFFFF]|\\u0|&#|%D|=D/i.test(text);

function repairPiece(piece: string, into: Repair, codes: boolean): string {
  if (!worthALook(piece)) return piece;
  const fixed: Fixed = fix(piece);
  if (!fixed.steps.length) return piece;
  const causes = fixed.steps.map(causeOf);
  // Codes such as &#1587; show as letters in a note already. They change only when the writer asks.
  if (!codes && causes.includes("codes")) return piece;
  for (const cause of causes) into.causes.add(cause);
  into.guessed += fixed.guessed;
  return fixed.text;
}

function repairProse(text: string, into: Repair, codes: boolean): string {
  let out = "";
  let from = 0;
  for (const kept of text.matchAll(KEEP)) {
    out += repairPiece(text.slice(from, kept.index), into, codes) + kept[0];
    from = kept.index + kept[0].length;
  }
  return out + repairPiece(text.slice(from), into, codes);
}

function repairLine(line: string, into: Repair, codes: boolean): string {
  const marks = MARKS.exec(line)?.[0] ?? "";
  const rest = line.slice(marks.length);
  // Each cell of a table is a text of its own.
  const cells = /^\|.*\|\s*$/.test(rest) ? rest.split(/(\|)/) : [rest];
  return marks + cells.map((cell) => (cell === "|" ? cell : repairProse(cell, into, codes))).join("");
}

/** Repairs the prose of a note and leaves code, links, marks and properties alone. */
export function repairNote(text: string, codes = false): Repair {
  if (!worthALook(text)) return none(text);
  const result = none(text);
  const lines = text.split("\n");
  let fence = "";
  let properties = lines[0]?.trimEnd() === "---";
  const out = lines.map((line, n) => {
    if (properties) {
      if (n > 0 && line.trimEnd() === "---") properties = false;
      return line;
    }
    const mark = /^\s*(?:>\s*)*(```+|~~~+)/.exec(line)?.[1];
    if (mark) {
      if (!fence) fence = mark;
      else if (mark.startsWith(fence)) fence = "";
      return line;
    }
    if (fence) return line;
    const after = repairLine(line, result, codes);
    result.lost += after.match(/\uFFFD+/g)?.length ?? 0;
    if (after !== line) {
      result.lines += 1;
      result.sample ??= { before: line.trim(), after: after.trim() };
    }
    return after;
  });
  result.text = out.join("\n");
  return result;
}

/** Repairs a text that was copied or selected. Plain text is read as a whole, Markdown line by line. */
export function repairText(text: string): Repair {
  if (!worthALook(text)) return none(text);
  if (text.search(KEEP) >= 0 || /^\s*(?:```|~~~|[-*+>|#])/m.test(text)) return repairNote(text, true);
  const fixed = fix(text);
  if (!fixed.steps.length) return { ...none(text), lost: fixed.lost };
  return {
    text: fixed.text,
    lines: text.split("\n").length,
    causes: new Set(fixed.steps.map(causeOf)),
    guessed: fixed.guessed,
    lost: fixed.lost,
    sample: { before: text, after: fixed.text },
  };
}

/** The repaired name of a file, or null when it is fine or could not be a file name. */
export function repairName(name: string): string | null {
  const result = none(name);
  const after = repairPiece(name, result, false).trim();
  return after && after !== name && !/[\\/:*?"<>|#^[\]\uFFFD]/.test(after) ? after : null;
}
