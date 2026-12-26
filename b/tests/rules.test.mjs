import test from "node:test";
import assert from "node:assert/strict";
import { addresses, domains, inspect, inspectLink, letters, lookalikes, near, registrable } from "../public/rules.js";

const NOW = 2027;
const rules = (chars, more = {}) => inspect({ chars, direction: "ltr", ...more }, NOW).map((f) => f.rule);
const one = (chars, more = {}) => inspect({ chars, direction: "ltr", ...more }, NOW)[0];

test("ordinary copy says nothing", () => {
  for (const s of [
    "Fresh bread, every morning.", "Open daily from 8:00 to 22:00", "Call us on 0100 234 5678", "+20 2 2736 4412", "EGP 1,250.00", "© 2027 Nile Bakery. All rights reserved.", "© 2019 to 2027 Nile Bakery",
    "nilebakery.com", "www.nilebakery.com.eg/menu", "https://shop.nilebakery.com/cakes?size=8", "hello@nilebakery.com", "Your name", "Type your message", "Email address", "Order now", "Node.js and Vue.js developers", "See README.md",
    "Version 2.4.1", "e.g. a cake, i.e. dessert", "Dr. Hana", "Size XXL, XL and L", "We bake. You eat.", "Is it ready? Yes, it is.", "Title deeds are kept here at the office", "The bread is baked here", "Add to cart", "Add photo", "Insert image", "Read the full description here", "تجد العنوان هنا", "abc.net", "beta.nilebakery.com", "St. John the Baptist",
    "مخبز النيل، خبز طازج كل صباح.", "هل تريد التوصيل؟ نعم", "© ٢٠٢٧ مخبز النيل", "اتصل بنا على 01002345678", "السعر 1,250 جنيه", "اكتب رسالتك",
    "Today.In the shop", "10.5 km", "3.14", "Mr.Omar", "@nilebakery", "a@b", "9:30am-5pm", "in.a", "A+", "yes/no", "TikTok",
  ]) assert.deepEqual(rules(s, { direction: "rtl" }), [], s);
});

test("placeholder text", () => {
  assert.deepEqual(rules("Lorem ipsum dolor sit amet, consectetur adipiscing elit."), ["lorem"]);
  assert.deepEqual(rules("Sed ut quis nostrud exercitation ullamco laboris nisi"), ["lorem"]);
  assert.deepEqual(rules("هذا النص هو مثال لنص يمكن أن يستبدل في نفس المساحة", { direction: "rtl" }), ["lorem"]);
  assert.deepEqual(rules("لوريم إيبسوم", { direction: "rtl" }), ["lorem"]);
  for (const s of ["Your text here", "Title goes here", "Insert description here", "Click to edit", "ضع النص هنا", "نص تجريبي", "أدخل العنوان هنا", "Replace this text"]) assert.deepEqual(rules(s, { direction: "rtl" }), ["here"], s);
  for (const s of ["Price TBD", "TODO: ask the client", "XXX"]) assert.equal(one(s).rule, "todo", s);
  for (const s of ["John Doe", "Jane Smith, designer", "Acme Inc.", "فلان الفلاني"]) assert.deepEqual(rules(s), ["person"], s);
  for (const s of ["123 Main Street, Cairo", "Anytown", "45 Street Name"]) assert.deepEqual(rules(s), ["street"], s);
  for (const s of ["Hello {{name}}", "Dear {first_name},", "Hi [First Name]", "Hi %NAME%", "Order ${id}", "مرحبًا [اسم العميل]"]) assert.deepEqual(rules(s, { direction: "rtl" }), ["tag"], s);
  for (const s of ["$XX.XX", "xx/xx/xxxx", "XX"]) assert.deepEqual(rules(s), ["xx"], s);
  for (const s of ["Heading", "Button", "Card title", "Menu item 3", "عنوان فرعي", "  Label "]) assert.deepEqual(rules(s), ["generic"], s);
  for (const s of ["(555) 555-0123", "123-456-7890", "+1 234 567 8900", "0000 000 0000", "01234567890", "1234 5678 9012 3456", "٠١٢٣٤٥٦٧٨٩"]) assert.deepEqual(rules(s), ["number"], s);
});

test("a sentence that may be a field's own hint is only worth a look", () => {
  assert.equal(one("Your text here").level, "fix");
  assert.equal(one("Enter your name here").level, "look");
  assert.equal(one("اكتب النص هنا", { direction: "rtl" }).level, "look");
});

