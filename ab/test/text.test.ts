import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { before, describe, it } from "node:test";
import { franco } from "../src/franco.js";
import { convertMarkdown, insideBlock, spellings, wordBefore } from "../src/text.ts";

const options = { keepCapitals: true };
const convert = (text: string) => convertMarkdown(text, options);

before(() => franco.load(readFileSync(new URL("../src/words.txt", import.meta.url), "utf8")));

describe("prose", () => {
  it("converts a sentence and its punctuation", () => {
    assert.equal(convert("ezayak ya sa7by? tamam, el7amdulellah."), "إزيك يا صاحبي؟ تمام، الحمد لله.");
  });
  it("reads a vowel written twice as a long one", () => {
    assert.equal(convert("el beit b3eed"), "البيت بعيد");
  });
  it("reads $ inside a word as a letter", () => {
    assert.equal(convert("3ala$an 5atrak"), "علشان خاطرك");
  });
  it("leaves Arabic, numbers and dates alone", () => {
    assert.equal(convert("اجتماع 2026-12-27 الساعة 5"), "اجتماع 2026-12-27 الساعة 5");
  });
  it("keeps words in capitals, or converts them when asked", () => {
    assert.equal(convert("ab3at el PDF bokra"), "ابعت ال PDF بكرة");
    assert.ok(!/[A-Z]/.test(convertMarkdown("ab3at el PDF bokra", { keepCapitals: false })));
  });
  it("converts a text that is all in capitals", () => {
    assert.equal(convert("EZAYAK YA SA7BY"), "إزيك يا صاحبي");
  });
});

describe("Markdown", () => {
  const same = (text: string) => assert.equal(convert(text), text);
  it("keeps code", () => {
    same("`npm install`");
    same("```js\nconst ana = 3;\n\nlet x = ana;\n```");
    same("```\nnot closed yet\nsecond line");
    assert.equal(convert("```\ncode\n```\nshokran"), "```\ncode\n```\nشكرًا");
  });
  it("keeps links and converts their text", () => {
    same("https://example.com/ana/mesh?q=3aref");
    same("[[Meeting notes]]");
    same("![[photo.png|300]]");
    same("someone@example.com");
    assert.equal(convert("[shokran](https://example.com/shokran)"), "[شكرًا](https://example.com/shokran)");
    assert.equal(convert("[[Meeting notes|shokran]]"), "[[Meeting notes|شكرًا]]");
  });
  it("keeps tags, properties, tasks, footnotes, callouts, fields and block ids", () => {
    same("#project/arabic #todo");
    same("---\ntitle: my note\ntags: [one]\n---\n");
    same("- [x] ");
    same("[^note]");
    same("> [!tip] ");
    same("status:: ");
    same("^block-id");
    assert.equal(convert("- [x] shokran #done"), "- [x] شكرًا #done");
    assert.equal(convert("---\ntitle: my note\n---\nshokran"), "---\ntitle: my note\n---\nشكرًا");
  });
  it("keeps math but not two words with a $ in them", () => {
    same("$a + b$ ");
    same("$$\nx = y\n$$");
    assert.ok(!/[a-z$]/.test(convert("3ala$an 3a$an")));
  });
  it("keeps HTML and entities", () => {
    same('<div class="note"></div>');
    same("&nbsp;");
  });
  it("keeps every character that is not prose in a long note", () => {
    const note = "# shokran\n\n| a7mad | [[x|y]] |\n| --- | --- |\n\n1. ezayak\n2. **tamam**\n";
    const marks = (text: string) => text.replace(/[A-Za-z0-9\u0600-\u06ff]+/g, "w");
    assert.equal(marks(convert(note)), marks(note));
  });
});

describe("while typing", () => {
  it("finds the word before the cursor", () => {
    assert.equal(wordBefore("ana mesh 3aref"), "3aref");
    assert.equal(wordBefore("(ezayak"), "ezayak");
  });
  it("takes the article with the word", () => {
    assert.equal(wordBefore("fe el makan"), "el makan");
    assert.equal(wordBefore("fe el"), null);
  });
  it("stays away from numbers, code, links, tags and addresses", () => {
    for (const line of ["2026", "`npm ins", "[[Meet", "[x](exam", "#pro", "https", "www", "https://exa", "<div", "me@exam", "/templ", "a"]) {
      assert.equal(wordBefore(line), null, line);
    }
  });
  it("offers spellings, best first, and the Latin word last", () => {
    const list = spellings("sa7by", 3);
    assert.equal(list[0]?.text, "صاحبي");
    assert.equal(list.length, 4);
    assert.deepEqual(list[3], { text: "sa7by", latin: true });
  });
  it("knows code blocks and properties", () => {
    const lines = ["---", "title: x", "---", "text", "```js", "let a", "```", "text", "> ~~~", "> quoted code"];
    const inside = lines.map((_, n) => insideBlock((i) => lines[i] ?? "", n));
    assert.deepEqual(inside, [false, true, true, false, false, true, true, false, false, true]);
  });
});
