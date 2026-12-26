// Reads the texts and the "Open URL" links of a design, shows a layer, and writes a correction the user asked for.
// What counts as a fault is decided in the panel (rules.js). Nothing here talks to a network.
const IGNORED = "ignored";
const STYLES = ["fontId", "fontVariantId", "fontSize", "fontWeight", "fontStyle", "lineHeight", "letterSpacing", "textTransform", "textDecoration", "fills"];
let run = 0;

const rest = (ms = 0) => new Promise((done) => setTimeout(done, ms));
const say = (type, data = {}) => penpot.ui.sendMessage({ type, ...data });

function read(shape, page, board, id = shape.id) {
  const links = (shape.interactions ?? []).filter((i) => i.action && i.action.type === "open-url").map((i) => i.action.url ?? "");
  const text = shape.type === "text";
  if (!text && !links.length) return null;
  return { id, page: page.id, pageName: page.name, board: board.name ?? "", at: [board.x ?? shape.x, board.y ?? shape.y, shape.y, shape.x], name: shape.name, links, chars: text ? shape.characters : "", direction: text ? shape.direction : null };
}

/** Walks the layers. Hidden ones are left out unless asked for, with all they contain. */
async function collect(scope, hidden) {
  const mine = ++run;
  const here = penpot.currentPage;
  const pages = scope === "file" ? penpot.currentFile.pages : [here];
  const items = [];
  let seen = 0;
  for (const page of pages) {
    const root = /** @type {any} */ (page.root);
    const top = scope === "selection" ? penpot.selection : root.children;
    const stack = top.map((shape) => {
      let up = shape;
      while (scope === "selection" && up.parent && up.parent.parent) up = up.parent;
      return { shape, board: up.type === "board" ? up : {} };
    });
    while (stack.length) {
      const { shape, board } = stack.pop();
      if (shape.hidden && !hidden) continue;
      const item = read(shape, page, board);
      if (item) items.push(item);
      if (shape.children) for (const child of shape.children) stack.push({ shape: child, board });
      if (++seen % 250 === 0) { say("progress", { seen }); await rest(); if (mine !== run) return; }
    }
  }
  let ignored = [];
  try { ignored = JSON.parse(penpot.currentFile.getPluginData(IGNORED) || "[]"); } catch { /* somebody else's data: start again */ }
  say("items", { items, seen, scope, ignored });
}

/** @returns {Promise<any>} the layer, on its own page */
async function find({ page, id }) {
  if (penpot.currentPage.id !== page) {
    const target = penpot.currentFile.pages.find((p) => p.id === page);
    if (!target) return null;
    await penpot.openPage(target);
    // Older versions answer before the page is there
    for (let i = 0; i < 40 && penpot.currentPage.id !== page; i++) await rest(100);
    await rest(400); // and its drawing takes a moment more
  }
  return penpot.currentPage.getShapeById(id);
}

async function show(where) {
  const shape = await find(where);
  if (!shape) return say("gone", where);
  penpot.selection = [shape];
  const v = penpot.viewport;
  const wide = v.bounds.width * v.zoom;
  const covered = wide > 760 ? 360 : 0; // the panel lies over the right side of the canvas
  const zoom = Math.max(0.2, Math.min(1.5, (wide - covered) / (shape.width + 240), (v.bounds.height * v.zoom) / (shape.height + 240)));
  v.zoom = zoom;
  v.center = { x: shape.x + shape.width / 2 + covered / 2 / zoom, y: shape.y + shape.height / 2 };
}

/** Writes the corrected text, but only into the text that was read and only where one style covers the whole layer. */
async function fix(m) {
  const shape = await find(m);
  if (!shape) return say("gone", m);
  if (shape.characters !== m.expect) return say("changed", { item: read(shape, penpot.currentPage, m.board) });
  if (m.text !== undefined && STYLES.some((k) => shape[k] === "mixed")) { await show(m); return say("mixed", { id: m.id }); }
  const block = penpot.history.undoBlockBegin();
  try {
    if (m.text !== undefined) shape.characters = m.text;
    if (m.direction) shape.direction = m.direction;
  } catch (e) {
    say("failed", { why: String((e && e.message) || e) });
  } finally {
    penpot.history.undoBlockFinish(block);
  }
  await rest();
  say("changed", { item: read(shape, penpot.currentPage, m.board), fixed: true });
}

penpot.ui.open("Placeholder and Link Check", "index.html", { width: 390, height: 680 });
penpot.on("themechange", (theme) => say("theme", { theme }));
penpot.on("selectionchange", () => say("selection", { n: penpot.selection.length }));
penpot.ui.onMessage((m) => {
  const told = (work) => work.catch((e) => say("failed", { why: String((e && e.message) || e) }));
  if (m.type === "ready") { say("theme", { theme: penpot.theme }); say("selection", { n: penpot.selection.length }); }
  if (m.type === "collect") told(collect(m.scope, m.hidden));
  if (m.type === "show") told(show(m));
  if (m.type === "fix") told(fix(m));
  if (m.type === "ignore") penpot.currentFile.setPluginData(IGNORED, JSON.stringify(m.list));
});
