// The panel: asks plugin.js for the texts, lets rules.js judge them, and shows what it found.
import { domains, inspect, inspectLink, lookalikes } from "./rules.js";
import { ascii, lookup } from "./facts.js";
import { GROUP, WORDS } from "./words.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.hash.replace(/^#\/?\??/, "") || location.search);
const kept = (k) => { try { return localStorage.getItem(`placeholder-check-${k}`); } catch { return null; } };
const keep = (k, v) => { try { localStorage.setItem(`placeholder-check-${k}`, v); } catch { /* the browser keeps nothing for us */ } };
const NOW = new Date().getFullYear();

let lang = kept("lang") ?? (/^ar\b/i.test(navigator.language) ? "ar" : "en");
let items = null; // null until the first answer
let scope = "page";
let ignored = [];
let kind = "all";
let at = {}; // which place of a finding "Show" goes to next
let queue = []; // corrections still to be written, one at a time
let from = -1; // the line they were asked from
let known = {}; // domain → what the DNS said
let seen = 0;
let asking = false;

const say = (key, data = {}) => (key.split(".").reduce((o, k) => o?.[k], WORDS[lang]) ?? "").replace(/\{(\w+)\}/g, (all, k) => (k in data ? data[k] : all));
const send = (type, data = {}) => parent.postMessage({ type, ...data }, "*");
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const note = (text) => { $("note").textContent = text; };
const iso = (s) => `\u2068${s}\u2069`;

/** As a person reads a page: page by page, board by board from the left, then downwards. */
function inOrder() {
  const pages = [...new Set(items.map((i) => i.page))];
  items.sort((a, b) => pages.indexOf(a.page) - pages.indexOf(b.page) || a.at[0] - b.at[0] || a.at[1] - b.at[1] || a.at[2] - b.at[2] || a.at[3] - b.at[3]);
}

/** The same fault in ten layers is one line with ten places. */
function findings() {
  const groups = new Map();
  const add = (f, i) => {
    const key = `${f.rule}|${f.match.toLowerCase()}`;
    const g = groups.get(key) ?? { key, level: f.level, rule: f.rule, match: f.match, data: f.data, places: [] };
    g.places.push({ i, f });
    groups.set(key, g);
  };
  items.forEach((item, i) => {
    if (item.chars) for (const f of inspect(item, NOW)) add(f, i);
    for (const url of item.links) for (const f of inspectLink(url)) add({ ...f, link: true }, i);
  });
  for (const l of lookalikes(domains(items))) for (const i of l.places) add({ level: "look", rule: "lookalike", match: l.domain, at: Math.max(0, items[i].chars.toLowerCase().indexOf(l.domain)), data: { usual: iso(l.usual) } }, i);
  return [...groups.values()].sort((a, b) => (a.level === b.level ? a.places[0].i - b.places[0].i : a.level === "fix" ? -1 : 1));
}

function excerpt({ i, f }) {
  const { chars } = items[i];
  const p = el("p", { className: "ex", dir: "auto" });
  if (f.link || !chars.includes(f.match)) { p.append(el("mark", { textContent: f.match })); return p; }
  const from = Math.max(0, f.at - 36);
  const to = f.at + f.match.length;
  p.append((from ? "…" : "") + chars.slice(from, f.at).trimStart(), el("mark", { textContent: chars.slice(f.at, to) }), chars.slice(to, to + 44).trimEnd() + (to + 44 < chars.length ? "…" : ""));
  return p;
}

function newText({ i, f }) {
  if (f.rule === "year") return String(f.data.now);
  if (f.data?.better) return f.data.better;
  if (f.rule === "linkHttp") return f.match.replace(/^http:/i, "https:");
  return f.text.slice(f.at, f.at + 40).trim() + (f.at + 40 < f.text.length ? "…" : "");
}

const correct = ({ i, f }) => ({ id: items[i].id, page: items[i].page, board: { name: items[i].board, x: items[i].at[0], y: items[i].at[1] }, expect: items[i].chars, ...(f.text !== undefined ? { text: f.text } : {}), ...(f.direction ? { direction: f.direction } : {}) });
const place = (i) => [items[i].board, items[i].name].filter((x, n, all) => x && all.indexOf(x) === n).map(iso).join(" › "); // the mark turns by itself in Arabic

