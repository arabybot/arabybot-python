// The limits of a message template, and how its text becomes styled runs. No Penpot and no page in here, so Node can test it.
// Every number is from Meta's own pages, read on 26 December 2026:
//   developers.facebook.com/documentation/business-messaging/whatsapp/templates/components
//   developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review

export const LIMIT = { header: 60, body: 1024, footer: 60, button: 40, buttonShort: 25, url: 2, phone: 1, drawn: 3 };

const VAR = /\{\{\s*([^{}]*?)\s*\}\}/g;
const GOOD = /^(?:[1-9]\d*|[a-z_][a-z0-9_]*)$/;
const SHORT = /\b(?:bit\.ly|tinyurl\.com|goo\.gl|t\.co|cutt\.ly|rb\.gy|is\.gd|shorturl\.at|ow\.ly|buff\.ly)\//i;
const WORD = /[\p{L}\p{N}]/u;

/** The variables of a text in the order they stand: [{ name, at, end }] */
export function variables(text) {
  return [...text.matchAll(VAR)].map((m) => ({ name: m[1], at: m.index, end: m.index + m[0].length }));
}

/** The number the next variable should get. Named variables go on without a number of their own. */
export function nextVariable(text) {
  const used = new Set(variables(text).map((v) => v.name));
  let n = 1;
  while (used.has(String(n))) n++;
  return `{{${n}}}`;
}

const words = (text) => text.replace(VAR, " ").split(/\s+/).filter((w) => WORD.test(w)).length;

/** Which way a text runs: the side with more words in it. */
export function direction(text) {
  const plain = text.replace(VAR, " ");
  const rtl = (plain.match(/[\p{Script=Arabic}\p{Script=Hebrew}]+/gu) ?? []).length;
  const ltr = (plain.match(/[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}]+/gu) ?? []).length;
  return rtl > ltr ? "rtl" : "ltr";
}

/**
 * What stands between this draft and Meta's rules.
 * t: { headerKind, header, body, footer, buttons: [{ type, label }], samples: { h: {}, b: {} } }
 * Returns [{ level: "fix" | "look", rule, field, data }]
 */