test("links and emails", () => {
  const fix = (s) => { const f = one(s); return [f?.rule, f?.text]; };
  assert.deepEqual(fix("Visit htp://nilebakery.com/menu now"), ["linkTypo", "Visit http://nilebakery.com/menu now"]);
  assert.deepEqual(fix("https:/nilebakery.com"), ["linkTypo", "https://nilebakery.com"]);
  assert.deepEqual(fix("https//nilebakery.com"), ["linkTypo", "https://nilebakery.com"]);
  assert.deepEqual(fix("www,nilebakery.com"), ["linkTypo", "www.nilebakery.com"]);
  assert.deepEqual(fix("wwww.nilebakery.com"), ["linkTypo", "www.nilebakery.com"]);
  assert.deepEqual(fix("ww.nilebakery.com"), ["linkTypo", "www.nilebakery.com"]);
  assert.deepEqual(fix("nilebakery.con"), ["linkTypo", "nilebakery.com"]);
  assert.deepEqual(fix("nilebakery,com"), ["linkTypo", "nilebakery.com"]);
  assert.deepEqual(fix("nilebakery..com"), ["linkTypo", "nilebakery.com"]);
  assert.deepEqual(fix("Find us at nilebakery .com today"), ["linkTypo", "Find us at nilebakery.com today"]);
  assert.deepEqual(fix("omar@gmial.com"), ["emailTypo", "omar@gmail.com"]);
  assert.deepEqual(fix("omar@gmail.con"), ["emailTypo", "omar@gmail.com"]);
  assert.deepEqual(fix("http://nilebakery.com"), ["linkHttp", "https://nilebakery.com"]);
  for (const s of ["www.example.com", "yourdomain.com", "https://www.your-site.com/about", "acme.com", "companyname.com"]) assert.deepEqual(rules(s), ["linkExample"], s);
  for (const s of ["name@example.com", "info@yourcompany.com", "you@email.com"]) assert.deepEqual(rules(s), ["emailExample"], s);
  for (const s of ["https://nile-bakery.vercel.app", "staging.nilebakery.com", "nile.myshopify.com"]) assert.deepEqual(rules(s), ["linkPreview"], s);
  for (const s of ["http://localhost:3000/menu", "http://192.168.1.20/", "http://nile.local"]) assert.deepEqual(rules(s), ["linkPrivate"], s);
  assert.deepEqual(rules("www.nilebakery"), ["linkShort"]);
  assert.deepEqual(addresses("Write to (omar@nilebakery.com), or see nilebakery.com/menu.").map((a) => a.raw), ["omar@nilebakery.com", "nilebakery.com/menu"]);
  assert.equal(addresses("زوروا موقعنا nilebakery.com، أو اتصلوا بنا")[0].host, "nilebakery.com");
  assert.equal(addresses("www.مخبز-النيل.com")[0].host, "www.مخبز-النيل.com");
});

test("a comma for a dot, with and without www", () => {
  for (const [bad, good] of [["www.site,com", "www.site.com"], ["Order at mybakery,com today", "Order at mybakery.com today"]]) {
    const [f] = inspect({ chars: bad, direction: "ltr" }, 2026);
    assert.equal(f?.rule, "linkTypo", bad); assert.equal(f.text, good);
  }
  assert.deepEqual(inspect({ chars: "Bread, cakes, commerce and networks", direction: "ltr" }, 2026), []);
});

test("prototype links", () => {
  for (const u of ["", "http://", "https://", "#", "https://#"]) assert.equal(inspectLink(u)[0].rule, "linkEmpty", u);
  assert.equal(inspectLink("https://example.com/")[0].rule, "linkExample");
  assert.deepEqual(inspectLink("https://nilebakery.com/menu"), []);
  assert.deepEqual(inspectLink("tel:+20227364412"), []);
});

test("years and spaces", () => {
  assert.equal(one("© 2024 Nile Bakery").text, "© 2027 Nile Bakery");
  assert.equal(one("Copyright 2019-2024 Nile Bakery").text, "Copyright 2019-2027 Nile Bakery");
  assert.equal(one("جميع الحقوق محفوظة ٢٠٢٤", { direction: "rtl" }).text, "جميع الحقوق محفوظة ٢٠٢٧");
  assert.deepEqual(rules("Baking since 1984"), []);
  assert.equal(one("Fresh  bread   daily").text, "Fresh bread daily");
  assert.deepEqual(rules("one\n\n  two"), []);
});