function row(g) {
  const n = g.places.length;
  const now = (at[g.key] ?? 0) % n;
  const p = g.places[now];
  const li = el("li");
  li.append(el("div", { className: "head" }, el("span", { className: `tag ${g.level}`, textContent: say(`l_${g.level}`) }), el("h3", { textContent: say(`r.${g.rule}`, g.data) })), excerpt(p));
  const why = say(`w.${g.rule}`);
  if (why) li.append(el("p", { className: "why", textContent: why }));
  li.append(el("p", { className: "place", textContent: [p.f.link ? say("linkOf", { name: place(p.i) }) : place(p.i), scope === "file" ? iso(items[p.i].pageName) : "", n > 1 ? say("inLayers", { n }) : ""].filter(Boolean).join(" · ") }));
  const show = el("button", { type: "button", textContent: n > 1 ? say("showNext", { i: now + 1, n }) : say("show") });
  show.onclick = () => { send("show", { id: items[p.i].id, page: items[p.i].page }); if (n > 1) { at[g.key] = now + 1; draw(`show-${g.key}`); } };
  show.dataset.key = `show-${g.key}`;
  const acts = el("div", { className: "acts" }, show);
  const able = g.places.filter((x) => x.f.text !== undefined || x.f.direction);
  if (able.length && able.includes(p)) {
    const b = el("button", { type: "button", title: p.f.direction ? "" : newText(p) }, p.f.direction ? say("fixDirection") : `${say("fix")} `, p.f.direction ? "" : el("bdi", { textContent: newText(p) }));
    b.onclick = () => write([correct(p)], li);
    acts.append(b);
    if (able.length > 1) acts.append(el("button", { type: "button", textContent: say("fixAll", { n: able.length }), onclick: () => write(able.map(correct), li) }));
  }
  acts.append(el("button", { type: "button", textContent: say("ignore"), onclick: () => { ignored = [...ignored, g.key]; send("ignore", { list: ignored }); from = lineOf(li); stay(); } }));
  li.append(acts);
  return li;
}

/** The list is drawn again after a change: the keyboard goes on from the same place in it. */
const lineOf = (li) => [...$("list").children].indexOf(li);
function stay() {
  draw();
  const rows = $("list").children;
  (rows[Math.min(from, rows.length - 1)]?.querySelector("button") ?? $("go")).focus();
}
function write(list, li) { queue = list; from = lineOf(li); next(); }
function next() { const job = queue.shift(); if (job) send("fix", job); }

function drawDomains() {
  const list = domains(items);
  $("tab-domains").textContent = `${say("tabDomains")} (${list.length})`;
  $("dIntro").textContent = say(list.length ? "dIntro" : "dNone");
  $("askBox").hidden = !list.some((d) => !d.example);
  $("ask").textContent = say(asking ? "asking" : "ask");
  $("ask").disabled = asking;
  $("domains").replaceChildren(...list.map((d) => {
    const k = known[d.domain];
    const state = d.example ? "example" : k?.state;
    const level = { ok: "good", missing: "fix", broken: "fix", example: "look", nosite: "look", error: "look" }[state];
    const mailGap = k && k.mail === false && state !== "missing";
    const li = el("li", {}, el("div", { className: "head" }, ...(level && state !== "error" ? [el("span", { className: `tag ${mailGap && level === "good" ? "look" : level}`, textContent: level === "good" && !mailGap ? "✓" : say(`l_${level === "good" ? "look" : level}`) })] : []), el("bdi", { className: "name", textContent: d.domain })));
    const n = d.places.length;
    const more = [n > 1 ? say("inLayers", { n }) : say("inLayer"), ...d.hosts.filter((h) => h !== d.domain).map(iso), ascii(d.domain) !== d.domain ? iso(ascii(d.domain)) : ""].filter(Boolean).join(" · ");
    li.append(el("p", { className: "place", textContent: more }));
    if (state) li.append(el("p", { className: "why", textContent: [say(`d_${state}`), mailGap ? say("d_mail") : ""].filter(Boolean).join(lang === "ar" ? "، " : ", ") }));
    const now = (at[`d-${d.domain}`] ?? 0) % n;
    const show = el("button", { type: "button", textContent: n > 1 ? say("showNext", { i: now + 1, n }) : say("show") });
    show.dataset.key = `show-d-${d.domain}`;
    show.onclick = () => { const i = items[d.places[now]]; send("show", { id: i.id, page: i.page }); if (n > 1) { at[`d-${d.domain}`] = now + 1; draw(show.dataset.key); } };
    li.append(el("div", { className: "acts" }, show));
    return li;
  }));
}

function draw(focus) {
  $("go").textContent = say(items ? "again" : "go");
  if (!items) return;
  const all = findings();
  const open = all.filter((g) => !ignored.includes(g.key));
  const fix = open.filter((g) => g.level === "fix").length;
  const look = open.length - fix;
  $("score").textContent = [fix && say("nFix", { n: fix }), look && say("nLook", { n: look })].filter(Boolean).join(lang === "ar" ? "، " : ", ") || (items.length ? say("clean") : "");
  $("score").className = open.length ? "" : "good";
  $("read").textContent = say("read", { texts: items.filter((i) => i.chars).length, links: items.reduce((n, i) => n + i.links.length, 0) });
  $("tab-findings").textContent = `${say("tabFindings")} (${open.length})`;

  const groups = ["text", "link", "arabic", "detail"].map((g) => [g, open.filter((f) => GROUP[f.rule] === g).length]).filter(([, n]) => n);
  if (kind !== "all" && !groups.some(([g]) => g === kind)) kind = "all";
  $("chips").hidden = groups.length < 2;
  $("chips").replaceChildren(...[["all", open.length], ...groups].map(([g, n]) => {
    const b = el("button", { type: "button", textContent: `${say(g === "all" ? "all" : `g_${g}`)} ${n}`, ariaPressed: String(kind === g), onclick: () => { kind = g; draw(`chip-${g}`); } });
    b.dataset.key = `chip-${g}`;
    return b;
  }));
  $("list").replaceChildren(...open.filter((g) => kind === "all" || GROUP[g.rule] === kind).map(row));
  $("none").textContent = open.length ? "" : items.length ? say("cleanMore") : say(scope === "selection" && !seen ? "emptySelection" : "emptyPage");
  const gone = all.length - open.length;
  $("dropped").hidden = !gone;
  $("dropped").firstElementChild.textContent = say("ignored", { n: gone });
  $("copy").disabled = !open.length;
  drawDomains();
  if (focus) [...document.querySelectorAll("[data-key]")].find((b) => b.dataset.key === focus)?.focus();
}

