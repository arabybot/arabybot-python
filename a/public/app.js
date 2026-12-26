// The panel: reads the form, checks it with rules.js and hands plugin.js a finished drawing order.
import { LIMIT, check, direction, nextVariable, styled, fill, variables } from "./rules.js";
import { SENDER, STARTS, WORDS } from "./words.js";

const $ = (id) => document.getElementById(id);
const form = $("form");
const params = new URLSearchParams(location.hash.replace(/^#\/?\??/, "") || location.search);
const kept = (k) => { try { return localStorage.getItem(`chat-templates-${k}`); } catch { return null; } };
const keep = (k, v) => { try { localStorage.setItem(`chat-templates-${k}`, v); } catch { /* the browser keeps nothing for us */ } };

let lang = kept("lang") ?? (/^ar\b/i.test(navigator.language) ? "ar" : "en");
let buttons = [];
let samples = { h: {}, b: {} };
let editing = null; // the message on the canvas that this form came from
let selected = null; // the message that is selected on the canvas now
let senderTouched = false;

const say = (key, data = {}) => (key.split(".").reduce((o, k) => o[k], WORDS[lang]) ?? key).replace(/\{(\w+)\}(?!\})/g, (all, k) => (k in data ? data[k] : all));
const send = (type, data = {}) => parent.postMessage({ type, ...data }, "*");
const radio = (name) => form.elements[name].value;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

function draft() {
  return {
    headerKind: radio("headerKind"), header: $("header").value, body: $("body").value, footer: $("footer").value,
    buttons: buttons.map((b) => ({ ...b })), samples: structuredClone(samples),
    as: radio("as"), look: radio("look"), show: radio("show"), dir: $("dir").value, font: $("font").value, sender: $("sender").value, start: $("start").value,
  };
}

function put(d) {
  for (const k of ["headerKind", "as", "look", "show"]) if (d[k]) form.elements[k].value = d[k];
  for (const k of ["header", "body", "footer", "dir", "font", "sender", "start"]) if (d[k] !== undefined) $(k).value = d[k];
  buttons = d.buttons.map((b) => ({ ...b }));
  samples = structuredClone(d.samples);
  drawButtons();
  refresh();
}

function count(id, max) {
  const n = $(id).value.length;
  const out = $(`${id}-count`);
  out.textContent = say("count", { n, max: max.toLocaleString("en") });
  out.classList.toggle("over", n > max);
}

function drawButtons() {
  $("buttons").replaceChildren(...buttons.map((b, i) => {
    const kind = el("select", { ariaLabel: say("kind", { i: i + 1 }) }, ...["reply", "url", "phone"].map((k) => el("option", { value: k, textContent: say(`b_${k}`), selected: k === b.type })));
    const label = el("input", { id: `button-${i}`, value: b.label, dir: "auto", ariaLabel: say("label", { i: i + 1 }) });
    const n = el("output", { className: "count" });
    const mark = () => { n.textContent = say("count", { n: label.value.length, max: LIMIT.button }); n.classList.toggle("over", label.value.length > LIMIT.button); };
    kind.onchange = () => { b.type = kind.value; refresh(); };
    label.oninput = () => { b.label = label.value; mark(); refresh(); };
    const drop = el("button", { type: "button", textContent: "×", ariaLabel: say("removeButton", { i: i + 1 }), title: say("removeButton", { i: i + 1 }) });
    drop.onclick = () => { buttons.splice(i, 1); drawButtons(); refresh(); (buttons.length ? $(`button-${Math.min(i, buttons.length - 1)}`) : $("addButton")).focus(); };
    mark();
    return el("div", { className: "button" }, kind, label, drop, n);
  }));
  $("addButton").hidden = buttons.length >= LIMIT.drawn;
}

/** One field per variable. Kept as they are while the same variables stand, so the cursor never jumps. */
function drawSamples() {
  const want = [...(radio("headerKind") === "text" ? variables($("header").value).map((v) => ["h", v.name]) : []), ...variables($("body").value).map((v) => ["b", v.name])]
    .filter(([p, n], i, all) => all.findIndex(([q, m]) => p === q && m === n) === i);
  const key = JSON.stringify([lang, want]);
  $("sampleBox").hidden = !want.length;
  if ($("samples").dataset.key === key) { for (const [p, n] of want) { const f = $(`sample-${p}-${n}`); if (f !== document.activeElement) f.value = samples[p][n] ?? ""; } return; }
  $("samples").dataset.key = key;
  $("samples").replaceChildren(...want.map(([p, n]) => {
    const input = el("input", { id: `sample-${p}-${n}`, value: samples[p][n] ?? "", dir: "auto" });
    input.oninput = () => { samples[p][n] = input.value; refresh(); };
    const label = el("label", { htmlFor: input.id }, el("bdi", { textContent: `{{${n}}}` }), p === "h" ? ` ${say("inHeader")}` : "");
    return el("div", { className: "sample" }, label, input);
  }));
}

const FIELD = { buttons: "buttonsTitle" };
function drawChecks() {
  const list = check(draft());
  const isolate = (d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof v === "string" ? `\u2068${v}\u2069` : v]));
  const order = [...list.filter((f) => f.level === "fix"), ...list.filter((f) => f.level === "look")];
  $("checks").replaceChildren(...(order.length ? order.map((f) => {
    const b = el("button", { type: "button" }, el("span", { className: `tag ${f.level}`, textContent: say(`l_${f.level}`) }), el("span", { textContent: say(`r.${f.rule}`, isolate(f.data)) }));
    b.onclick = () => ($(FIELD[f.field] ?? f.field) ?? $("body")).focus();
    return el("li", {}, b);
  }) : [el("li", {}, el("p", { textContent: say("allGood") }))]));
  for (const id of ["header", "body", "footer", ...buttons.map((_, i) => `button-${i}`)]) $(id)?.setAttribute("aria-invalid", String(list.some((f) => f.field === id && f.level === "fix")));
  const fix = list.filter((f) => f.level === "fix").length;
  const look = list.length - fix;
  status([fix && say("nFix", { n: fix }), look && say("nLook", { n: look })].filter(Boolean).join(lang === "ar" ? "، " : ", ") || say("good"), fix ? "fix" : look ? "look" : "good");
}

