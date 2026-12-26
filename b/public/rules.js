// What a design should not go live with. Reads plain strings, so Node can test it without Penpot.

/** Endings that make "name.ending" a web address when nobody wrote http or www. File endings (js, md, py, sh, zip) stay out. */
const ENDINGS = new Set(("com net org info biz edu gov int mil co io ai app dev me tv cc xyz online site website store shop tech space cloud live blog news agency studio design digital media company "
  + "center group academy school health clinic care law legal finance money bank travel tours restaurant cafe food fashion beauty fitness realestate house homes email chat social link click page host hosting domains "
  + "eg sa ae kw qa bh om jo lb ps sy iq ye ly tn dz ma mr sd so dj km tr ir pk in af uk de fr es it pt nl be ch at se no fi dk pl cz sk hu ro bg gr cy mt ie ru ua by us ca mx br ar cl pe uy za ng ke gh et tz "
  + "au nz jp kr cn tw hk sg my id th vn ph bd lk np ge am az kz uz il eu asia africa").split(" "));
const SECOND = /^(?:com|net|org|edu|gov|co|ac|or|ne|go|sch|med|mil)$/;
const WRONG_ENDING = { con: "com", cmo: "com", ocm: "com", comm: "com", coom: "com", vom: "com", xom: "com", cpm: "com", clm: "com", nte: "net", ner: "net", nett: "net", ogr: "org", orgg: "org", rog: "org" };
const WRONG_MAIL = { gmail: ["gmial", "gamil", "gmal", "gmai", "gnail", "gmaill", "gmil", "gimail", "gmeil"], hotmail: ["hotmial", "hotmal", "hotmil", "hotmaill", "homail"], yahoo: ["yaho", "yahooo", "yhaoo", "yahho"], outlook: ["outlok", "outloook", "oulook"], icloud: ["iclod", "icloude", "icoud"] };
const FREE_MAIL = /^(?:gmail|googlemail|hotmail|outlook|live|yahoo|ymail|icloud|me|aol|proton|protonmail|gmx|msn)\./;
const EXAMPLE = /^(?:example|(?:your|my|our|the)-?(?:own-?)?(?:domain|site|website|web|company|business|brand|store|shop|name|email|mail|url|link)(?:-?name)?|(?:domain|site|website|company|brand|store|business)-?name|domain|website|site|company|email|test|sample|demo|placeholder|url|lorem|loremipsum|foo|foobar|acme|test123)$/;
const PREVIEW = /(?:^|\.)(?:vercel\.app|netlify\.app|pages\.dev|workers\.dev|web\.app|firebaseapp\.com|herokuapp\.com|onrender\.com|up\.railway\.app|fly\.dev|ngrok\.io|ngrok-free\.app|ngrok\.app|trycloudflare\.com|webflow\.io|framer\.website|framer\.app|wixsite\.com|wpengine\.com|wpcomstaging\.com|kinsta\.cloud|lovable\.app|replit\.app|repl\.co|bolt\.host|glitch\.me|surge\.sh|myshopify\.com)$/;
const PRIVATE = /^(?:localhost|127(?:\.\d+){3}|0\.0\.0\.0|10(?:\.\d+){3}|192\.168(?:\.\d+){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d+){2}|.+\.(?:local|localhost|test|invalid|internal|lan))$/;

const LOREM = new Set("lorem ipsum dolor amet consectetur adipiscing adipisicing elit eiusmod tempor incididunt labore dolore magna aliqua enim minim veniam quis nostrud exercitation ullamco laboris nisi aliquip commodo consequat duis aute irure reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat proident sunt culpa officia deserunt mollit anim laborum vestibulum pellentesque habitant morbi tristique senectus netus malesuada fames egestas curabitur phasellus aenean praesent vivamus suspendisse sollicitudin".split(" "));
const AR = "\\u0621-\\u064A\\u0671-\\u06D3";
const ARABIC = new RegExp(`[${AR}]`);

const digits = (s) => s.replace(/[\u0660-\u0669]/g, (c) => c.charCodeAt(0) - 0x660).replace(/[\u06F0-\u06F9]/g, (c) => c.charCodeAt(0) - 0x6f0);

