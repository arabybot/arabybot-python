// Quartz cron expressions (the Java scheduler's six or seven fields): parse, next runs, plain words in Arabic,
// English and French, and the same schedule written for Unix cron, Spring and AWS EventBridge.
// Checked against org.quartz.CronExpression itself: see docs/seo/links/quartz-check.md.
import { every, join as joinWords, pad } from "./cron.ts";

type Lang = "ar" | "en" | "fr";
export type Problem =
  | "count" | "value" | "both-set" | "both-open" | "year-wrap" | "unix";
export interface DomRule { last?: true; offset?: number; weekday?: true; day?: number }
export interface DowRule { day: number; last?: true; nth?: number }
export interface QuartzSpec {
  fields: string[];
  sec: number[]; min: number[]; hour: number[]; month: number[];
  /** plain days of the month, or a rule (L, L-3, LW, 15W); null = "?" */
  dom: number[] | DomRule | null;
  /** plain days of the week 1-7 with Sunday = 1, or a rule (6L, 6#3); null = "?" */
  dow: number[] | DowRule | null;
  year: number[] | null;
}
export type QuartzParsed = { ok: true; spec: QuartzSpec } | { ok: false; problem: Problem; field: number; value: string };

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
export const YEAR_MIN = 1970;
export const YEAR_MAX = 2099;
/** second, minute, hour, day of month, month, day of week, year */
const DEFS = [
  { min: 0, max: 59, wrap: 60 },
  { min: 0, max: 59, wrap: 60 },
  { min: 0, max: 23, wrap: 24 },
  { min: 1, max: 31, wrap: 31 },
  { min: 1, max: 12, wrap: 12, names: MONTHS },
  { min: 1, max: 7, wrap: 7, names: DAYS },
  { min: YEAR_MIN, max: YEAR_MAX, wrap: 0 },
] as { min: number; max: number; wrap: number; names?: string[] }[];

function value(x: string, i: number): number {
  const def = DEFS[i];
  const n = def.names ? def.names.indexOf(x) : -1;
  if (n >= 0) return n + 1;
  if (!/^\d{1,4}$/.test(x)) return NaN;
  const v = Number(x);
  return v >= def.min && v <= def.max ? v : NaN;
}

/** One list field: numbers, names, ranges (they may wrap, like FRI-MON or 22-2), steps and commas. */
function list(text: string, i: number): number[] | null {
  const def = DEFS[i];
  const out = new Set<number>();
  for (const part of text.split(",")) {
    const m = part.match(/^(\*|[A-Z0-9]+)?(?:-([A-Z0-9]+))?(?:\/(\d+))?$/);
    if (!m || (!m[1] && (m[2] || !m[3])) || (m[1] === "*" && m[2])) return null;
    const step = m[3] ? Number(m[3]) : 1;
    // Quartz takes the step after a number only: MON-FRI/2 and MON/2 are read as something else, so they are refused.
    if (m[3] && (step < 1 || step > (i === 6 ? 129 : def.max) || /[A-Z]/.test(m[1] ?? "") || /[A-Z]/.test(m[2] ?? ""))) return null;
    const open = !m[1] || m[1] === "*";
    const lo = open ? def.min : value(m[1], i);
    let hi = open || (m[3] && !m[2]) ? def.max : m[2] ? value(m[2], i) : lo;
    if (Number.isNaN(lo) || Number.isNaN(hi)) return null;
    if (hi < lo) {
      if (!def.wrap) return null;
      hi += def.wrap;
    }
    for (let v = lo; v <= hi; v += step) {
      let x = v;
      if (v > def.max) {
        x = v % def.wrap;
        if (x === 0 && def.min === 1) x = def.wrap;
      }
      out.add(x);
    }
  }
  return [...out].sort((a, b) => a - b);
}

