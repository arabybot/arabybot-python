/* textarea-proofreader 1.0.0 | MIT | github.com/arabybot/textarea-proofreader */
(function (global) {
"use strict";

/**
 * What LanguageTool does not know about everyday Arabic writing.
 *
 * KNOWN: a spelling people type a hundred times a day and what it should be. LanguageTool finds many of them,
 * but its first suggestion is often another word: «هذة» gets «هدة» before «هذه».
 * DIALECT: words that are right in Egypt, the Gulf, the Levant or North Africa, and no mistake in a chat.
 */
const PAIRS = `
انا أنا|انت أنت|انتي أنتِ|انتم أنتم|اننا أننا,إننا|انه أنه,إنه|انها أنها,إنها|انهم أنهم,إنهم|انني أنني,إنني|اني أني,إني|ان أن,إن|لان لأن|لانه لأنه|لانها لأنها|لاننا لأننا|بان بأن|بانه بأنه
الى إلى|اليك إليك|اليكم إليكم|اليه إليه|اليها إليها|الينا إلينا|اليهم إليهم|اذا إذا|او أو|اي أي|اى أي|ايضا أيضًا|الا إلا,ألا|اما أما,إما|انما إنما|اين أين
اكثر أكثر|الاكثر الأكثر|اقل أقل|الاقل الأقل|افضل أفضل|الافضل الأفضل|احسن أحسن|اكبر أكبر|اصغر أصغر|اغلى أغلى|ارخص أرخص|اسرع أسرع|اقرب أقرب|اعلى أعلى|اول أول|الاول الأول|الاولى الأولى|اولا أولًا|اخر آخر|الاخر الآخر|اخرى أخرى|الاخرى الأخرى|الاخير الأخير|الاخيرة الأخيرة|اخيرا أخيرًا
الان الآن|امس أمس|ابدا أبدًا|احيانا أحيانًا|اثناء أثناء|ايام أيام|الايام الأيام|اسبوع أسبوع|الاسبوع الأسبوع|اسبوعين أسبوعين|اسابيع أسابيع|اشهر أشهر|الاحد الأحد|الاربعاء الأربعاء|اوقات أوقات|الاوقات الأوقات
اهلا أهلًا|اسف آسف|اسفين آسفين|اكيد أكيد|ارجو أرجو|اريد أريد|احب أحب|اعرف أعرف|احد أحد|امام أمام|امر أمر|اشياء أشياء|انواع أنواع|الانواع الأنواع|اماكن أماكن|ارقام أرقام|الارقام الأرقام|اصلي أصلي|الاصلي الأصلي|اصلية أصلية|الاصلية الأصلية|اطفال أطفال|الاطفال الأطفال
اسعار أسعار|الاسعار الأسعار|اسعارنا أسعارنا|احجام أحجام|الاحجام الأحجام|الوان ألوان|الالوان الألوان|اسود أسود|الاسود الأسود|ابيض أبيض|الابيض الأبيض|احمر أحمر|الاحمر الأحمر|ازرق أزرق|الازرق الأزرق|اخضر أخضر|اصفر أصفر
ارسال إرسال|ارسلنا أرسلنا|ارسلت أرسلت|اضافة إضافة|الاضافة الإضافة|اضافية إضافية|اضف أضف|الغاء إلغاء|اعادة إعادة|ايقاف إيقاف|انهاء إنهاء|انشاء إنشاء|اعلان إعلان|الاعلان الإعلان|اعلانات إعلانات|الاعلانات الإعلانات|ادارة إدارة|الادارة الإدارة|امكانية إمكانية|اصدار إصدار|انتاج إنتاج|ايصال إيصال|الايصال الإيصال|اجمالي إجمالي|الاجمالي الإجمالي|اجراءات إجراءات|اجرائات إجراءات|ايميل إيميل|الايميل الإيميل|الكتروني إلكتروني|الكترونية إلكترونية|الالكتروني الإلكتروني|الالكترونية الإلكترونية|الاردن الأردن|الامارات الإمارات|الاسكندرية الإسكندرية
إسم اسم|الإسم الاسم|إسمك اسمك|إشتراك اشتراك|الإشتراك الاشتراك|إستلام استلام|الإستلام الاستلام|إستبدال استبدال|الإستبدال الاستبدال|إسترجاع استرجاع|الإسترجاع الاسترجاع|إستفسار استفسار|الإستفسار الاستفسار|إستخدام استخدام|الإستخدام الاستخدام|إختيار اختيار|الإختيار الاختيار|إنتظار انتظار|الإنتظار الانتظار|إتصال اتصال|الإتصال الاتصال|إنتهاء انتهاء|إعتذار اعتذار|إبن ابن|إمرأة امرأة|إشترى اشترى|إشتريت اشتريت|إضغط اضغط|إختر اختر|إستخدم استخدم|إستلم استلم|إشترك اشترك|إحصل احصل|إطلب اطلب|إدفع ادفع|إبدأ ابدأ|ابدء ابدأ|تبدء تبدأ
لاكن لكن|ولاكن ولكن|هاذا هذا|هاذه هذه|هذة هذه|هاؤلاء هؤلاء|ذالك ذلك|كذالك كذلك|اللة الله|بأذن بإذن|شئ شيء|شيئ شيء|شىء شيء|بطئ بطيء|سئ سيئ|سيء سيئ|مسؤل مسؤول|قرائة قراءة|كفائة كفاءة|خطاء خطأ|مساءا مساءً|بناءا بناءً|ابتداءا ابتداءً|انشاءالله إن شاء الله|إنشاءالله إن شاء الله|ماشاءالله ما شاء الله
فى في|التى التي|الذى الذي|هى هي|اللذي الذي|اللتي التي`;

const CHAT_WORDS = `
عايز عاوز عايزة عاوزة عايزه عاوزه عايزين عاوزين كام دلوقتي دلوقت ازيك إزيك ازاي إزاي ايه إيه ليه فين امتى إمتى مين بتاع بتاعت بتاعة بتوع بتاعي بتاعك كده كدا كدة معلش اوي أوي برضه برضو بردو النهارده النهاردة بكرة بكره بكرا امبارح إمبارح حاجة لسه لسة مفيش مافيش مش ده دي دول اهو أهو طب يلا ماشي حضرتك حضرتكم فندم يافندم اللي إللي علشان عشان زي زيي جوه جوا برا برة برّه بيك بيكي بيكم ليك ليكي ليكم معاك معاكي معاكم معانا كويس كويسة وحش ابعتلي ابعتلك هبعتلك هنبعتلك ابعتهولي خليك خليني شوية بص بصي
ابغى أبغى ابغا أبغا ابي أبي تبي تبغى تبغين تبون نبي نبغى يبي يبغى وش ايش إيش شلون اشلون شلونك وين ليش الحين ذحين دحين هالحين زين مره مرا هذي هاذي كذا مو مب ماهو وايد واجد شوي شنو ودي ابغاه عطني اعطيني حياك هلا ياهلا تكفى توصلون ترسلون عندكم
بدي بدك بدكم بدنا بده بدها شو هلق هلأ كتير منيح منيحة هيك هاد هاي هدول لسا قديش أديش مشان منشان عنجد ياريت
بغيت واش شحال دابا بزاف ديال ديالي ديالك كيفاش علاش راه غادي توا برشا باهي قداش فما نتاع تاع`;

const KNOWN = new Map(PAIRS.trim().split(/[|\n]/).map((p) => {
  const at = p.indexOf(" ");
  return [p.slice(0, at), p.slice(at + 1).split(",")];
}).filter(([wrong, right]) => !right.includes(wrong)));
const DIALECT = new Set(CHAT_WORDS.trim().split(/\s+/));

const LETTER = /[\u0621-\u064A\u064B-\u0652\u0670-\u06D3]/;
const bare = (word) => word.replace(/[\u064B-\u0652\u0670\u0640]/g, "");

/** Two spellings that differ only in what people most often leave out have one key: hamza, ة or ه, ى or ي. */
const key = (word) => bare(word).replace(/[أإآٱ]/g, "ا").replace(/ة$/, "ه").replace(/ى$/, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي");

/** «وانا» and «فانا» are «انا» with a letter in front. */
function lookUp(word) {
  const plain = bare(word);
  if (KNOWN.has(plain)) return KNOWN.get(plain);
  const first = plain[0];
  if ((first === "و" || first === "ف") && plain.length > 3 && KNOWN.has(plain.slice(1))) return KNOWN.get(plain.slice(1)).map((r) => first + r);
  return null;
}

/** Everything that is right for this word, the likeliest first. `before` and `after` are its neighbours. */
function known(word, before = "", after = "") {
  const right = lookUp(word);
  if (!right || right.length < 2) return right;
  // After «قال» and at the start of a sentence «إن», otherwise «أن».
  const open = !before || /^(و|ف)?(قال|قالت|يقول|تقول|حيث|شاء)$/.test(bare(before)) || bare(after) === "شاء";
  return open ? [...right].sort((a, b) => Number(/^.?إ/.test(b)) - Number(/^.?إ/.test(a))) : right;
}

function isDialect(word) {
  const plain = bare(word);
  if (DIALECT.has(plain)) return true;
  if (/^[وف]/.test(plain) && DIALECT.has(plain.slice(1))) return true;
  // Egyptian: بيوصل, هنبعت, and مينفعش, معرفش
  return /^[وف]?[هب][يتنا].{2,}$/.test(plain) || /^م.{2,}ش$/.test(plain);
}

/** Puts the suggestions that keep the writer's own letters first, and leaves out those that only move the space. */
function order(word, suggestions) {
  const same = word.replace(/\s+/g, "");
  const fit = suggestions.filter((s) => !/\S\s+\S/.test(word) || s.replace(/\s+/g, "") !== same);
  const k = key(word);
  return [...fit.filter((s) => key(s) === k), ...fit.filter((s) => key(s) !== k)];
}


const PUBLIC_SERVER = "https://api.languagetool.org/v2";
// The public service takes 20 KB a request and 75 KB a minute (https://dev.languagetool.org/public-http-api).
const MOST_BYTES = 18_000;
const MOST_PIECES = 3;
const MOST_SUGGESTIONS = 5;

class ProofreaderError extends Error {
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
function pieces(text, most = MOST_BYTES) {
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
function local(text, {dialect = false} = {}) {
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
function read(answer, text, at = 0, {dialect = false} = {}) {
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
function merge(mine, theirs) {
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
async function check(text, {language = "auto", server = PUBLIC_SERVER, dialect = false, signal, fetch = globalThis.fetch} = {}) {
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
function correct(text, issues, issue, value) {
  const by = value.length - (issue.end - issue.start);
  return {
    text: text.slice(0, issue.start) + value + text.slice(issue.end),
    issues: issues.filter((i) => i !== issue).map((i) => (i.start >= issue.end ? {...i, start: i.start + by, end: i.end + by} : i)),
  };
}

/** The list after the writer typed: moved with the text, without the places that changed. */
function follow(before, after, issues) {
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

/** What the bar under the text box says. */
const WORDS = {
  ar: {
    check: "دقّق النص", checking: "جارٍ التدقيق", by: "التدقيق من", ignore: "تجاهل", fixAll: "صحّح الواضح ({n})", select: "أظهر الكلمة في النص",
    none: "لم نجد أخطاء.", empty: "اكتب نصًّا أولًا.", some: (n) => (n === 1 ? "ملاحظة واحدة." : n === 2 ? "ملاحظتان." : n <= 10 ? `${n} ملاحظات.` : `${n} ملاحظة.`),
    kinds: {spelling: "إملاء", grammar: "نحو", punctuation: "ترقيم", style: "أسلوب"},
    errors: {long: "النص أطول مما تقبله الخدمة في المرة الواحدة. دقّق جزءًا منه.", busy: "الخدمة مشغولة الآن. جرّب بعد دقيقة.", offline: "تعذّر الوصول إلى خدمة التدقيق. تحقق من الاتصال.", refused: "لم تقبل خدمة التدقيق الطلب."},
    dir: "rtl",
  },
  en: {
    check: "Check the text", checking: "Checking", by: "Checked with", ignore: "Ignore", fixAll: "Fix the clear ones ({n})", select: "Show the word in the text",
    none: "No mistakes found.", empty: "Write something first.", some: (n) => (n === 1 ? "1 remark." : `${n} remarks.`),
    kinds: {spelling: "Spelling", grammar: "Grammar", punctuation: "Punctuation", style: "Style"},
    errors: {long: "The text is longer than the service takes at once. Check a part of it.", busy: "The service is busy. Try again in a minute.", offline: "The checking service can't be reached. Check your connection.", refused: "The checking service did not accept the request."},
    dir: "ltr",
  },
  fr: {
    check: "Vérifier le texte", checking: "Vérification", by: "Vérifié avec", ignore: "Ignorer", fixAll: "Corriger les cas clairs ({n})", select: "Montrer le mot dans le texte",
    none: "Aucune faute trouvée.", empty: "Écrivez d'abord un texte.", some: (n) => (n === 1 ? "1 remarque." : `${n} remarques.`),
    kinds: {spelling: "Orthographe", grammar: "Grammaire", punctuation: "Ponctuation", style: "Style"},
    errors: {long: "Le texte est trop long pour une seule vérification. Vérifiez-en une partie.", busy: "Le service est occupé. Réessayez dans une minute.", offline: "Le service de vérification est injoignable. Vérifiez votre connexion.", refused: "Le service de vérification n'a pas accepté la demande."},
    dir: "ltr",
  },
};

const COPIED = ["fontFamily", "fontSize", "fontWeight", "fontStyle", "fontStretch", "fontVariant", "fontFeatureSettings", "lineHeight", "letterSpacing", "wordSpacing", "textAlign", "textIndent", "textTransform", "direction", "tabSize", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "wordBreak", "overflowWrap"];

/** The lines under the words: a see-through copy of the text that lies on the text box and takes no clicks. */
function marksFor(area) {
  const doc = area.ownerDocument;
  const box = doc.createElement("div");
  box.className = "tp-marks";
  box.setAttribute("aria-hidden", "true");
  area.before(box);

  const place = () => {
    const css = getComputedStyle(area);
    for (const name of COPIED) box.style[name] = css[name];
    box.style.left = `${area.offsetLeft + area.clientLeft}px`;
    box.style.top = `${area.offsetTop + area.clientTop}px`;
    box.style.width = `${area.clientWidth}px`;
    box.style.height = `${area.clientHeight}px`;
    box.scrollTop = area.scrollTop;
  };
  const scroll = () => { box.scrollTop = area.scrollTop; };
  const watch = new ResizeObserver(place);
  watch.observe(area);
  if (area.offsetParent) watch.observe(area.offsetParent);
  area.addEventListener("scroll", scroll, {passive: true});

  return {
    draw(issues) {
      const text = area.value;
      const nodes = [];
      let at = 0;
      for (const issue of issues) {
        nodes.push(text.slice(at, issue.start));
        const mark = doc.createElement("span");
        mark.className = `tp-mark tp-${issue.kind}`;
        mark.textContent = text.slice(issue.start, issue.end);
        nodes.push(mark);
        at = issue.end;
      }
      // A last line that is empty needs a letter to have a height.
      nodes.push(`${text.slice(at)}\u200b`);
      box.replaceChildren(...(issues.length ? nodes : []));
      if (issues.length) place();
    },
    remove() {
      watch.disconnect();
      area.removeEventListener("scroll", scroll);
      box.remove();
    },
  };
}


const attached = new WeakMap();

/**
 * Puts a "Check the text" bar under a text box.
 * @param {HTMLTextAreaElement} area
 * @param {{language?: string, server?: string, dialect?: boolean, ui?: "ar"|"en"|"fr"}} [options]
 *   What is left out comes from the element: data-proofreader, data-proofreader-server, data-proofreader-dialect, data-proofreader-ui.
 */
function attach(area, options = {}) {
  if (attached.has(area)) return attached.get(area);
  const doc = area.ownerDocument;
  const data = area.dataset;
  const settings = () => ({
    language: options.language || data.proofreader || "auto",
    server: options.server || data.proofreaderServer || PUBLIC_SERVER,
    dialect: options.dialect ?? (data.proofreaderDialect !== undefined && data.proofreaderDialect !== "false"),
  });
  const page = (options.ui || data.proofreaderUi || doc.documentElement.lang || "en").slice(0, 2);
  const say = WORDS[page] || WORDS.en;

  const el = (tag, name, text) => {
    const e = doc.createElement(tag);
    e.className = name;
    if (text !== undefined) e.textContent = text;
    if (tag === "button") e.type = "button";
    return e;
  };
  const root = el("div", "tp");
  root.dir = say.dir;
  root.lang = WORDS[page] ? page : "en";
  const bar = el("div", "tp-bar");
  const go = el("button", "tp-check", say.check);
  const all = el("button", "tp-all");
  all.hidden = true;
  const state = el("span", "tp-state");
  state.setAttribute("role", "status");
  const by = el("span", "tp-by", `${say.by} `);
  const link = el("a", "tp-link", "LanguageTool");
  link.href = "https://languagetool.org";
  link.target = "_blank";
  link.rel = "noopener";
  by.append(link);
  bar.append(go, all, state, by);
  const list = el("ul", "tp-list");
  list.hidden = true;
  root.append(bar, list);
  area.after(root);
  const marks = marksFor(area);

  let issues = [];
  let seen = area.value;
  let running = null;
  let mine = false;
  const ignored = new Set();
  const clear = (i) => (i.own || i.kind === "punctuation") && i.suggestions.length === 1;
  const word = (i) => area.value.slice(i.start, i.end);

  function write(value) {
    mine = true;
    const top = area.scrollTop;
    area.value = value;
    area.scrollTop = top;
    seen = value;
    area.dispatchEvent(new Event("input", {bubbles: true}));
    mine = false;
  }
  function fix(issue, value) {
    const next = correct(area.value, issues, issue, value);
    issues = next.issues;
    write(next.text);
    draw();
  }
  function item(issue) {
    const li = el("li", `tp-item tp-${issue.kind}`);
    const text = word(issue);
    const show = el("button", "tp-word", text.trim() || "␣");
    show.dir = "auto";
    show.title = say.select;
    show.addEventListener("click", () => {
      area.focus();
      area.setSelectionRange(issue.start, issue.end);
    });
    li.append(show, el("span", "tp-kind", say.kinds[issue.kind]));
    if (issue.message) {
      const why = el("span", "tp-why", issue.message);
      why.dir = "auto";
      li.append(why);
    }
    const fixes = el("span", "tp-fixes");
    for (const s of issue.suggestions) {
      const b = el("button", "tp-fix", s.trim() || "␣");
      b.dir = "auto";
      b.addEventListener("click", () => fix(issue, s));
      fixes.append(b);
    }
    const skip = el("button", "tp-skip", say.ignore);
    skip.addEventListener("click", () => {
      ignored.add(text);
      issues = issues.filter((i) => word(i) !== text);
      draw();
    });
    fixes.append(skip);
    li.append(fixes);
    return li;
  }
  function draw(message) {
    marks.draw(issues);
    list.replaceChildren(...issues.map(item));
    list.hidden = !issues.length;
    const sure = issues.filter(clear).length;
    all.hidden = sure < 2;
    all.textContent = say.fixAll.replace("{n}", sure);
    state.textContent = message ?? (issues.length ? say.some(issues.length) : say.none);
  }

  /** What is still true of the text as it stands now. */
  function keep(asked, found) {
    seen = area.value;
    return follow(asked, seen, found).filter((i) => !ignored.has(word(i)));
  }

  async function run() {
    running?.abort();
    if (!area.value.trim()) {
      issues = [];
      draw(say.empty);
      return [];
    }
    const mineNow = (running = new AbortController());
    root.classList.add("tp-busy");
    state.textContent = say.checking;
    const asked = area.value;
    try {
      const found = await check(asked, {...settings(), signal: mineNow.signal});
      issues = keep(asked, found.issues);
      draw();
      area.dispatchEvent(new CustomEvent("proofreader:done", {bubbles: true, detail: {language: found.language, issues}}));
    } catch (e) {
      if (e?.name === "AbortError") return issues;
      if (!(e instanceof ProofreaderError)) throw e;
      issues = keep(asked, e.issues);
      draw(say.errors[e.code]);
    } finally {
      if (running === mineNow) {
        running = null;
        root.classList.remove("tp-busy");
      }
    }
    return issues;
  }
  function typed() {
    if (mine) return;
    if (issues.length) {
      issues = follow(seen, area.value, issues);
      draw(issues.length ? undefined : "");
    }
    seen = area.value;
  }

  go.addEventListener("click", run);
  all.addEventListener("click", () => {
    let [text, rest] = [area.value, issues];
    for (;;) {
      const next = rest.find(clear);
      if (!next) break;
      ({text, issues: rest} = correct(text, rest, next, next.suggestions[0]));
    }
    issues = rest;
    write(text);
    draw();
  });
  area.addEventListener("input", typed);

  const handle = {
    check: run,
    destroy() {
      running?.abort();
      area.removeEventListener("input", typed);
      marks.remove();
      root.remove();
      attached.delete(area);
    },
  };
  attached.set(area, handle);
  return handle;
}

/** Every `<textarea data-proofreader>` of a page or a part of it. */
function attachAll(root = document) {
  return [...root.querySelectorAll("textarea[data-proofreader]")].map((area) => attach(area));
}

global.TextareaProofreader = {PUBLIC_SERVER, ProofreaderError, attach, attachAll, check, correct, follow, isDialect, local};
const ready = () => attachAll();
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready);
else ready();
}(window));
