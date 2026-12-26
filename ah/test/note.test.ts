import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { garble } from "../src/fix.ts";
import { repairName, repairNote, repairText } from "../src/note.ts";

const hello = "السلام عليكم ورحمة الله";
const symbols = garble(hello, "win1252");
const excel = garble(hello, "win1256");
const old = garble(hello, "win1252", "win1256");
const pdf = "ﻢﻜﺑ ﺎﺒﺣﺮﻣ";

describe("a note", () => {
  it("is repaired line by line, whatever happened to each line", () => {
    const note = `# ${symbols}\n\n- ${excel}\n- [x] ${old}\n> ${pdf}\n1. plain English\n`;
    const repair = repairNote(note);
    assert.equal(repair.text, `# ${hello}\n\n- ${hello}\n- [x] ${hello}\n> مرحبا بكم\n1. plain English\n`);
    assert.equal(repair.lines, 4);
    assert.deepEqual([...repair.causes].sort(), ["backwards", "symbols"]);
    assert.deepEqual(repair.sample, { before: `# ${symbols}`, after: `# ${hello}` });
  });
  it("keeps code, properties, links and addresses", () => {
    const note = `---\ntitle: ${symbols}\n---\n\`${symbols}\`\n\`\`\`\n${symbols}\n\`\`\`\n[[${symbols}]]\n`;
    assert.equal(repairNote(note).text, note);
    assert.equal(
      repairNote(`[${symbols}](https://example.com/%D9%85) and [[note|${symbols}]]`).text,
      `[${hello}](https://example.com/%D9%85) and [[note|${hello}]]`,
    );
  });
  it("repairs each cell of a table and keeps its bars", () => {
    assert.equal(repairNote(`| ${symbols} | 5 | ${pdf} |`).text, `| ${hello} | 5 | مرحبا بكم |`);
  });
  it("leaves good text alone", () => {
    for (const text of [
      hello,
      "« مرحبا » قال: 100 ٪",
      "Übergrößenträger, déjà vu, señor, İstanbul, Ωμέγα, Привет, 你好",
      "Ça va? À bientôt, là-bas",
      "&#1587; and \\u0633 and 50% off",
      "ﷺ",
      "",
    ]) {
      const repair = repairNote(text);
      assert.equal(repair.text, text);
      assert.equal(repair.lines, 0);
    }
  });
  it("counts what no tool can bring back", () => {
    assert.equal(repairNote("abc \uFFFD\uFFFD def \uFFFD").lost, 2);
  });
  it("is quick on a long note", () => {
    const start = Date.now();
    const repair = repairNote(`${symbols}\n${hello}\nplain line\n`.repeat(5000));
    assert.equal(repair.lines, 5000);
    assert.ok(Date.now() - start < 4000, `${Date.now() - start} ms`);
  });
});

describe("a pasted text", () => {
  it("is read as a whole", () => {
    assert.equal(repairText(`${symbols}\n${symbols}`).text, `${hello}\n${hello}`);
    assert.equal(repairText("&#1605;&#1585;&#1581;&#1576;&#1575;").text, "مرحبا");
    assert.equal(repairText(pdf).text, "مرحبا بكم");
  });
  it("keeps an address with an Arabic name in it", () => {
    const url = "https://ar.wikipedia.org/wiki/%D9%85%D8%B5%D8%B1";
    assert.equal(repairText(url).lines, 0);
    assert.equal(repairText(`see ${url}`).lines, 0);
  });
  it("is pasted as usual when nothing is wrong", () => {
    assert.equal(repairText(hello).lines, 0);
    assert.equal(repairText("npm install").lines, 0);
  });
});

describe("a file name", () => {
  it("is repaired when it is damaged", () => {
    assert.equal(repairName(symbols), hello);
    assert.equal(repairName("Meeting"), null);
    assert.equal(repairName(hello), null);
  });
});
