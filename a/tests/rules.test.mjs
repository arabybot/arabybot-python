import test from "node:test";
import assert from "node:assert/strict";
import { check, direction, fill, nextVariable, styled, variables } from "../public/rules.js";
import { STARTS, WORDS } from "../public/words.js";

const base = { headerKind: "none", header: "", body: "Hello {{1}}, your order {{2}} is ready to collect today.", footer: "", buttons: [], samples: { h: {}, b: { 1: "Salma", 2: "10482" } } };
const rules = (over, level) => check({ ...base, ...over }).filter((f) => !level || f.level === level).map((f) => f.rule);
const b = (...list) => list.map(([type, label]) => ({ type, label }));

test("every starting text passes, in both languages, and speaks its own language", () => {
  for (const lang of ["en", "ar"]) for (const [name, t] of Object.entries(STARTS[lang])) {
    if (name === "blank") continue;
    assert.deepEqual(check(t), [], `${lang} ${name}`);
    assert.equal(direction(t.body), lang === "ar" ? "rtl" : "ltr", `${lang} ${name}`);
  }
});

test("the two languages have the same words, and a sentence for every rule", () => {
  const keys = (o, at = "") => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${at}${k}.`) : [at + k])).sort();
  assert.deepEqual(keys(WORDS.en), keys(WORDS.ar));
  for (const [k, v] of Object.entries(WORDS.en.r)) assert.deepEqual([...v.matchAll(/\{(\w+)\}(?!\})/g)].map((m) => m[1]).filter((x) => !/^\d|first_name/.test(x)).sort(), [...WORDS.ar.r[k].matchAll(/\{(\w+)\}(?!\})/g)].map((m) => m[1]).filter((x) => !/^\d|first_name/.test(x)).sort(), k);
});

test("lengths are counted the way they are typed, variables included", () => {
  assert.deepEqual(rules({ body: "a".repeat(1024) }), []);
  assert.deepEqual(rules({ body: "a".repeat(1025) }), ["bodyLong"]);
  assert.deepEqual(rules({ headerKind: "text", header: "h".repeat(60) }), []);
  assert.deepEqual(rules({ headerKind: "text", header: "h".repeat(61) }), ["headerLong"]);
  assert.deepEqual(rules({ footer: "f".repeat(61) }), ["footerLong"]);
  assert.deepEqual(rules({ headerKind: "image", header: "h".repeat(99) }), [], "a header that is not shown is not checked");
});

test("variables: edges, neighbours, order, names, braces, samples", () => {
  const s = { h: {}, b: { 1: "x", 2: "y", 3: "z", first_name: "n" } };
  assert.deepEqual(rules({ samples: s, body: "{{1}} your order is ready to collect" }), ["edgeStart"]);
  assert.deepEqual(rules({ samples: s, body: "Your order is ready, {{1}}." }), ["edgeEnd"]);
  assert.deepEqual(rules({ samples: s, body: "Hello {{1}} - {{2}} your order is ready now" }), ["adjacent"]);
  assert.deepEqual(rules({ samples: s, body: "Hello {{1}}, order {{3}} is ready to collect" }), ["order"]);
  assert.deepEqual(rules({ samples: s, body: "Hello {{1}}, order {{1}} is ready to collect" }), ["order"]);
  assert.deepEqual(rules({ samples: s, body: "Hello {{first_name}}, your order is ready" }), []);
  assert.deepEqual(rules({ samples: s, body: "Hello {{first_name}}, order {{1}} is ready to collect" }), ["mixedNames"]);
  assert.deepEqual(rules({ samples: s, body: "Hello {{First Name}}, your order is ready" }), ["varName"]);
  assert.deepEqual(rules({ samples: s, body: "Hello {1}, your order is ready" }), ["braces"]);
  assert.deepEqual(rules({ samples: s, body: "Hello {{1}, your order is ready" }), ["braces"]);
  assert.deepEqual(rules({ samples: s, body: "Dear {{1}} order {{2}} ready" }), ["fewWords"]);
  assert.deepEqual(rules({ samples: { h: {}, b: { 1: "x", 2: " " } } }), ["sample"]);
});

test("header: one variable, no marks, its own sample", () => {
  const h = (header, samples = { h: { 1: "7" }, b: base.samples.b }) => rules({ headerKind: "text", header, samples });
  assert.deepEqual(h("Order {{1}}"), []);
  assert.deepEqual(h("Order {{1}}", base.samples), ["sample"]);
  assert.deepEqual(h("Order {{1}} of {{2}}", { h: { 1: "7", 2: "8" }, b: base.samples.b }), ["headerVars"]);
  assert.deepEqual(h("*Order* ready"), ["headerMarks"]);
  assert.deepEqual(h("your_order"), [], "an underscore inside a word is not a mark");
  assert.deepEqual(h(" "), ["headerEmpty"]);
});

test("buttons: labels, counts and the order Meta accepts", () => {
  assert.deepEqual(rules({ buttons: b(["url", "a".repeat(25)]) }), []);
  assert.deepEqual(rules({ buttons: b(["url", "a".repeat(26)]) }), ["buttonWide"]);
  assert.deepEqual(rules({ buttons: b(["url", "a".repeat(41)]) }), ["buttonLong"]);
  assert.deepEqual(rules({ buttons: b(["url", ""]) }), ["buttonEmpty"]);
  assert.deepEqual(rules({ buttons: b(["reply", "Yes"], ["reply", "yes"]) }), ["buttonTwice"]);
  assert.deepEqual(rules({ buttons: b(["url", "A"], ["url", "B"], ["url", "C"]) }), ["urlCount"]);
  assert.deepEqual(rules({ buttons: b(["phone", "A"], ["phone", "B"]) }), ["phoneCount"]);
  assert.deepEqual(rules({ buttons: b(["reply", "A"], ["url", "B"], ["reply", "C"]) }), ["grouping"]);
  assert.deepEqual(rules({ buttons: b(["url", "A"], ["reply", "B"], ["url", "C"]) }), ["grouping"]);
  assert.deepEqual(rules({ buttons: b(["reply", "A"], ["reply", "B"], ["url", "C"]) }), ["desktop"]);
});

test("other things worth a look", () => {
  assert.deepEqual(rules({ body: "Hello {{1}}, open bit.ly/abc for order {{2}} please" }), ["shortLink"]);
  assert.deepEqual(rules({ body: "Hello {{1}}, order {{2}} is READYTOCOLLECT now please" }), ["capitals"]);
  assert.deepEqual(rules({ body: "" }), ["bodyEmpty"]);
  assert.deepEqual(rules({ footer: "Order {{1}}" }), ["footerVars"]);
});

test("marks become styles, and their places are counted in the finished text", () => {
  const s = styled("Hello {{1}}, *20% off* until _{{2}}_ and ~gone~.\n* not one *", { 1: "Nour", 2: "Sunday" }, true);
  assert.equal(s.text, "Hello Nour, 20% off until Sunday and gone.\n* not one *");
  const said = s.marks.map((m) => [m.style, s.text.slice(m.from, m.to)]);
  assert.deepEqual(said, [["bold", "20% off"], ["italic", "Sunday"], ["strike", "gone"]]);
  assert.deepEqual(s.vars.map(([a, z]) => s.text.slice(a, z)), ["Nour", "Sunday"]);
});

test("marks inside words, inside samples and across lines stay as they are", () => {
  assert.equal(styled("2*3*4 and a_b_c", {}, true).text, "2*3*4 and a_b_c");
  assert.equal(styled("Code {{1}} here", { 1: "*A*" }, true).text, "Code *A* here");
  assert.equal(styled("*one\ntwo*", {}, true).text, "*one\ntwo*");
  const emoji = styled("😀 *تم* الطلب", {}, true);
  assert.equal(emoji.text.slice(emoji.marks[0].from, emoji.marks[0].to), "تم");
});

test("small helpers", () => {
  assert.equal(nextVariable("a {{1}} b {{3}}"), "{{2}}");
  assert.equal(nextVariable(""), "{{1}}");
  assert.deepEqual(variables("a {{ 1 }} b").map((v) => v.name), ["1"]);
  assert.equal(fill("a {{1}} b", { 1: "x" }, false).text, "a {{1}} b");
  assert.equal(fill("a {{1}} b", {}, true).text, "a {{1}} b", "a variable without a sample stays visible");
});