function status(text, kind = "") { if ($("status").textContent !== text) $("status").textContent = text; $("status").className = kind; }

/** The strip that offers to edit a message that is selected on the canvas */
function drawFound() { $("found").hidden = !selected || selected.id === editing; }

function refresh() {
  $("headerField").hidden = radio("headerKind") !== "text";
  $("senderPair").hidden = radio("as") !== "screen";
  count("header", LIMIT.header); count("body", LIMIT.body); count("footer", LIMIT.footer);
  drawSamples();
  drawChecks();
  $("place").textContent = say(editing ? "update" : "insert");
  $("another").hidden = !editing;
  drawFound();
  $("place").disabled = $("another").disabled = !$("body").value.trim();
}

function speak() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  for (const e of document.querySelectorAll("[data-t]")) e.textContent = say(e.dataset.t);
  for (const e of document.querySelectorAll("[data-aria]")) e.ariaLabel = e.title = say(e.dataset.aria);
  $("header").ariaLabel = say("header");
  $("addVar").title = say("addVarTitle");
  $("lang").textContent = say("other");
  $("lang").lang = lang === "ar" ? "en" : "ar";
  $("made").href = lang === "ar" ? "https://arabybot.com/" : "https://arabybot.com/?lang=en";
  const at = $("start").value;
  $("start").replaceChildren(...Object.keys(STARTS[lang]).map((k) => el("option", { value: k, textContent: say(`s_${k}`) })));
  $("start").value = at || "order";
  if (!senderTouched) $("sender").value = sender();
  drawButtons();
  refresh();
}

/** Who writes, when nobody has typed a name: it fits the text that was started from. */
function sender() { return SENDER[lang][$("start").value] ?? say("senderDefault"); }