export function check(t) {
  const out = [];
  const add = (level, rule, field, data = {}) => out.push({ level, rule, field, data });
  const header = t.headerKind === "text" ? t.header : "";
  const body = t.body.replace(/\r/g, "");
  const trim = body.trim();
  const samples = t.samples ?? { h: {}, b: {} };

  // The braces, in every part that may hold a variable
  for (const [field, text] of [["header", header], ["body", body]]) {
    for (const v of variables(text)) if (!GOOD.test(v.name)) add("fix", "varName", field, { text: text.slice(v.at, v.end) });
    const rest = text.replace(VAR, "");
    const odd = rest.match(/\{+[^{}\n]{0,20}\}*|[^{}\s]{0,20}\}+/);
    if (odd) add("fix", "braces", field, { text: odd[0] });
  }

  if (header.length > LIMIT.header) add("fix", "headerLong", "header", { n: header.length - LIMIT.header });
  const hv = variables(header);
  if (hv.length > 1) add("fix", "headerVars", "header", { n: hv.length });
  if (/[*~`]|(^|\s)_|_(\s|$)/.test(header.replace(VAR, ""))) add("fix", "headerMarks", "header");
  if (t.headerKind === "text" && !header.trim()) add("look", "headerEmpty", "header");

  if (!trim) add("fix", "bodyEmpty", "body");
  if (body.length > LIMIT.body) add("fix", "bodyLong", "body", { n: body.length - LIMIT.body });
  const bv = variables(trim);
  if (bv.length) {
    const tail = trim.slice(bv.at(-1).end);
    if (bv[0].at === 0) add("fix", "edgeStart", "body");
    if (!WORD.test(tail)) add("fix", "edgeEnd", "body");
    if (bv.some((v, i) => i && !WORD.test(trim.slice(bv[i - 1].end, v.at)))) add("fix", "adjacent", "body");
    const nums = bv.filter((v) => /^\d+$/.test(v.name)).map((v) => +v.name);
    if (nums.length && nums.length < bv.length) add("fix", "mixedNames", "body");
    else if (nums.length && nums.some((n, i) => n !== i + 1)) add("fix", "order", "body", { list: nums.map((n) => `{{${n}}}`).join(" ") });
    if (words(trim) < bv.length * 2) add("look", "fewWords", "body", { words: words(trim), vars: bv.length });
  }
  for (const [part, list] of [["h", hv], ["b", bv]]) {
    for (const name of new Set(list.map((v) => v.name))) {
      if (GOOD.test(name) && !(samples[part]?.[name] ?? "").trim()) add("fix", "sample", `sample-${part}-${name}`, { name: `{{${name}}}` });
    }
  }
  if (SHORT.test(body)) add("look", "shortLink", "body");
  if (/[A-Z]{12,}/.test(body)) add("look", "capitals", "body");

  if (t.footer.length > LIMIT.footer) add("fix", "footerLong", "footer", { n: t.footer.length - LIMIT.footer });
  if (/\{\{|\}\}/.test(t.footer)) add("fix", "footerVars", "footer");

  const seen = new Set();
  t.buttons.forEach((b, i) => {
    const label = b.label.trim();
    if (!label) add("fix", "buttonEmpty", `button-${i}`, { i: i + 1 });
    else if (label.length > LIMIT.button) add("fix", "buttonLong", `button-${i}`, { i: i + 1, n: label.length - LIMIT.button });
    else if (label.length > LIMIT.buttonShort) add("look", "buttonWide", `button-${i}`, { i: i + 1, n: label.length });
    if (/\{\{|\}\}/.test(label)) add("fix", "buttonVars", `button-${i}`, { i: i + 1 });
    if (label && seen.has(label.toLowerCase())) add("look", "buttonTwice", `button-${i}`, { text: label });
    seen.add(label.toLowerCase());
  });
  const kinds = t.buttons.map((b) => b.type);
  if (kinds.filter((k) => k === "url").length > LIMIT.url) add("fix", "urlCount", "buttons");
  if (kinds.filter((k) => k === "phone").length > LIMIT.phone) add("fix", "phoneCount", "buttons");
  const groups = kinds.filter((k, i) => i === 0 || (k === "reply") !== (kinds[i - 1] === "reply")).length;
  if (groups > 2) add("fix", "grouping", "buttons");
  else if (groups === 2) add("look", "desktop", "buttons");
  return out;
}

const MARKS = { "*": "bold", _: "italic", "~": "strike" };

/** Puts the samples in, or leaves the variables, and says where they stand afterwards: { text, vars: [[from, to]] } */
export function fill(text, samples, asSamples) {
  let out = "";
  let at = 0;
  const vars = [];
  for (const v of variables(text)) {
    out += text.slice(at, v.at);
    const value = (asSamples && (samples?.[v.name] ?? "").trim()) || `{{${v.name}}}`;
    vars.push([out.length, out.length + value.length]);
    out += value;
    at = v.end;
  }
  return { text: out + text.slice(at), vars };
}

/**
 * *bold*, _italic_ and ~struck~ the way the chat shows them: a mark opens before a letter, closes after one,
 * and never crosses a line. Returns { text, vars, marks: [{ from, to, style }] }, counted in the finished text.
 */
export function styled(text, samples, asSamples) {
  const f = fill(text, samples, asSamples);
  // What a customer typed as a sample is content, not a mark: variables are skipped as one piece.
  const inVar = (i) => f.vars.some(([a, b]) => i >= a && i < b);
  const drop = new Set();
  const found = [];
  const open = {};
  const s = f.text;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\n") { for (const k in open) delete open[k]; continue; }
    if (!MARKS[c] || inVar(i)) continue;
    const before = s[i - 1] ?? " ";
    const after = s[i + 1] ?? " ";
    if (c in open && !/\s/.test(before) && !/[\p{L}\p{N}]/u.test(after) && i > open[c] + 1) {
      found.push({ from: open[c], to: i, style: MARKS[c] });
      drop.add(open[c]).add(i);
      delete open[c];
    } else if (!(c in open) && !/[\p{L}\p{N}]/u.test(before) && !/\s/.test(after)) open[c] = i;
  }
  const moved = (i) => i - [...drop].filter((d) => d < i).length;
  return {
    text: [...Array(s.length).keys()].filter((i) => !drop.has(i)).map((i) => s[i]).join(""),
    vars: f.vars.map(([a, b]) => [moved(a), moved(b)]),
    marks: found.map((m) => ({ from: moved(m.from), to: moved(m.to), style: m.style })).filter((m) => m.to > m.from),
  };
}