test("Arabic copied with broken letters", () => {
  const good = "المكتبة العامة";
  // The same words as a PDF hands them over: finished shapes, then also from left to right
  const shaped = "\uFE8D\uFEDF\uFEE4\uFEDC\uFE98\uFE92\uFE94 \uFE8D\uFEDF\uFECC\uFE8E\uFEE3\uFE94";
  const stored = [...shaped].reverse().join("");
  assert.equal(letters(shaped), good);
  assert.equal(letters(stored), good);
  assert.deepEqual([one(shaped, { direction: "rtl" }).rule, one(shaped, { direction: "rtl" }).text], ["shapes", good]);
  assert.equal(one(stored).text, good);
  assert.equal(one("Ø§Ù„Ø³Ù„Ø§Ù…").rule, "garbled");
  assert.equal(one("CafÃ© au lait").rule, "garbled");
  assert.deepEqual(rules("صلى الله عليه وسلم ﷺ", { direction: "rtl" }), [], "a phrase sign is typed on purpose");
});

test("Arabic marks and direction", () => {
  const f = one("أهلًا بك, هل تريد التوصيل?", { direction: "rtl" });
  assert.deepEqual([f.rule, f.text], ["marks", "أهلًا بك، هل تريد التوصيل؟"]);
  assert.deepEqual(rules("السعر 1,250 جنيه", { direction: "rtl" }), []);
  assert.deepEqual(rules("خبز طازج كل صباح.", { direction: "ltr" }), ["direction"]);
  assert.deepEqual(rules("الرئيسية", { direction: "ltr" }), [], "one word looks the same either way");
  assert.deepEqual(rules("Menu القائمة", { direction: "ltr" }), []);
  const link = one("اكتب إلينا, hello@nilebakery.com?subject=خبز, شكرا", { direction: "rtl" });
  assert.equal(link.text.includes("?subject"), true, "marks inside an address stay");
});

test("domains of the whole design", () => {
  assert.equal(registrable("shop.nile.com.eg"), "nile.com.eg");
  assert.equal(registrable("www.nile.com"), "nile.com");
  const list = domains([
    { chars: "nilebakery.com" }, { chars: "hello@nilebakery.com" }, { chars: "www.nilebakrey.com", links: ["https://shop.nilebakery.com/x"] }, { chars: "nilebakery.net" }, { chars: "omar@gmail.com and omar@ymail.com" }, { chars: "example.com http://localhost" },
  ]);
  assert.deepEqual(list.map((d) => [d.domain, d.places.length]), [["nilebakery.com", 3], ["example.com", 1], ["gmail.com", 1], ["nilebakery.net", 1], ["nilebakrey.com", 1], ["ymail.com", 1]]);
  assert.deepEqual(list[0].hosts, ["nilebakery.com", "shop.nilebakery.com"]);
  assert.deepEqual([list[0].mail, list[0].web, list[1].example], [true, true, true]);
  assert.deepEqual(lookalikes(list).map((l) => [l.domain, l.usual]), [["nilebakery.net", "nilebakery.com"], ["nilebakrey.com", "nilebakery.com"]]);
  assert.equal(near("bakery", "bakrey"), true);
  assert.equal(near("bakery", "bakeries"), false);
});

test("the two languages have the same words, and a sentence and a group for every rule", async () => {
  const { WORDS, GROUP } = await import("../public/words.js");
  const { readFileSync } = await import("node:fs");
  const keys = (o, at = "") => Object.entries(o).flatMap(([k, v]) => (typeof v === "string" ? [at + k] : keys(v, `${at}${k}.`))).sort();
  assert.deepEqual(keys(WORDS.ar), keys(WORDS.en));
  assert.deepEqual(Object.keys(GROUP).sort(), Object.keys(WORDS.en.r).sort());
  for (const k of keys(WORDS.en)) {
    const at = (w) => k.split(".").reduce((o, x) => o[x], w).match(/\{\w+\}/g)?.sort() ?? [];
    assert.deepEqual(at(WORDS.ar), at(WORDS.en), k);
  }
  const code = readFileSync(new URL("../public/rules.js", import.meta.url), "utf8");
  for (const r of Object.keys(GROUP)) assert.ok(r === "lookalike" || code.includes(`"${r}"`) || code.includes(`${r}:`), r);
});