function domField(t: string): number[] | DomRule | null {
  let m: RegExpMatchArray | null;
  if ((m = t.match(/^L(?:-(\d{1,2}))?(W)?$/))) {
    const offset = Number(m[1] ?? 0);
    return offset > 30 ? null : { last: true, offset, ...(m[2] ? { weekday: true as const } : {}) };
  }
  if ((m = t.match(/^(\d{1,2})W$/))) {
    const day = Number(m[1]);
    return day < 1 || day > 31 ? null : { day, weekday: true };
  }
  return list(t, 3);
}

function dowField(t: string): number[] | DowRule | null {
  let m: RegExpMatchArray | null;
  if (t === "L") return [7];
  if ((m = t.match(/^([1-7]|[A-Z]{3})L$/))) {
    const day = value(m[1], 5);
    return Number.isNaN(day) ? null : { day, last: true };
  }
  if ((m = t.match(/^([1-7]|[A-Z]{3})#([1-5])$/))) {
    const day = value(m[1], 5);
    return Number.isNaN(day) ? null : { day, nth: Number(m[2]) };
  }
  return list(t, 5);
}

export function parseQuartz(expr: string): QuartzParsed {
  const f = expr.trim().toUpperCase().split(/\s+/).filter(Boolean);
  if (f.length === 5) return { ok: false, problem: "unix", field: 0, value: f.join(" ") };
  if (f.length < 6 || f.length > 7) return { ok: false, problem: "count", field: Math.min(f.length, 6), value: String(f.length) };
  const bad = (field: number): QuartzParsed => ({ ok: false, problem: "value", field, value: f[field] });
  const sec = list(f[0], 0); if (!sec) return bad(0);
  const min = list(f[1], 1); if (!min) return bad(1);
  const hour = list(f[2], 2); if (!hour) return bad(2);
  const dom = f[3] === "?" ? null : domField(f[3]); if (f[3] !== "?" && !dom) return bad(3);
  const month = list(f[4], 4); if (!month) return bad(4);
  const dow = f[5] === "?" ? null : dowField(f[5]); if (f[5] !== "?" && !dow) return bad(5);
  let year: number[] | null = null;
  if (f[6] && f[6] !== "*") {
    year = list(f[6], 6);
    if (!year) return { ok: false, problem: /^\d{4}-\d{4}$/.test(f[6]) ? "year-wrap" : "value", field: 6, value: f[6] };
  }
  if (dom === null && dow === null) return { ok: false, problem: "both-open", field: 5, value: "?" };
  if (dom !== null && dow !== null) return { ok: false, problem: "both-set", field: 5, value: f[5] };
  return { ok: true, spec: { fields: f, sec, min, hour, dom, month, dow, year } };
}

const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const weekday = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 1;

/** The days of one month on which the expression fires. */
export function daysOf(spec: QuartzSpec, y: number, m: number): number[] {
  if (!spec.month.includes(m) || (spec.year && !spec.year.includes(y))) return [];
  const last = daysIn(y, m);
  const all = Array.from({ length: last }, (_, i) => i + 1);
  if (spec.dom) {
    if (Array.isArray(spec.dom)) return spec.dom.filter((d) => d <= last);
    const r = spec.dom;
    let d = r.last ? last - (r.offset ?? 0) : r.day!;
    if (d < 1 || d > last) return [];
    if (r.weekday) {
      // The nearest weekday, but never in another month.
      const w = weekday(y, m, d);
      if (w === 7) d += d === 1 ? 2 : -1;
      else if (w === 1) d += d === last ? -2 : 1;
    }
    return d < 1 || d > last ? [] : [d];
  }
  if (Array.isArray(spec.dow)) {
    const w = spec.dow;
    return all.filter((d) => w.includes(weekday(y, m, d)));
  }
  const r = spec.dow!;
  const same = all.filter((d) => weekday(y, m, d) === r.day);
  const hit = r.last ? same[same.length - 1] : same[r.nth! - 1];
  return hit ? [hit] : [];
}

/** Next `count` run times after `from`, in the visitor's own zone or in UTC. */
export function nextQuartz(spec: QuartzSpec, from: Date, count = 5, utc = false): Date[] {
  const out: Date[] = [];
  const start = new Date(Math.floor(from.getTime() / 1000) * 1000 + 1000);
  const g = utc
    ? [start.getUTCFullYear(), start.getUTCMonth() + 1, start.getUTCDate(), start.getUTCHours(), start.getUTCMinutes(), start.getUTCSeconds()]
    : [start.getFullYear(), start.getMonth() + 1, start.getDate(), start.getHours(), start.getMinutes(), start.getSeconds()];
  let [y, mo] = g;
  const end = Math.min(YEAR_MAX, spec.year ? spec.year[spec.year.length - 1] : y + 40);
  for (let first = true; y <= end; first = false) {
    for (const d of daysOf(spec, y, mo)) {
      if (first && d < g[2]) continue;
      const today = first && d === g[2];
      for (const h of spec.hour) {
        if (today && h < g[3]) continue;
        const hourNow = today && h === g[3];
        for (const mi of spec.min) {
          if (hourNow && mi < g[4]) continue;
          const minNow = hourNow && mi === g[4];
          for (const s of spec.sec) {
            if (minNow && s < g[5]) continue;
            const t = utc ? new Date(Date.UTC(y, mo - 1, d, h, mi, s)) : new Date(y, mo - 1, d, h, mi, s);
            if (!utc && (t.getHours() !== h || t.getMinutes() !== mi)) continue; // a local time that does not exist (summer time)
            out.push(t);
            if (out.length >= count) return out;
          }
        }
      }
    }
    if (++mo > 12) { mo = 1; y++; }
  }
  return out;
}

// ---------- the same schedule for other schedulers ----------

/** null = that scheduler cannot say it */
const names = (t: string) => /[A-Z]/.test(t);
export interface Others { unix: string | null; spring: string | null; aws: string | null }

export function elsewhere(spec: QuartzSpec): Others {
  const [, mi, h, dom, mon, dow] = spec.fields;
  const atZero = spec.sec.length === 1 && spec.sec[0] === 0;
  const plainDom = spec.dom === null || Array.isArray(spec.dom);
  const plainDow = spec.dow === null || Array.isArray(spec.dow);
  const wraps = [mi, h, dom, mon].some((t) => t.split(",").some((p) => {
    const m = p.match(/^(\w+)-(\w+)/);
    return !!m && /^\d+$/.test(m[1]) && Number(m[1]) > Number(m[2]);
  })) || /[A-Z]-[A-Z]/.test(mon);
  // Unix: no seconds, no year, Sunday = 0.
  let unix: string | null = null;
  if (atZero && !spec.year && plainDom && plainDow) {
    // A step from the start is "*/n"; a start in the middle (5/15) is not in every cron, so its values are written out.
    const v = (t: string, set: number[], all: number) => {
      if (set.length === all) return "*";
      const n = t.match(/^(?:\*|0)?\/(\d+)$/);
      return n ? `*/${n[1]}` : wraps || names(t) || /(^|,)(\d+)?\//.test(t) ? compact(set) : t;
    };
    unix = [
      v(mi, spec.min, 60), v(h, spec.hour, 24),
      spec.dom ? v(dom, spec.dom as number[], 31) : "*",
      v(mon, spec.month, 12),
      spec.dow && (spec.dow as number[]).length < 7 ? compact((spec.dow as number[]).map((d) => d - 1)) : "*",
    ].join(" ");
  }
  // Spring: six fields, no year; day names are safe where the numbers differ (Sunday is 0 there).
  const dowNames = spec.dow === null ? "?" : Array.isArray(spec.dow)
    ? (spec.dow.length === 7 ? "*" : runs(spec.dow).map(([a, b]) => (a === b ? DAYS[a - 1] : `${DAYS[a - 1]}-${DAYS[b - 1]}`)).join(","))
    : `${DAYS[spec.dow.day - 1]}${spec.dow.last ? "L" : `#${spec.dow.nth}`}`;
  const flat = (t: string, set: number[], all: number) => {
    if (set.length === all) return "*";
    const parts = t.split(",").map((p) => (p.startsWith("/") ? `*${p}` : p));
    const wrapped = parts.some((p) => { const m = p.match(/^(\d+)-(\d+)/); return !!m && Number(m[1]) > Number(m[2]); }) || /[A-Z]-[A-Z]/.test(t);
    return wrapped ? compact(set) : parts.join(",");
  };
  const domText = spec.dom === null ? "?" : Array.isArray(spec.dom) ? flat(dom, spec.dom, 31) : dom;
  const rule = spec.dom && !Array.isArray(spec.dom) ? spec.dom : null;
  const nth = spec.dow && !Array.isArray(spec.dow) ? spec.dow.nth : undefined;
  // Measured against Spring itself: it has no L-3W, and it counts a fifth weekday or a 31st into the next month.
  const own = !!(rule?.last && rule.offset && (rule.weekday || rule.offset > 27)) || (rule?.day ?? 0) > 28 || nth === 5;
  const spring = spec.year || own ? null : [flat(spec.fields[0], spec.sec, 60), flat(mi, spec.min, 60), flat(h, spec.hour, 24), domText, flat(mon, spec.month, 12), dowNames].join(" ");
  // EventBridge: minutes first, year at the end, one of the two day fields "?".
  const aws = atZero && !(rule?.last && (rule.offset || rule.weekday))
    ? `cron(${[flat(mi, spec.min, 60), flat(h, spec.hour, 24), domText, flat(mon, spec.month, 12), dowNames, spec.fields[6] ?? "*"].join(" ")})` : null;
  return { unix, spring, aws };
}

const runs = (values: number[]) => {
  const out: [number, number][] = [];
  for (const v of values) {
    const last = out[out.length - 1];
    if (last && v === last[1] + 1) last[1] = v;
    else out.push([v, v]);
  }
  return out;
};
const compact = (values: number[]) => runs(values).map(([a, b]) => (a === b ? String(a) : b === a + 1 ? `${a},${b}` : `${a}-${b}`)).join(",");

/**
 * A five-field Unix expression as Quartz writes it. Cron runs on the day of the month OR the day of the week when both
 * are set; Quartz has no such "or", so that case needs two triggers and gives two expressions. A field with a step on "*" in
 * one of them turns the "or" into an "and", which Quartz cannot say either: that gives none.
 */
export function fromUnix(fields: string[], sets: number[][], domStar: boolean, dowStar: boolean): string[] {
  const days = sets[4].map((d) => d + 1).sort((a, b) => a - b);
  const text = (t: string) => t.toUpperCase();
  const time = `0 ${fields[0]} ${fields[1]}`;
  const dow = days.length === 7 ? "*" : runs(days).map(([a, b]) => (a === b ? DAYS[a - 1] : `${DAYS[a - 1]}-${DAYS[b - 1]}`)).join(",");
  const byDow = `${time} ? ${text(fields[3])} ${dow}`;
  const byDom = `${time} ${fields[2]} ${text(fields[3])} ?`;
  const everyDow = days.length === 7;
  const everyDom = sets[2].length === 31;
  if (!domStar && !dowStar) return everyDow || everyDom ? [`${time} * ${text(fields[3])} ?`] : [byDom, byDow];
  return everyDow ? [byDom] : everyDom ? [byDow] : [];
}

// ---------- plain words ----------

const MONTH_NAMES = {
  ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
};
const DAY_NAMES = {
  ar: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  fr: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
};
const NTH = {
  ar: ["", "أول", "ثاني", "ثالث", "رابع", "خامس"],
  en: ["", "first", "second", "third", "fourth", "fifth"],
  fr: ["", "premier", "deuxième", "troisième", "quatrième", "cinquième"],
};

/** A step on all values, "/n" or "a/n" with one part only → [start, step] */
const stepping = (t: string, min: number): [number, number] | null => {
  const m = t.match(/^(\*|\d+)?\/(\d+)$/);
  return m ? [m[1] && m[1] !== "*" ? Number(m[1]) : min, Number(m[2])] : null;
};

/** Arabic repeats «و» between all the words; the other two put commas and one "and" */
const join = (items: string[], lang: Lang) => (lang === "ar" ? items.join(" و") : joinWords(items, lang));

/** 1, 2, 3 and 5 → "1, 2, 3 and 5"; a run of three or more is said as a range. */
function spans(values: number[], lang: Lang, name: (v: number) => string, range: (a: string, b: string) => string): string {
  return join(runs(values).flatMap(([a, b]) => (b - a >= 2 ? [range(name(a), name(b))] : a === b ? [name(a)] : [name(a), name(b)])), lang);
}
const AR_COUNT = { day: ["يوم", "يومين", "أيام", "يومًا"], year: ["سنة", "سنتين", "سنوات", "سنة"] };
const byCount = (n: number) => (n <= 2 ? `ب${arCount(n, "day")}` : `بـ ${arCount(n, "day")}`);
/** «الجمعة» → «جمعة» */
const bare = (t: string) => t.replace(/^ال/, "");
const arCount = (n: number, u: keyof typeof AR_COUNT) => (n === 1 ? `${AR_COUNT[u][0]}` : n === 2 ? AR_COUNT[u][1] : `${n} ${AR_COUNT[u][n <= 10 ? 2 : 3]}`);

export function describeQuartz(spec: QuartzSpec, lang: Lang): string {
  const [sf, mf, hf, domf, monf, , yf] = spec.fields;
  const { sec, min, hour } = spec;
  const w = (ar: string, en: string, fr: string) => (lang === "ar" ? ar : lang === "fr" ? fr : en);
  const span = (v: number[], name: (n: number) => string = String) => spans(v, lang, name, (a, b) => w(`من ${a} إلى ${b}`, `${a} to ${b}`, `${a} à ${b}`));
  const s0 = sec.length === 1 && sec[0] === 0;
  const allMin = min.length === 60;
  const allHour = hour.length === 24;
  const clock = (h: number, m: number, s: number) => `${pad(h)}:${pad(m)}${s0 ? "" : `:${pad(s)}`}`;
  const at = (n: number, unit: "second" | "minute") => unit === "second" ? w(`الثانية ${n}`, `second ${n}`, `la seconde ${n}`) : w(`الدقيقة ${n}`, `minute ${n}`, `la minute ${n}`);

  // How a stepping field reads: "every 15 minutes", with its start when that is not the beginning.
  const steps = (t: string, set: number[], unit: "second" | "minute" | "hour") => {
    const st = stepping(t, 0);
    if (!st || set.length < 2) return null;
    const [a, n] = st;
    if (n === 1 && a === 0) return every(1, unit, lang);
    const from = unit === "hour" ? w(` بدءًا من ${pad(a)}:00`, ` from ${pad(a)}:00`, ` à partir de ${pad(a)}:00`) : w(` بدءًا من ${at(a, unit)}`, ` from ${at(a, unit)}`, ` à partir de ${at(a, unit)}`);
    return every(n, unit, lang) + (a ? from : "");
  };
  const listOf = (set: number[], unit: "second" | "minute") => unit === "second"
    ? w(`في ${set.length > 1 ? "الثواني" : "الثانية"} ${span(set)}`, `at second${set.length > 1 ? "s" : ""} ${span(set)}`, set.length > 1 ? `aux secondes ${span(set)}` : `à la seconde ${set[0]}`)
    : w(`في ${set.length > 1 ? "الدقائق" : "الدقيقة"} ${span(set)}`, `at minute${set.length > 1 ? "s" : ""} ${span(set)}`, set.length > 1 ? `aux minutes ${span(set)}` : `à la minute ${set[0]}`);

  let time: string;
  let clockTime = false;
  if (sec.length * min.length * hour.length <= 6) {
    const times = hour.flatMap((h) => min.flatMap((m) => sec.map((s) => clock(h, m, s))));
    time = w(`عند الساعة ${join(times, lang)}`, `at ${join(times, lang)}`, `à ${join(times, lang)}`);
    clockTime = true;
  } else {
    const parts: string[] = [];
    // "from minute 10 of every hour": the owner of the number follows it without a comma.
    const of = (t: string) => { parts[parts.length - 1] += ` ${t}`; };
    const oneRun = hour.length > 1 && hour[hour.length - 1] - hour[0] === hour.length - 1;
    if (min.length === 1 && sec.length === 1 && oneRun && !allHour) {
      const [a, b] = [hour[0], hour[hour.length - 1]].map((h) => clock(h, min[0], sec[0]));
      parts.push(w(`كل ساعة من ${a} إلى ${b}`, `every hour from ${a} to ${b}`, `toutes les heures de ${a} à ${b}`));
    } else {
    if (sec.length === 60) parts.push(every(1, "second", lang));
    else if (!s0) parts.push(steps(sf, sec, "second") ?? listOf(sec, "second"));
    if (allMin) { if (s0 || (sec.length < 60 && !stepping(sf, 0))) { if (s0) parts.push(every(1, "minute", lang)); else of(w("من كل دقيقة", "of every minute", "de chaque minute")); } }
    else {
      const st = steps(mf, min, "minute");
      if (st) parts.push(st);
      else if (min.length === 1 && min[0] === 0 && s0 && (allHour || stepping(hf, 0))) { /* on the hour: said with the hours */ }
      else parts.push(listOf(min, "minute"));
    }
    const hs = steps(hf, hour, "hour");
    const onTheHour = !parts.length;
    if (allHour) { if (onTheHour) parts.push(w("كل ساعة عند بدايتها", "every hour, on the hour", "toutes les heures, à l'heure pile")); else if (!allMin && !stepping(mf, 0)) of(w("من كل ساعة", "of every hour", "de chaque heure")); }
    else if (hs) parts.push(hs);
    else parts.push(join(runs(hour).map(([a, b]) => w(`بين ${pad(a)}:00 و${pad(b)}:59`, `between ${pad(a)}:00 and ${pad(b)}:59`, `entre ${pad(a)}:00 et ${pad(b)}:59`)), lang));
    }
    time = parts.join(lang === "ar" ? "، " : ", ");
  }

  const months = MONTH_NAMES[lang];
  const days = DAY_NAMES[lang];
  const allMonths = spec.month.length === 12;
  const ofMonth = w("من الشهر", "of the month", "du mois");
  const parts = [time];
  if (spec.dom) {
    if (Array.isArray(spec.dom)) {
      const st = stepping(domf, 1);
      if (spec.dom.length === 31) { if (clockTime) parts.push(w("كل يوم", "every day", "tous les jours")); }
      else if (st && spec.dom.length > 1) {
        parts.push(every(st[1], "day", lang) + w(` بدءًا من يوم ${st[0]} ${ofMonth}`, ` from day ${st[0]} ${ofMonth}`, ` à partir du ${st[0] === 1 ? "1er" : st[0]} ${ofMonth}`));
      } else parts.push(w(`${spec.dom.length > 1 ? "أيام" : "يوم"} ${span(spec.dom)} ${ofMonth}`, `on day${spec.dom.length > 1 ? "s" : ""} ${span(spec.dom)} ${ofMonth}`,
        spans(spec.dom, lang, (d) => (d === 1 ? "1er" : String(d)), (a, b) => `du ${a} au ${b}`).replace(/^(?!du )/, spec.dom.length > 1 ? "les " : "le ") + ` ${ofMonth}`));
    } else {
      const r = spec.dom;
      const n = r.offset ?? 0;
      if (r.last && r.weekday && !n) parts.push(w("آخر يوم من الاثنين إلى الجمعة في الشهر", "on the last weekday (Monday to Friday) of the month", "le dernier jour ouvré (lundi à vendredi) du mois"));
      else if (r.last && r.weekday) parts.push(w(`أقرب يوم من الاثنين إلى الجمعة إلى اليوم الذي يسبق آخر الشهر ${byCount(n)}`, `on the weekday nearest to the day ${n} day${n > 1 ? "s" : ""} before the end of the month`, `le jour ouvré le plus proche du jour situé ${n} jour${n > 1 ? "s" : ""} avant la fin du mois`));
      else if (r.last) parts.push(n ? w(`قبل آخر يوم في الشهر ${byCount(n)}`, `${n} day${n > 1 ? "s" : ""} before the last day of the month`, `${n} jour${n > 1 ? "s" : ""} avant le dernier jour du mois`) : w("آخر يوم في الشهر", "on the last day of the month", "le dernier jour du mois"));
      else parts.push(w(`أقرب يوم من الاثنين إلى الجمعة إلى يوم ${r.day} ${ofMonth}`, `on the weekday (Monday to Friday) nearest to day ${r.day} ${ofMonth}`, `le jour ouvré le plus proche du ${r.day === 1 ? "1er" : r.day} ${ofMonth}`));
    }
  } else if (Array.isArray(spec.dow)) {
    const d = spec.dow;
    if (d.length === 7) { if (clockTime) parts.push(w("كل يوم", "every day", "tous les jours")); }
    else {
      const t = spans(d, lang, (x) => days[x - 1], (a, b) => w(`من ${a} إلى ${b}`, `${a} to ${b}`, `du ${a} au ${b}`));
      parts.push(w(d.length === 1 ? `كل يوم ${bare(t)}` : t.startsWith("من ") && !t.includes(" و") ? t : `أيام ${t}`, d.length === 1 ? `every ${t}` : / to /.test(t) && !/ and |,/.test(t) ? t : `on ${t}`, d.length === 1 ? `chaque ${t}` : t.startsWith("du ") ? t : `les ${t}`));
    }
  } else {
    const r = spec.dow!;
    const name = days[r.day - 1];
    parts.push(r.last ? w(`آخر يوم ${bare(name)} في الشهر`, `on the last ${name} ${ofMonth}`, `le dernier ${name} ${ofMonth}`)
      : w(`${NTH.ar[r.nth!]} يوم ${bare(name)} في الشهر`, `on the ${NTH.en[r.nth!]} ${name} ${ofMonth}`, `le ${NTH.fr[r.nth!]} ${name} ${ofMonth}`));
  }
  if (!allMonths) {
    const st = stepping(monf, 1);
    if (st && spec.month.length > 1) parts.push(every(st[1], "month", lang) + (st[0] === 1 ? "" : w(` بدءًا من ${months[st[0] - 1]}`, ` from ${months[st[0] - 1]}`, ` à partir de ${months[st[0] - 1]}`)));
    else {
      const t = spans(spec.month, lang, (m) => months[m - 1], (a, b) => w(`من ${a} إلى ${b}`, `${a} to ${b}`, `de ${a} à ${b}`));
      parts.push(w(t.startsWith("من ") ? t : `في ${t}`, / to /.test(t) && !/ and |,/.test(t) ? t : `in ${t}`, t.startsWith("de ") ? t : `en ${t}`));
    }
  }
  if (spec.year) {
    const st = stepping(yf, YEAR_MIN);
    parts.push(st && spec.year.length > 1 ? w(`كل ${arCount(st[1], "year")} بدءًا من ${st[0]}`, `every ${st[1]} years from ${st[0]}`, `tous les ${st[1]} ans à partir de ${st[0]}`) : w(`في ${spec.year.length > 1 ? "السنوات" : "سنة"} ${span(spec.year)}`, `${/ to /.test(span(spec.year)) ? "from" : "in"} ${span(spec.year)}`, spec.year.length > 2 ? spans(spec.year, lang, String, (a, b) => `de ${a} à ${b}`) : `en ${span(spec.year)}`));
  }
  const text = parts.join(lang === "ar" ? "، " : ", ");
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}
