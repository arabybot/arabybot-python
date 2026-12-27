// Cron expressions (Vixie/cPanel flavour): parse, describe in Arabic or English, compute next runs.

export interface CronSpec {
  fields: string[];
  sets: number[][];
  /** Vixie rule: when both day-of-month and day-of-week are restricted, a day matches either. */
  domStar: boolean;
  dowStar: boolean;
}
export type Parsed = { ok: true; spec: CronSpec } | { ok: true; reboot: true } | { ok: false; field: number; value: string };

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const DEFS = [
  { min: 0, max: 59 },
  { min: 0, max: 23 },
  { min: 1, max: 31 },
  { min: 1, max: 12, names: MONTHS, offset: 1 },
  { min: 0, max: 7, names: DAYS, offset: 0 },
];
export const MACROS: Record<string, string> = {
  "@yearly": "0 0 1 1 *", "@annually": "0 0 1 1 *", "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0", "@daily": "0 0 * * *", "@midnight": "0 0 * * *", "@hourly": "0 * * * *",
};

function parseField(text: string, i: number): number[] | null {
  const def = DEFS[i];
  const out = new Set<number>();
  const val = (x: string) => {
    const lower = x.toLowerCase();
    if (def.names) {
      const n = def.names.indexOf(lower);
      if (n >= 0) return n + (def.offset ?? 0);
    }
    if (!/^\d+$/.test(x)) return NaN;
    return Number(x);
  };
  for (const part of text.split(",")) {
    const m = part.match(/^(\*|[a-z0-9]+(?:-[a-z0-9]+)?)(?:\/(\d+))?$/i);
    if (!m) return null;
    const step = m[2] ? Number(m[2]) : 1;
    if (!(step >= 1)) return null;
    let lo: number, hi: number;
    if (m[1] === "*") {
      lo = def.min;
      hi = i === 4 ? 6 : def.max;
    } else if (m[1].includes("-")) {
      const [a, b] = m[1].split("-");
      lo = val(a);
      hi = val(b);
    } else {
      lo = val(m[1]);
      hi = m[2] ? (i === 4 ? 6 : def.max) : lo;
    }
    if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo < def.min || hi > def.max || lo > hi) return null;
    if (step > def.max) return null;
    for (let v = lo; v <= hi; v += step) out.add(i === 4 && v === 7 ? 0 : v);
  }
  return [...out].sort((a, b) => a - b);
}

export function parseCron(expr: string): Parsed {
  let e = expr.trim().replace(/\s+/g, " ");
  if (e.toLowerCase() === "@reboot") return { ok: true, reboot: true };
  if (MACROS[e.toLowerCase()]) e = MACROS[e.toLowerCase()];
  const fields = e.split(" ");
  if (fields.length !== 5) return { ok: false, field: fields.length < 5 ? fields.length : 5, value: e };
  const sets: number[][] = [];
  for (let i = 0; i < 5; i++) {
    const s = parseField(fields[i], i);
    if (!s || !s.length) return { ok: false, field: i, value: fields[i] };
    sets.push(s);
  }
  return { ok: true, spec: { fields, sets, domStar: fields[2].startsWith("*"), dowStar: fields[4].startsWith("*") } };
}