/** The drawing order: finished texts with the places of their styles. plugin.js only draws. */
function order(d) {
  const real = d.show === "samples";
  const dir = d.dir === "auto" ? direction([d.header, d.body, d.footer, ...d.buttons.map((b) => b.label)].join(" ")) : d.dir;
  const title = d.headerKind === "text" && d.header.trim() ? fill(d.header.trim(), d.samples.h, real) : null;
  const body = styled(d.body.replace(/\r/g, "").trim(), d.samples.b, real);
  return {
    dir, look: d.look, as: d.as, font: d.font, sender: d.sender.trim() || sender(),
    name: (title?.text || body.text.split("\n")[0]).slice(0, 40),
    picture: d.headerKind === "image", header: title, body, footer: d.footer.trim(),
    buttons: d.buttons.map((b) => ({ type: b.type, label: b.label.trim() || "…" })),
    words: dir === "rtl" ? { today: "اليوم", write: "اكتب رسالة", picture: "صورة", time: "10:24" } : { today: "Today", write: "Message", picture: "Picture", time: "10:24" },
    draft: JSON.stringify(d),
  };
}

function wrap(mark) {
  const t = $("body");
  const { selectionStart: a, selectionEnd: b, value } = t;
  t.setRangeText(mark + value.slice(a, b) + mark, a, b, "end");
  if (a === b) t.selectionStart = t.selectionEnd = a + 1;
  t.focus(); refresh();
}

form.addEventListener("input", (e) => { if (e.target === $("sender")) senderTouched = true; if (e.target !== $("start")) refresh(); });
form.addEventListener("submit", (e) => { e.preventDefault(); if (!$("place").disabled) send(editing ? "update" : "insert", { id: editing, order: order(draft()) }); });
$("another").onclick = () => send("insert", { order: order(draft()) });
$("start").onchange = () => { editing = null; put({ ...draft(), sender: senderTouched ? $("sender").value : sender(), ...STARTS[lang][$("start").value] }); };
$("addVar").onclick = () => { const t = $("body"); t.setRangeText(nextVariable(t.value), t.selectionStart, t.selectionEnd, "end"); t.focus(); refresh(); };
for (const b of document.querySelectorAll("[data-mark]")) b.onclick = () => wrap(b.dataset.mark);
$("addButton").onclick = () => { buttons.push({ type: buttons.at(-1)?.type ?? "url", label: "" }); drawButtons(); refresh(); $(`button-${buttons.length - 1}`).focus(); };
$("load").onclick = () => { if (!selected) return; editing = selected.id; senderTouched = true; put(JSON.parse(selected.draft)); $("body").focus(); };
$("lang").onclick = () => {
  // A starting text nobody touched changes language with the panel
  const was = STARTS[lang][$("start").value];
  const now = draft();
  const untouched = Object.keys(was).every((k) => JSON.stringify(was[k]) === JSON.stringify(now[k]));
  lang = lang === "ar" ? "en" : "ar";
  keep("lang", lang);
  speak();
  if (untouched) put({ ...now, sender: $("sender").value, ...STARTS[lang][$("start").value] });
};

addEventListener("message", (e) => {
  if (e.source !== parent) return;
  const m = e.data ?? {};
  if (m.type === "theme") document.documentElement.dataset.theme = m.theme;
  if (m.type === "selected") { selected = m.message; drawFound(); }
  if (m.type === "placed") { editing = m.id; selected = { id: m.id, draft: m.draft }; refresh(); status(say(m.updated ? "updated" : "placed") + (m.missingFont ? ` ${say("noFont", { font: m.missingFont })}` : ""), "good"); }
  if (m.type === "failed") status(say("failed", { why: m.why }), "fix");
});

document.documentElement.dataset.theme = params.get("theme") === "light" ? "light" : "dark";
document.documentElement.classList.toggle("alone", parent === window); // opened outside Penpot
form.elements.headerKind.value = "text"; form.elements.as.value = "bubble"; form.elements.look.value = "light"; form.elements.show.value = "samples";
speak();
put({ ...draft(), ...STARTS[lang].order });
send("ready");
