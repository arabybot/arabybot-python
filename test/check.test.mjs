import assert from "node:assert/strict";
import test from "node:test";
import {ProofreaderError, check, correct, follow, local, isDialect} from "../src/index.js";
import {pieces, read} from "../src/check.js";

const json = (matches, code = "ar") => async () => new Response(JSON.stringify({language: {code, detectedLanguage: {code}}, matches}), {headers: {"content-type": "application/json"}});
const match = (offset, length, values, category = "TYPOS") => ({offset, length, message: "m", replacements: values.map((value) => ({value})), rule: {category: {id: category}}});
const words = (text, issues) => issues.map((i) => [text.slice(i.start, i.end), ...i.suggestions]);

test("everyday Arabic mistakes are found without a server", () => {
  const text = "انشاء الله نرسل الفاتورة, لاكن وانا اسف?";
  assert.deepEqual(words(text, local(text)), [["انشاء", "إن شاء"], [",", "،"], ["لاكن", "لكن"], ["وانا", "وأنا"], ["اسف", "آسف"], ["?", "؟"]]);
});

test("Latin punctuation stays after Latin words and numbers", () => {
  assert.deepEqual(local("الموديل iPhone, والمقاس 42, والسعر 1,250"), []);
});

test("إن opens a sentence and stands before شاء; أن follows a verb", () => {
  const text = "ان شاء الله يجب ان تختار";
  assert.deepEqual(words(text, local(text)), [["ان", "إن", "أن"], ["ان", "أن", "إن"]]);
});

test("words of a dialect are no mistake when the writer says so", () => {
  for (const w of ["عايز", "دلوقتي", "أبغى", "وش", "بدي", "هيوصلك", "وبيوصل", "مينفعش", "بزاف"]) assert.ok(isDialect(w), w);
  for (const w of ["المتجر", "الطلب", "مقاس", "هذة"]) assert.ok(!isDialect(w), w);
  const text = "عايز المقاص";
  assert.deepEqual(words(text, read({matches: [match(0, 4, ["عاز"]), match(5, 6, ["المقاس"])]}, text, 0, {dialect: true})), [["المقاص", "المقاس"]]);
  assert.equal(read({matches: [match(0, 4, ["عاز"])]}, text).length, 1);
});

test("of two words marked together the wrong one is kept, and a moved space is no suggestion", async () => {
  const text = "يجب ان تختار";
  const {issues} = await check(text, {language: "ar", fetch: json([match(0, 6, ["يجبا ن"])])});
  assert.deepEqual(words(text, issues), [["ان", "أن", "إن"]]);
  assert.equal(issues[0].message, "m");
});

test("the spelling nearest to the writer's comes first", () => {
  const text = "المدرسه";
  assert.deepEqual(words(text, read({matches: [match(0, 7, ["المدرس", "المدرسة"])]}, text)), [["المدرسه", "المدرسة", "المدرس"]]);
});

test("a space before a comma has a correction", () => {
  const text = "الآن ، وغدًا";
  assert.deepEqual(words(text, read({matches: [match(4, 2, ["،"], "TYPOGRAPHY")]}, text)), [[" ،", "،"]]);
});

test("other languages get LanguageTool's answer only", async () => {
  const text = "This is an test, ok?";
  const {language, issues} = await check(text, {fetch: json([match(8, 2, ["a"], "GRAMMAR")], "en-US")});
  assert.equal(language, "en-US");
  assert.deepEqual(issues.map((i) => i.kind), ["grammar"]);
});

test("a long text goes in pieces that end between words", () => {
  const text = "كلمة طويلة. ".repeat(2000);
  const parts = pieces(text);
  assert.equal(parts.map((p) => p.text).join(""), text);
  for (const p of parts) assert.ok(new TextEncoder().encode(p.text).length <= 18_000 && (p.at === 0 || text[p.at - 1] === " "));
  const emoji = pieces("😀".repeat(20_000));
  assert.equal(emoji.map((p) => p.text).join("").length, 40_000);
  for (const p of emoji) assert.ok(p.text.isWellFormed());
});

test("faults of the service have a name", async () => {
  const code = async (options, text = "نص") => check(text, options).then(() => "", (e) => (assert.ok(e instanceof ProofreaderError), e.code));
  assert.equal(await code({fetch: async () => new Response("", {status: 429})}), "busy");
  assert.equal(await code({fetch: async () => new Response("", {status: 500})}), "refused");
  assert.equal(await code({fetch: async () => { throw new TypeError("no network"); }}), "offline");
  assert.equal(await code({fetch: json([])}, "كلمة ".repeat(20_000)), "long");
  assert.equal(await code({server: "https://lt.example/v2/", fetch: json([])}, "كلمة ".repeat(20_000)), "");
});

test("the request holds the text and the language and nothing else", async () => {
  let sent;
  await check("نص قصير", {language: "ar", server: "https://lt.example/v2/", fetch: async (url, o) => { sent = [url, [...o.body]]; return json([])(); }});
  assert.deepEqual(sent, ["https://lt.example/v2/check", [["language", "ar"], ["text", "نص قصير"]]]);
});

test("a correction moves what comes after it", () => {
  const text = "انا هنا الى الغد";
  const all = local(text);
  const next = correct(text, all, all[1], "إلى آخر");
  assert.equal(next.text, "انا هنا إلى آخر الغد");
  const last = correct(next.text, next.issues, next.issues[0], "أنا");
  assert.deepEqual([last.text, last.issues], ["أنا هنا إلى آخر الغد", []]);
});

test("the list follows the writer", () => {
  const text = "هذا انا هنا";
  const all = local(text);
  const at = (after) => words(after, follow(text, after, all)).map((w) => w[0]);
  assert.deepEqual(at("و هذا انا هنا"), ["انا"]);
  assert.deepEqual(at("هذا انا هنا اليوم"), ["انا"]);
  assert.deepEqual(at("هذا انا، هنا"), ["انا"]);
  assert.deepEqual(at("هذا اناس هنا"), []);
  assert.deepEqual(at("هذا وانا هنا"), []);
  assert.deepEqual(at("هذا ا هنا"), []);
  assert.deepEqual(at(""), []);
});