/** The part of a host that somebody registers: shop.acme.com.eg → acme.com.eg */
export function registrable(host) {
  const p = host.toLowerCase().replace(/\.$/, "").split(".");
  const n = p.length > 2 && p.at(-1).length === 2 && SECOND.test(p.at(-2)) ? 3 : 2;
  return p.slice(-n).join(".");
}
const ending = (host) => host.split(".").at(-1).toLowerCase();
const known = (host) => ENDINGS.has(ending(host)) || /^xn--/.test(ending(host));

/** Everything in a text that is, or was meant to be, a web address or an email: [{ kind, raw, at, host, email, wrong, better }] */
export function addresses(text) {
  const out = [];
  for (const m of text.matchAll(/\S+/g)) {
    const lead = m[0].match(/^[([{<"'«“‘،؛:]*/)[0].length;
    const raw = m[0].slice(lead).replace(/[)\]}>"'»”’.,;:!?،؛؟…]+$/, "");
    if (raw.length < 4) continue;
    const at = m.index + lead;
    const add = (o) => out.push({ raw, at, ...o });
    const plain = raw.replace(/^mailto:/i, "");

    const mail = plain.match(/^([^@\s/]+)@([^@\s/]+)$/);
    if (mail) {
      const host = mail[2].toLowerCase();
      if (/^[@.]|\.$/.test(host) || !/^[a-z0-9.\-\u0600-\u06FF]+$/.test(host)) { if (host.includes(".")) add({ kind: "email", host, email: plain, wrong: "shape" }); continue; }
      const brand = host.split(".")[0];
      const right = Object.keys(WRONG_MAIL).find((k) => WRONG_MAIL[k].includes(brand));
      const end = WRONG_ENDING[ending(host)];
      if (right || end || host.includes("..")) {
        const better = host.replace(/\.{2,}/g, ".").replace(/^[^.]+/, (x) => right ?? x).replace(/[^.]+$/, (x) => end ?? x);
        add({ kind: "email", host: better, email: plain, wrong: "typo", better: raw.replace(new RegExp(`${host.replace(/[.\-]/g, "\\$&")}$`, "i"), better) });
      } else if (host.includes(".")) add({ kind: "email", host, email: plain });
      continue;
    }

    // http and www, written right or nearly right
    const scheme = raw.match(/^([a-z]{3,7})([:;.]?)(\/{1,3})(?=[^/])/i);
    const http = scheme && /^h{0,2}t{1,3}p{1,2}s{0,2}$|^hpt{1,2}s?$/i.test(scheme[1]);
    const good = /^https?:\/\/(?!\/)/i.test(raw);
    let rest = raw;
    let wrong = "";
    let front = "";
    if (good) { front = raw.match(/^https?:\/\//i)[0]; rest = raw.slice(front.length); }
    else if (http) { front = `http${/s$/i.test(scheme[1]) ? "s" : ""}://`; rest = raw.slice(scheme[0].length); wrong = "typo"; }
    else if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) continue; // ftp://, app://: somebody knew what they wrote
    const www = rest.match(/^(w{2,5})([.,;])(?=[^.\s])/i);
    if (www && (www[1].length !== 3 || www[2] !== ".")) { rest = `www.${rest.slice(www[0].length)}`; wrong = "typo"; }
    const cut = rest.search(/[/?#:]/);
    let host = cut < 0 ? rest : rest.slice(0, cut);
    const path = cut < 0 ? "" : rest.slice(cut);
    if (/[^a-z0-9.,\-\u0600-\u06FF]/i.test(host)) continue;
    const said = Boolean(front) || /^www\./i.test(rest);
    // "today.In": a sentence that lost its space, not an address
    if (!said && /[a-z\u0600-\u06FF]\.[A-Z][a-z]*$/.test(host)) continue;
    const comma = host.match(/^((?:www\.)?[a-z0-9-]{3,}),(com|net|org)$/i);
    if (comma) { host = `${comma[1]}.${comma[2]}`; wrong = "typo"; }
    if (/,/.test(host)) continue;
    if (/\.{2,}/.test(host) && (said || known(host.replace(/\.{2,}/g, ".")))) { host = host.replace(/\.{2,}/g, "."); wrong = "typo"; }
    if (WRONG_ENDING[ending(host)] && host.includes(".")) { host = host.replace(/[^.]+$/, (x) => WRONG_ENDING[x.toLowerCase()]); wrong = "typo"; }
    const bare = host.toLowerCase();
    if (!said && !wrong && !(bare.includes(".") && known(bare) && /^[^.]+(?:\.[^.]+)+$/.test(bare) && !/^\d+(?:\.\d+)*$/.test(bare.replace(/\.[^.]+$/, "")))) continue;
    if (!bare.replace(/^www\./, "").includes(".") && !PRIVATE.test(bare)) { add({ kind: "link", host: bare, wrong: "short" }); continue; }
    add({ kind: "link", host: bare, insecure: /^http:/i.test(front), wrong, better: wrong ? front + host + path : "" });
  }
  // A space beside the dot: "acme .com"
  for (const m of text.matchAll(/(?<![\p{L}\p{N}.-])([a-z0-9-]{2,})( \.|\. )(com|net|org)(?:\.([a-z]{2}))?(?![\p{L}\p{N}])/giu)) {
    out.push({ kind: "link", raw: m[0], at: m.index, host: m[0].replace(/ /g, "").toLowerCase(), wrong: "typo", better: m[0].replace(/ /g, "") });
  }
  return out;
}

/** What is wrong with one address, as { level, rule, data, better } or null */
function judge(a) {
  const name = registrable(a.host.replace(/^www\./, ""));
  if (a.wrong === "short") return { level: "fix", rule: "linkShort" };
  if (a.wrong) return { level: "fix", rule: a.kind === "email" ? "emailTypo" : "linkTypo", better: a.better, data: { better: a.better ?? "" } };
  if (PRIVATE.test(a.host)) return { level: "fix", rule: "linkPrivate" };
  if (EXAMPLE.test(name.split(".")[0]) || /\.example$/.test(a.host)) return { level: "fix", rule: a.kind === "email" ? "emailExample" : "linkExample" };
  if (PREVIEW.test(a.host) || /^(?:staging|stage|dev|test|preview|uat|qa)\./.test(a.host)) return { level: "fix", rule: "linkPreview" };
  if (a.insecure) return { level: "look", rule: "linkHttp", better: a.raw.replace(/^http:/i, "https:"), data: {} };
  return null;
}

const HERE = "(?:text|title|sub-?title|heading|sub-?heading|headline|description|content|copy|caption|paragraph|label|name|image|photo|logo|tagline|quote)";
/** [rule, level, pattern]: every match is reported once per layer. */
const PATTERNS = [
  ["lorem", "fix", /lorem\s+ipsum|dolor\s+sit\s+amet|consectetur\s+adipi\w+|لوريم\s+[إاأ]يبسوم|(?:هذا\s+)?النص\s+هو\s+مثال\s+لنص|نص\s+(?:يمكن\s+أن\s+)?يستبدل\s+في\s+نفس\s+المساحة|مولد\s+النص\s+العربى/iu],
  // "Read the description here" is good link copy, so a bare "... here" only counts at the start of a line
  ["here", "fix", new RegExp(`^\\s*(?:your\\s+|the\\s+)?${HERE}\\s+here(?![\\p{L}])|(?<![\\p{L}])${HERE}\\s+goes\\s+here(?![\\p{L}])|replace\\s+(?:this|with\\s+your)\\s+${HERE}(?![\\p{L}])|click\\s+to\\s+edit`, "imu")],
  ["here", "look", new RegExp(`(?<![\\p{L}])(?:insert|add|enter|type|write|put)\\s+(?:your\\s+|the\\s+)?${HERE}\\s+here(?![\\p{L}])`, "iu")],
  ["here", "fix", /^\s*(?:ال)?(?:نص|عنوان|وصف|محتوى)\s+(?:يوضع\s+)?هنا|نص\s+(?:تجريبي|بديل|مؤقت)|(?:ضع|استبدل)\s+(?:هذا\s+)?(?:ال)?(?:نص|عنوان|وصف|محتوى|صورة)/mu],
  ["here", "look", /(?:اكتب|أدخل|ادخل|أضف|اضف)\s+(?:ال)?(?:نص|عنوان|وصف|محتوى|اسم|صورة)(?:ك)?\s+هنا/u],
  ["todo", "fix", /(?<![\p{L}\p{N}_])(?:TODO|TBD|TBC|FIXME|WIP|XXX+)(?![\p{L}\p{N}_-])/u],
  ["person", "look", /(?<![\p{L}])(?:j(?:ohn|ane)\s+(?:doe|smith)|joe\s+bloggs|foo\s*bar|acme\s+(?:inc|co|corp|corporation|ltd|company)|فلان\s+(?:الفلاني|الفلان|بن\s+فلان))(?![\p{L}])/iu],
  ["street", "look", /(?<![\p{N}])\d{1,5}\s+(?:main|any|example|street\s+name|your|sample|fake)\s*(?:st(?:reet)?|road|rd|avenue|ave)?(?![\p{L}])(?:\s*,)?|(?<![\p{L}])anytown(?![\p{L}])|(?<![\p{L}])city,\s*(?:state|country)(?![\p{L}])/iu],
  ["tag", "look", /\{\{[^{}\n]{0,40}\}\}|\{%[^{}\n]{0,40}%\}|<<[^<>\n]{1,40}>>|(?<![\p{L}\p{N}])%[A-Z_]{2,}%|\$\{[^{}\n]{1,40}\}|(?<![\p{L}\p{N}])\{[a-z_][a-z0-9_ ]{0,30}\}|(?<![\p{L}\p{N}])%[sd](?![\p{L}\p{N}])|\[(?:your|insert|first|last|full|company|client|customer|product|brand|user|city|date|price|number|phone|email|name|link|url|amount|اسم|رقم|تاريخ|المدينة|السعر|الشركة)[^\]\n]{0,30}\]/iu],
  ["xx", "look", /(?<![\p{L}\p{N}])[$€£]?\s?[x×]{2,}(?:[.\/\-:][x×]{2,})*(?![\p{L}\p{N}])/iu],
];
const GENERIC = /^(?:text|title|sub-?title|heading(?: \d)?|sub-?heading|headline|label|button(?: text| label)?|btn|cta|link(?: \d| text)?|paragraph|body(?: text)?|caption|menu item(?: \d)?|nav (?:item|link)(?: \d)?|item \d|list item(?: \d)?|card (?:title|text)|section title|product name|placeholder|tab \d|option \d|column \d|feature \d|step title|image alt|عنوان(?: فرعي)?|نص|زر|رابط|فقرة|اسم المنتج|عنصر \d)$/i;

function placeholderNumber(raw) {
  const d = digits(raw).replace(/\D/g, "");
  if (d.length < 7 || d.length > 16) return false;
  return /555\D?01\d\d$/.test(digits(raw)) || /01234567|12345678|1234567$|^1?1234567|(\d)\1{6,}|(?:0{6,})$/.test(d) || /^(?:1?2345678901?|1234567890)$/.test(d);
}

// Arabic letters that were stored as finished shapes, which is what many PDF files hand over when a text is copied.
const SHAPE = /[\uFB50-\uFD3D\uFD50-\uFDC7\uFE70-\uFEFC]/;
const FORMS = {};
{
  const sizes = "ء1آ2أ2ؤ2إ2ئ4ا2ب4ة2ت4ث4ج4ح4خ4د2ذ2ر2ز2س4ش4ص4ض4ط4ظ4ع4غ4ف4ق4ك4ل4م4ن4ه4و2ى2ي4";
  let at = 0xfe80;
  for (const [, n] of sizes.matchAll(/\D(\d)/g)) for (let i = 0; i < +n; i++) FORMS[String.fromCharCode(at++)] = ["alone", "last", "first", "middle"][i];
  for (; at <= 0xfefc; at += 2) { FORMS[String.fromCharCode(at)] = "alone"; FORMS[String.fromCharCode(at + 1)] = "last"; }
}
/** True when the shapes run backwards: words that begin with a last shape and end with a first one. */
function backwards(text) {
  let yes = 0;
  let no = 0;
  for (const word of text.match(/[\uFE80-\uFEFC\u064B-\u0652]+/g) ?? []) {
    const f = [...word].map((c) => FORMS[c]).filter(Boolean);
    for (let i = 0; i + 1 < f.length; i++) {
      if ((f[i] === "first" || f[i] === "middle") && (f[i + 1] === "middle" || f[i + 1] === "last")) no++;
      if ((f[i] === "last" || f[i] === "middle") && (f[i + 1] === "middle" || f[i + 1] === "first")) yes++;
    }
  }
  return yes > no;
}
const MIRROR = { "(": ")", ")": "(", "[": "]", "]": "[", "«": "»", "»": "«", "<": ">", ">": "<" };
const turn = (line) => [...line].reverse().map((c) => MIRROR[c] ?? c).join("")
  .replace(/[0-9A-Za-z\u0660-\u0669\u06F0-\u06F9][0-9A-Za-z\u0660-\u0669\u06F0-\u06F9.,:/%@_+-]*[0-9A-Za-z\u0660-\u0669\u06F0-\u06F9]/g, (s) => [...s].reverse().join(""));
/** Shapes back to letters, and a line that was stored from left to right back in reading order. */
export function letters(text) {
  const t = backwards(text) ? text.split("\n").map(turn).join("\n") : text;
  return t.replace(new RegExp(SHAPE.source, "g"), (c) => c.normalize("NFKC")).replace(/\uFDF2/g, "الله");
}

const LATIN_MARK = new RegExp(`(?<=[${AR}\\u064B-\\u0652»)])\\s?([,;?])(?=\\s|$|[${AR}])`, "g");
const SWAP = { ",": "،", ";": "؛", "?": "؟" };
const GARBLED = /(?:[ØÙÚÛ][\u0080-\u024F\u02C6\u02DC\u2010-\u2122]\s?){2,}|(?:[طظ][^\s\p{L}\p{N}.,!?،؛؟:()«»"'\-]){2,}|Ã[\u0080-\u00BF]|â€[\u0080-\u2122]|\uFFFD|\?{5,}/u;

/**
 * One text layer. item: { chars, direction }. now: the year that counts as today's.
 * Returns [{ level, rule, match, at, data, text }], where text is the whole corrected string if there is a safe correction.
 */
export function inspect(item, now) {
  const { chars } = item;
  const out = [];
  const add = (level, rule, match, at, data = {}, text = null) => out.push({ level, rule, match, at, data, ...(text !== null && text !== chars ? { text } : {}) });
  const swap = (at, was, by) => chars.slice(0, at) + by + chars.slice(at + was.length);

  let filler = false;
  for (const [rule, level, pattern] of PATTERNS) {
    if (out.some((f) => f.rule === rule)) continue;
    const m = chars.match(pattern);
    if (m) { add(level, rule, m[0].trim(), m.index + m[0].indexOf(m[0].trim())); if (rule === "lorem") filler = true; }
  }
  if (!filler) {
    const list = chars.toLowerCase().match(/[a-z]{3,}/g) ?? [];
    const latin = list.filter((w) => LOREM.has(w));
    if (list.length > 3 && new Set(latin).size > 2 && latin.length / list.length > 0.5) add("fix", "lorem", chars.trim().split(/\s+/).slice(0, 6).join(" "), chars.length - chars.trimStart().length);
  }
  if (GENERIC.test(chars.trim()) && !out.length) add("look", "generic", chars.trim(), chars.length - chars.trimStart().length);

  const links = addresses(chars);
  for (const a of links) {
    const j = judge(a);
    if (j) add(j.level, j.rule, a.raw, a.at, j.data, j.better ? swap(a.at, a.raw, j.better) : null);
  }
  const inLink = (i) => links.some((a) => i >= a.at && i < a.at + a.raw.length);

  for (const m of chars.matchAll(/[+(]{0,2}[\d\u0660-\u0669][\d\u0660-\u0669\s().\-]{5,}[\d\u0660-\u0669]/g)) if (!inLink(m.index) && placeholderNumber(m[0])) { add("look", "number", m[0], m.index); break; }

  const year = [...chars.matchAll(/(?:©|\(c\)|copyright|حقوق|محفوظة)[^\n]{0,60}/giu)][0];
  if (year) {
    const all = [...digits(year[0]).matchAll(/(?<!\d)(?:19|20)\d\d(?!\d)/g)];
    const last = all.at(-1);
    if (last && +last[0] < now) {
      const at = year.index + last.index;
      const was = chars.slice(at, at + 4);
      const by = /[\u0660-\u0669]/.test(was) ? String(now).replace(/\d/g, (c) => String.fromCharCode(0x660 + +c)) : String(now);
      add("look", "year", was, at, { now }, swap(at, was, by));
    }
  }
  const gap = chars.match(/(?<=\S)[ \u00A0]{2,}(?=\S)/);
  if (gap) add("look", "spaces", chars.slice(Math.max(0, gap.index - 12), gap.index + gap[0].length + 12), Math.max(0, gap.index - 12), {}, chars.replace(/(?<=\S)[ \u00A0]{2,}(?=\S)/g, " "));

  if (SHAPE.test(chars)) add("fix", "shapes", chars.trim().slice(0, 60), chars.length - chars.trimStart().length, {}, letters(chars));
  else if (GARBLED.test(chars)) { const m = chars.match(GARBLED); add("fix", "garbled", m[0].trim(), m.index); }
  else if (ARABIC.test(chars)) {
    const marks = [...chars.matchAll(LATIN_MARK)].filter((m) => !inLink(m.index));
    if (marks.length) {
      const m = marks[0];
      const from = Math.max(0, m.index - 14);
      let i = 0;
      add("look", "marks", chars.slice(from, m.index + m[0].length), from, {}, chars.replace(LATIN_MARK, (all, c, at) => (marks[i]?.index === at ? (i++, SWAP[c]) : all)));
    }
    const ar = (chars.match(new RegExp(`[${AR}]+`, "g")) ?? []).length;
    const la = (chars.match(/[A-Za-z]+/g) ?? []).length;
    // One word looks the same either way. A sentence does not: its full stop lands on the wrong side.
    if (item.direction === "ltr" && ar > la && ar > 1 && /[^\p{L}\p{M}\s]/u.test(chars.trim())) { const line = chars.trim().split("\n")[0].slice(0, 60); out.push({ level: "look", rule: "direction", match: line, at: chars.indexOf(line), data: {}, direction: "rtl" }); }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** The address behind a prototype link ("Open URL") */
export function inspectLink(url) {
  const bare = url.trim();
  if (!bare || /^(?:https?:\/\/)?(?:#|\/)*$/i.test(bare)) return [{ level: "fix", rule: "linkEmpty", match: bare || "…", at: 0, data: {} }];
  const a = addresses(bare)[0];
  const j = a && judge(a);
  return j ? [{ level: j.level, rule: j.rule, match: a.raw, at: a.at, data: j.data ?? {} }] : [];
}

/** One letter apart, or two neighbours swapped */
export function near(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

/** Every domain in the design, with where it stands: [{ domain, hosts, mail, web, places: [index of item] }] */
export function domains(items) {
  const all = new Map();
  items.forEach((item, i) => {
    for (const a of [...addresses(item.chars ?? ""), ...(item.links ?? []).flatMap((u) => addresses(u))]) {
      const host = a.host.replace(/^www\./, "");
      if (a.wrong === "short" || PRIVATE.test(host) || !host.includes(".")) continue;
      const domain = registrable(host);
      const d = all.get(domain) ?? { domain, hosts: new Set(), mail: false, web: false, places: [] };
      if (a.kind === "email") d.mail = true; else { d.web = true; d.hosts.add(host); }
      if (!d.places.includes(i)) d.places.push(i);
      all.set(domain, d);
    }
  });
  return [...all.values()].map((d) => ({ ...d, hosts: [...d.hosts], example: EXAMPLE.test(d.domain.split(".")[0]) || /\.example$/.test(d.domain) })).sort((a, b) => b.places.length - a.places.length || a.domain.localeCompare(b.domain));
}

/** Two spellings of what is probably one name: the rarer one is reported, once. */
export function lookalikes(list) {
  const own = list.filter((d) => !d.example && !FREE_MAIL.test(d.domain) && !PREVIEW.test(d.domain));
  const out = [];
  own.forEach((rare, i) => {
    const usual = own.slice(0, i).find((d) => {
      const [a, b] = [d.domain, rare.domain].map((x) => x.split(".")[0]);
      return a === b || (Math.min(a.length, b.length) > 4 && near(a, b));
    });
    if (usual) out.push({ domain: rare.domain, usual: usual.domain, places: rare.places });
  });
  return out;
}