/** Six fields, seconds first (BullMQ, node-cron and other programs): the seconds on their own and the five fields cron knows. */
export function splitSeconds(expr: string): { sec: string; rest: string } | null {
  const f = expr.trim().split(/\s+/);
  return f.length === 6 && !/[?#]|(^|[\s,\d])L|\dW/i.test(f.join(" ")) ? { sec: f[0], rest: f.slice(1).join(" ") } : null;
}
export const parseSeconds = (text: string) => parseField(text, 0);

const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Next `count` run times after `from`, in local time or UTC. */
export function nextRuns(spec: CronSpec, from: Date, count = 5, utc = false): Date[] {
  const [mins, hours, doms, months, dows] = spec.sets;
  const make = (y: number, mo: number, d: number, h = 0, mi = 0) => (utc ? new Date(Date.UTC(y, mo - 1, d, h, mi)) : new Date(y, mo - 1, d, h, mi));
  const start = new Date(from.getTime() + 60_000);
  let y = utc ? start.getUTCFullYear() : start.getFullYear();
  let mo = (utc ? start.getUTCMonth() : start.getMonth()) + 1;
  let d = utc ? start.getUTCDate() : start.getDate();
  const h0 = utc ? start.getUTCHours() : start.getHours();
  const m0 = utc ? start.getUTCMinutes() : start.getMinutes();
  const out: Date[] = [];
  for (let i = 0; i < 366 * 9 && out.length < count; i++) {
    if (months.includes(mo)) {
      const dow = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
      const domOk = doms.includes(d);
      const dowOk = dows.includes(dow);
      // A field that starts with "*" ("*" or "*/5") must match too; only two fields without it are an "or".
      const dayOk = spec.domStar || spec.dowStar ? domOk && dowOk : domOk || dowOk;
      if (dayOk) {
        for (const h of hours) {
          if (i === 0 && h < h0) continue;
          for (const mi of mins) {
            if (i === 0 && h === h0 && mi < m0) continue;
            const t = make(y, mo, d, h, mi);
            // Skip local times that don't exist (DST jump).
            if (!utc && (t.getHours() !== h || t.getMinutes() !== mi)) continue;
            out.push(t);
            if (out.length >= count) return out;
          }
        }
      }
    }
    d++;
    if (d > daysIn(y, mo)) {
      d = 1;
      mo++;
      if (mo > 12) {
        mo = 1;
        y++;
      }
    }
  }
  return out;
}

/** The same for six fields: every wanted second of the minutes that match. */
export function nextRunsWithSeconds(spec: CronSpec, secs: number[], from: Date, count = 5, utc = false): Date[] {
  // One minute back, so that the seconds left in the current minute are not lost.
  return nextRuns(spec, new Date(from.getTime() - 60_000), count + 1, utc)
    .flatMap((m) => secs.map((s) => new Date(m.getTime() + s * 1000)))
    .filter((t) => t > from)
    .slice(0, count);
}

// ---------- human description ----------

type Lang = "ar" | "en" | "fr";
const AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const AR_DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const EN_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const FR_MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const FR_DAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

export const pad = (n: number) => String(n).padStart(2, "0");
export const join = (items: string[], lang: Lang) => {
  if (items.length <= 1) return items.join("");
  if (lang === "ar") return `${items.slice(0, -1).join("، ")} و${items[items.length - 1]}`;
  return `${items.slice(0, -1).join(", ")} ${lang === "fr" ? "et" : "and"} ${items[items.length - 1]}`;
};

const AR_UNITS = {
  second: { one: "ثانية", two: "ثانيتين", few: "ثوانٍ", many: "ثانية" },
  minute: { one: "دقيقة", two: "دقيقتين", few: "دقائق", many: "دقيقة" },
  hour: { one: "ساعة", two: "ساعتين", few: "ساعات", many: "ساعة" },
  day: { one: "يوم", two: "يومين", few: "أيام", many: "يومًا" },
  month: { one: "شهر", two: "شهرين", few: "أشهر", many: "شهرًا" },
};
export function every(n: number, unit: keyof typeof AR_UNITS, lang: Lang) {
  if (lang === "en") return n === 1 ? `every ${unit}` : `every ${n} ${unit}s`;
  if (lang === "fr") {
    const fr = { second: ["toutes les", "secondes"], minute: ["toutes les", "minutes"], hour: ["toutes les", "heures"], day: ["tous les", "jours"], month: ["tous les", "mois"] }[unit];
    return n === 1 ? `${fr[0]} ${fr[1]}` : `${fr[0]} ${n} ${fr[1]}`;
  }
  const u = AR_UNITS[unit];
  if (n === 1) return `كل ${u.one}`;
  if (n === 2) return `كل ${u.two}`;
  if (n <= 10) return `كل ${n} ${u.few}`;
  return `كل ${n} ${u.many}`;
}

const single = (f: string) => /^\d+$/.test(f);
const stepOf = (f: string) => f.match(/^\*\/(\d+)$/)?.[1];

/** Sorted values as compact text: [1,2,3,5] → "1-3, 5" style using the language's words. */
function setText(values: number[], lang: Lang, name: (v: number) => string, frRange = (a: string, b: string) => `de ${a} à ${b}`) {
  const runs: [number, number][] = [];
  for (const v of values) {
    const last = runs[runs.length - 1];
    if (last && v === last[1] + 1) last[1] = v;
    else runs.push([v, v]);
  }
  const parts = runs.map(([a, b]) =>
    a === b ? name(a) : b === a + 1 ? join([name(a), name(b)], lang) : lang === "ar" ? `من ${name(a)} إلى ${name(b)}` : lang === "fr" ? frRange(name(a), name(b)) : `${name(a)} through ${name(b)}`);
  return join(parts, lang);
}

export function describe(spec: CronSpec, lang: Lang): string {
  if (lang === "fr") return describeFr(spec);
  const [mf, hf, domf, monf, dowf] = spec.fields;
  const [mins, hours, doms, months, dows] = spec.sets;
  const ar = lang === "ar";
  let time: string;
  let hasTime = true;

  if (mf === "*" && hf === "*") { time = every(1, "minute", lang); hasTime = false; }
  else if (stepOf(mf) && hf === "*") { time = every(Number(stepOf(mf)), "minute", lang); hasTime = false; }
  else if (single(mf) && hf === "*") {
    time = Number(mf) === 0 ? (ar ? "كل ساعة في بدايتها" : "every hour, on the hour") : ar ? `كل ساعة عند الدقيقة ${Number(mf)}` : `every hour at minute ${Number(mf)}`;
    hasTime = false;
  } else if (single(mf) && stepOf(hf)) {
    const n = Number(stepOf(hf));
    time = Number(mf) === 0 ? `${every(n, "hour", lang)}${ar ? " في بدايتها" : ", on the hour"}` : `${every(n, "hour", lang)} ${ar ? `عند الدقيقة ${Number(mf)}` : `at minute ${Number(mf)}`}`;
    hasTime = false;
  } else if (mins.length * hours.length <= 6) {
    const times = hours.flatMap((h) => mins.map((m) => `${pad(h)}:${pad(m)}`));
    time = ar ? `عند الساعة ${join(times, lang)}` : `at ${join(times, lang)}`;
  } else if (single(mf) && hours.every((h, i) => i === 0 || h === hours[i - 1] + 1)) {
    const a = `${pad(hours[0])}:${pad(Number(mf))}`;
    const b = `${pad(hours[hours.length - 1])}:${pad(Number(mf))}`;
    time = ar ? `كل ساعة من ${a} إلى ${b}` : `every hour from ${a} to ${b}`;
  } else if (single(mf)) {
    const hs = setText(hours, lang, (h) => pad(h) + ":" + pad(Number(mf)));
    time = ar ? `عند الدقيقة ${Number(mf)} من الساعات ${hs}` : `at minute ${Number(mf)} past the hours ${hs}`;
  } else {
    const ms = stepOf(mf) ? every(Number(stepOf(mf)), "minute", lang) : (ar ? `في الدقائق ${setText(mins, lang, String)}` : `at minutes ${setText(mins, lang, String)}`);
    const hs = hf === "*" ? "" : ar ? `، خلال الساعات ${setText(hours, lang, (h) => pad(h))}` : `, during hours ${setText(hours, lang, (h) => pad(h))}`;
    time = ms + hs;
    hasTime = false;
  }

  const dayName = (d: number) => (ar ? AR_DAYS[d] : EN_DAYS[d]);
  const monName = (m: number) => (ar ? AR_MONTHS[m - 1] : EN_MONTHS[m - 1]);
  const parts: string[] = [];
  const domPart = spec.domStar
    ? (stepOf(domf) ? every(Number(stepOf(domf)), "day", lang) : "")
    : ar ? `في ${doms.length === 1 ? "اليوم" : "الأيام"} ${setText(doms, lang, String)} من كل شهر` : `on day${doms.length === 1 ? "" : "s"} ${setText(doms, lang, String)} of the month`;
  const dowText = setText(dows, lang, dayName);
  const dowPart = spec.dowStar ? "" : ar ? (dows.length === 1 ? `يوم ${dowText}` : dowText.startsWith("من ") ? dowText : `أيام ${dowText}`) : `on ${dowText}`;
  if (domPart && dowPart) parts.push(ar ? `${domPart} أو ${dowPart}` : `${domPart} or ${dowPart}`);
  else if (domPart) parts.push(domPart);
  else if (dowPart) parts.push(dowPart);
  else if (hasTime && monf === "*") parts.push(ar ? "كل يوم" : "every day");

  if (monf !== "*") {
    const step = stepOf(monf);
    parts.push(step ? every(Number(step), "month", lang) : ar ? `في ${setText(months, lang, monName)}` : `in ${setText(months, lang, monName)}`);
  }

  let text = [time, ...parts].join(ar ? "، " : ", ");
  text = text.charAt(0).toUpperCase() + text.slice(1);
  return `${text}.`;
}

/** A six-field expression in words. Second 0 alone says nothing new, so it reads like the five fields. */
export function describeWithSeconds(spec: CronSpec, sec: string, lang: Lang): string {
  const five = describe(spec, lang);
  if (/^0+$/.test(sec)) return five;
  const secs = parseSeconds(sec)!;
  const low = five.charAt(0).toLowerCase() + five.slice(1);
  const step = sec === "*" ? "1" : stepOf(sec);
  const list = setText(secs, lang, String);
  const when = step ? every(Number(step), "second", lang)
    : lang === "ar" ? `في ${secs.length === 1 ? "الثانية" : "الثواني"} ${list}`
    : lang === "fr" ? `${secs.length === 1 ? "à la seconde" : "aux secondes"} ${list}`
    : `at second${secs.length === 1 ? "" : "s"} ${list}`;
  const all = spec.fields.every((f) => f === "*");
  const text = lang === "ar" ? (all ? `${when} من كل دقيقة.` : `${when} من هذه الدقائق: ${low}`)
    : lang === "fr" ? (all ? `${when} de chaque minute.` : `${when} de ces minutes : ${low}`)
    : all ? `${when} of every minute.` : `${when} of these minutes: ${low}`;
  return (all && step ? `${when}.` : text).replace(/^./, (c) => c.toUpperCase());
}

/** The same reading in French: «toutes les 5 minutes», «à 03:00, du lundi au vendredi». */
function describeFr(spec: CronSpec): string {
  const [mf, hf, domf, monf] = spec.fields;
  const [mins, hours, doms, months, dows] = spec.sets;
  const m = Number(mf);
  let time: string;
  let hasTime = true;

  if (mf === "*" && hf === "*") { time = every(1, "minute", "fr"); hasTime = false; }
  else if (stepOf(mf) && hf === "*") { time = every(Number(stepOf(mf)), "minute", "fr"); hasTime = false; }
  else if (single(mf) && hf === "*") {
    time = m === 0 ? "toutes les heures, à l'heure pile" : `toutes les heures à la minute ${m}`;
    hasTime = false;
  } else if (single(mf) && stepOf(hf)) {
    time = `${every(Number(stepOf(hf)), "hour", "fr")}${m === 0 ? ", à l'heure pile" : ` à la minute ${m}`}`;
    hasTime = false;
  } else if (mins.length * hours.length <= 6) {
    time = `à ${join(hours.flatMap((h) => mins.map((x) => `${pad(h)}:${pad(x)}`)), "fr")}`;
  } else if (single(mf) && hours.every((h, i) => i === 0 || h === hours[i - 1] + 1)) {
    time = `toutes les heures de ${pad(hours[0])}:${pad(m)} à ${pad(hours[hours.length - 1])}:${pad(m)}`;
  } else if (single(mf)) {
    time = `à la minute ${m} des heures ${setText(hours, "fr", (h) => pad(h) + ":" + pad(m))}`;
  } else {
    const ms = stepOf(mf) ? every(Number(stepOf(mf)), "minute", "fr") : `aux minutes ${setText(mins, "fr", String)}`;
    time = ms + (hf === "*" ? "" : `, pendant les heures ${setText(hours, "fr", (h) => pad(h))}`);
    hasTime = false;
  }

  const parts: string[] = [];
  const domPart = spec.domStar
    ? (stepOf(domf) ? every(Number(stepOf(domf)), "day", "fr") : "")
    : `${doms.length === 1 ? "le" : "les"} ${setText(doms, "fr", (d) => (d === 1 ? "1er" : String(d)))} du mois`;
  const dowText = setText(dows, "fr", (d) => FR_DAYS[d], (a, b) => `du ${a} au ${b}`);
  const dowPart = spec.dowStar ? "" : dows.length === 1 ? `le ${dowText}` : dowText.startsWith("du ") ? dowText : `les ${dowText}`;
  if (domPart && dowPart) parts.push(`${domPart} ou ${dowPart}`);
  else if (domPart) parts.push(domPart);
  else if (dowPart) parts.push(dowPart);
  else if (hasTime && monf === "*") parts.push("tous les jours");

  if (monf !== "*") {
    const step = stepOf(monf);
    const mt = setText(months, "fr", (x) => FR_MONTHS[x - 1]);
    parts.push(step ? every(Number(step), "month", "fr") : mt.startsWith("de ") ? mt : `en ${mt}`);
  }

  const text = [time, ...parts].join(", ");
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}