function speak() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  for (const e of document.querySelectorAll("[data-t]")) e.textContent = say(e.dataset.t);
  $("scope").ariaLabel = say("where");
  $("tabs").ariaLabel = say("tabs");
  $("tab-findings").textContent ||= say("tabFindings");
  $("tab-domains").textContent ||= say("tabDomains");
  $("lang").textContent = say("other");
  $("lang").lang = lang === "ar" ? "en" : "ar";
  $("made").href = lang === "ar" ? "https://arabyhost.com/" : "https://arabyhost.com/en/";
  note(say("privacy"));
  draw();
}

function check() { note(say("privacy")); $("go").disabled = true; send("collect", { scope: $("scope").value, hidden: $("hidden").checked }); }

function tab(name) {
  for (const t of ["findings", "domains"]) {
    $(`tab-${t}`).setAttribute("aria-selected", String(t === name));
    $(`tab-${t}`).tabIndex = t === name ? 0 : -1;
    $(`panel-${t}`).hidden = t !== name;
  }
  note(say("privacy"));
}

function copy() {
  const text = findings().filter((g) => !ignored.includes(g.key)).map((g) => [`${say(`l_${g.level}`)}: ${say(`r.${g.rule}`, g.data)}`, `  ${g.match}`, ...g.places.map(({ i }) => `  - ${[items[i].pageName, items[i].board, items[i].name].filter(Boolean).join(" / ")}`)].join("\n")).join("\n\n").replace(/[\u2068\u2069]/g, "");
  // The panel is a frame without the clipboard permission, so the old way of copying comes first
  const t = el("textarea", { value: text });
  t.style.cssText = "position:fixed;opacity:0";
  document.body.append(t);
  t.select();
  const done = document.execCommand("copy");
  t.remove();
  $("copy").focus();
  if (done) note(say("copied")); else navigator.clipboard?.writeText(text).then(() => note(say("copied")), () => {});
}

async function askAll() {
  asking = true; draw("");
  await Promise.all(domains(items).filter((d) => !d.example).map(async (d) => { known[d.domain] = await lookup(d).catch(() => ({ state: "error" })); }));
  asking = false; draw(""); $("ask").focus();
}

$("form").addEventListener("submit", (e) => { e.preventDefault(); check(); });
$("scope").onchange = $("hidden").onchange = check;
$("lang").onclick = () => { lang = lang === "ar" ? "en" : "ar"; keep("lang", lang); speak(); };
$("restore").onclick = () => { ignored = []; send("ignore", { list: [] }); draw(); };
$("copy").onclick = copy;
$("ask").onclick = askAll;
$("tab-findings").onclick = () => tab("findings");
$("tab-domains").onclick = () => tab("domains");
$("tabs").onkeydown = (e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { const to = $("panel-findings").hidden ? "findings" : "domains"; tab(to); $(`tab-${to}`).focus(); } };

addEventListener("message", (e) => {
  if (e.source !== parent) return;
  const m = e.data ?? {};
  if (m.type === "theme") document.documentElement.dataset.theme = m.theme;
  if (m.type === "progress") $("read").textContent = say("reading", { n: m.seen });
  if (m.type === "items") { ({ items, scope, ignored, seen } = m); at = {}; inOrder(); $("go").disabled = false; draw(); }
  if (m.type === "changed") {
    const i = items.findIndex((x) => m.item && x.id === m.item.id);
    if (i >= 0) items[i] = m.item;
    if (queue.length) draw(); else stay();
    note(say(m.fixed ? "fixed" : "moved")); next();
  }
  if (m.type === "gone") { $("go").disabled = false; note(say("gone")); next(); }
  if (m.type === "mixed") { note(say("mixed")); queue = []; }
  if (m.type === "failed") { $("go").disabled = false; queue = []; note(say("failed", { why: m.why })); }
});

document.documentElement.dataset.theme = params.get("theme") === "light" ? "light" : "dark";
document.documentElement.classList.toggle("alone", parent === window); // opened outside Penpot
speak();
send("ready");
check();
