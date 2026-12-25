import {PUBLIC_SERVER, ProofreaderError, check, correct, follow} from "./check.js";
import {marksFor} from "./marks.js";
import {WORDS} from "./words.js";

const attached = new WeakMap();

/**
 * Puts a "Check the text" bar under a text box.
 * @param {HTMLTextAreaElement} area
 * @param {{language?: string, server?: string, dialect?: boolean, ui?: "ar"|"en"|"fr"}} [options]
 *   What is left out comes from the element: data-proofreader, data-proofreader-server, data-proofreader-dialect, data-proofreader-ui.
 */
export function attach(area, options = {}) {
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
export function attachAll(root = document) {
  return [...root.querySelectorAll("textarea[data-proofreader]")].map((area) => attach(area));
}
