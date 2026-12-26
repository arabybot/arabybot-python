// Draws the message that the panel ordered, as ordinary boards and texts. Nothing here talks to a network.
const WIDTH = 300;
const SCREEN = { width: 360, height: 720, bar: 60, foot: 64, side: 12, top: 112 };
const COLOURS = {
  light: { page: "#E9EDF1", bubble: "#FFFFFF", ink: "#15202B", soft: "#5F6E7D", line: "#E1E7EC", act: "#1D6AAE", chip: "#D8E0E7", shade: 0.12 },
  dark: { page: "#12171C", bubble: "#232C35", ink: "#EEF2F5", soft: "#9DABB8", line: "#36424D", act: "#83C4F7", chip: "#2B353F", shade: 0.35 },
};
// Drawn for this plugin: a turned arrow for a reply, an arrow out of a box for a link, a handset for a call.
const ICONS = {
  reply: ["M7 4 3 8l4 4", "M3.5 8H9a4.5 4.5 0 0 1 4.5 4.5"],
  url: ["M6.5 3.5h-2a1.5 1.5 0 0 0-1.5 1.5v6.5A1.5 1.5 0 0 0 4.5 13H11a1.5 1.5 0 0 0 1.5-1.5v-2", "M9.5 3h3.5v3.5", "M13 3 7.5 8.5"],
  phone: ["M5.6 2.8 3.9 3.3C3 3.6 2.7 4.4 2.9 5.3c.9 3.8 4 6.9 7.8 7.8.9.2 1.7-.1 2-1l.5-1.7-2.9-1.5-1.2 1.2c-1.3-.6-2.4-1.7-3-3l1.2-1.2z"],
  back: ["M10 3 5 8l5 5"],
  forward: ["M6 3l5 5-5 5"],
  picture: ["M2 3h12v10H2z", "M2 11l3.5-3.5L8.5 10.5l2-2L14 12", "M10.5 6h.01"],
};

const settle = (ms = 3000) => (penpot.waitForLayoutUpdate ? penpot.waitForLayoutUpdate(ms).catch(() => {}) : new Promise((done) => setTimeout(done, 500)));
const solid = (fillColor, fillOpacity = 1) => [{ fillColor, fillOpacity }];

function findFont(name) {
  // findByName also answers with a name that only begins alike, so the exact one is looked for first
  return penpot.fonts.findAllByName(name).find((f) => f.name === name || f.fontFamily === name) ?? null;
}
const variant = (font, weight, style = "normal") => font.variants.find((v) => v.fontWeight === weight && v.fontStyle === style);

function painter(order) {
  const c = COLOURS[order.look] ?? COLOURS.light;
  const rtl = order.dir === "rtl";
  const font = findFont(order.font);
  const start = rtl ? "right" : "left";

  /** @param {string} chars @param {string} name @param {Record<string, any>} [style] */
  const text = (chars, name, { size = 15, colour = c.ink, weight = "400", align = start, grow = "auto-height", line = 1.4 } = {}) => {
    const t = penpot.createText(chars);
    t.name = name;
    if (font) font.applyToText(t, variant(font, weight) ?? font.variants[0]);
    else t.fontWeight = weight;
    t.fontSize = String(size);
    t.lineHeight = String(line);
    t.fills = solid(colour);
    t.direction = order.dir;
    t.align = align;
    t.growType = grow;
    return t;
  };

  const board = (name, width, height, fill, { radius = 0, clip = true } = {}) => {
    const b = penpot.createBoard();
    b.name = name;
    b.resize(width, height);
    b.fills = fill ? solid(fill) : [];
    b.clipContent = clip;
    if (radius) b.borderRadius = radius;
    return b;
  };

  const flow = (b, dir, { gap = 0, x = 0, y = 0, high = "auto", align = "start", justify = "start" } = {}) => {
    const f = b.addFlexLayout();
    f.dir = dir;
    f.rowGap = f.columnGap = gap;
    f.horizontalPadding = x;
    f.verticalPadding = y;
    f.alignItems = align;
    f.justifyContent = justify;
    f.horizontalSizing = "fix";
    f.verticalSizing = high;
    return f;
  };

  const put = (parent, child, wide = true) => {
    parent.appendChild(child);
    if (wide && child.layoutChild) child.layoutChild.horizontalSizing = "fill";
    return child;
  };

  const icon = (kind, colour, size = 16) => {
    const lines = ICONS[kind].map((d) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`).join("");
    const g = penpot.createShapeFromSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">${lines}</svg>`);
    g.name = "Icon";
    if (size !== 16) g.resize(size, size);
    return g;
  };

  /** Bold, italic, struck and still-open variables, laid on the finished body text. */
  const dress = (t, body) => {
    for (const { from, to, style } of body.marks) {
      const r = t.getRange(from, to);
      if (style === "strike") r.textDecoration = "line-through";
      else {
        const v = font && (style === "bold" ? variant(font, "700") : variant(font, "400", "italic"));
        if (v) font.applyToRange(r, v);
      }
    }
    for (const [from, to] of body.vars) if (/^\{\{.*\}\}$/.test(t.characters.slice(from, to))) t.getRange(from, to).fills = solid(c.act);
  };

  const message = () => {
    const b = board(`Message template: ${order.name}`, WIDTH, 120, c.bubble, { radius: 14 });
    if (rtl) b.borderRadiusTopRight = 4; else b.borderRadiusTopLeft = 4;
    b.shadows = [{ style: "drop-shadow", offsetX: 0, offsetY: 1, blur: 4, spread: 0, color: { color: "#000000", opacity: c.shade } }];
    flow(b, "column");
    if (order.picture) {
      const p = put(b, board("Header picture", WIDTH, 150, c.chip));
      flow(p, "row", { high: "fix", align: "center", justify: "center" });
      p.layoutChild.verticalSizing = "fix";
      put(p, icon("picture", c.soft, 36), false);
    }
    const inner = put(b, board("Text", WIDTH, 60, null));
    flow(inner, "column", { gap: 6, x: 12, y: 10 });
    inner.layoutChild.verticalSizing = "auto";
    if (order.header) put(inner, text(order.header.text, "Header", { size: 16, weight: "700" }));
    const body = put(inner, text(order.body.text, "Body"));
    dress(body, order.body);
    if (order.footer) put(inner, text(order.footer, "Footer", { size: 13, colour: c.soft }));
    put(inner, text(order.words.time, "Time", { size: 12, colour: c.soft, align: rtl ? "left" : "right", line: 1.2 }));
    order.buttons.forEach((button, i) => {
      const line = penpot.createRectangle();
      line.name = "Line";
      line.resize(WIDTH, 1);
      line.fills = solid(c.line);
      put(b, line);
      const row = put(b, board(`Button ${i + 1} (${button.type})`, WIDTH, 44, null));
      flow(row, rtl ? "row-reverse" : "row", { gap: 8, x: 10, high: "fix", align: "center", justify: "center" });
      row.layoutChild.verticalSizing = "fix";
      put(row, icon(button.type, c.act), false);
      put(row, text(button.label, "Label", { size: button.label.length > 30 ? 13 : 15, colour: c.act, weight: "500", align: "center", grow: "auto-width" }), false);
    });
    return b;
  };

  const screen = async () => {
    const s = board("Chat screen", SCREEN.width, SCREEN.height, c.page, { radius: 24 });
    const at = (child, x, y) => { s.appendChild(child); child.x = s.x + x; child.y = s.y + y; return child; };
    /** Measured from the side the line begins at, so one number serves both directions. */
    const from = (child, x, y) => at(child, rtl ? SCREEN.width - x - child.width : x, y);

    from(board("Top bar", SCREEN.width, SCREEN.bar, c.bubble), 0, 0);
    from(icon(rtl ? "forward" : "back", c.soft, 20), 12, 20);
    const face = penpot.createEllipse();
    face.name = "Picture of the business";
    face.resize(36, 36);
    face.fills = solid(c.chip);
    from(face, 42, 12);
    const who = text(order.sender, "Name", { size: 16, weight: "600", grow: "auto-height" });
    who.resize(SCREEN.width - 88 - 16, 22);
    from(who, 88, 19);

    const day = board("Day", 64, 24, c.chip, { radius: 12 });
    flow(day, "row", { high: "fix", align: "center", justify: "center" });
    put(day, text(order.words.today, "Label", { size: 12, colour: c.soft, align: "center", grow: "auto-width" }), false);
    at(day, (SCREEN.width - 64) / 2, 74);

    const m = from(message(), SCREEN.side, SCREEN.top);
    await settle();
    m.x = s.x + (rtl ? SCREEN.width - SCREEN.side - m.width : SCREEN.side);
    m.y = s.y + SCREEN.top;

    const high = Math.max(SCREEN.height, Math.ceil(SCREEN.top + m.height + 24 + SCREEN.foot));
    s.resize(SCREEN.width, high);
    const write = board("Write here", SCREEN.width - 24, 44, c.bubble, { radius: 22 });
    flow(write, "row", { x: 16, high: "fix", align: "center", justify: rtl ? "end" : "start" });
    put(write, text(order.words.write, "Label", { size: 14, colour: c.soft, grow: "auto-width" }), false);
    at(write, 12, high - 56);
    return s;
  };
  return { font, draw: async () => { const made = order.as === "screen" ? await screen() : message(); made.setPluginData("draft", order.draft); return made; } };
}

/** What the user sees of the canvas while this panel covers its right side, in canvas units. */
const TOOLS = 90; // Penpot lays its tool bar over the top of the canvas
function sight() {
  const { bounds: v, zoom } = penpot.viewport;
  const wide = v.width * zoom;
  const covered = wide > 760 ? 360 : 0;
  return { x: v.x, y: v.y + TOOLS / zoom, width: v.width - covered / zoom, height: v.height - TOOLS / zoom, shift: covered / 2, wide: wide - covered, high: v.height * zoom - TOOLS };
}

/** Beside what is selected, or in the middle of what the user sees. */
function spot(made) {
  const picked = penpot.selection.filter((s) => s.id !== made.id);
  if (picked.length) {
    const right = Math.max(...picked.map((s) => s.bounds.x + s.bounds.width));
    return { x: Math.round(right + 40), y: Math.round(Math.min(...picked.map((s) => s.bounds.y))) };
  }
  const v = sight();
  return { x: Math.round(v.x + (v.width - made.width) / 2), y: Math.round(v.y + (v.height - made.height) / 2) };
}

/** Brings the new message into view when part of it stands outside. */
function show(made) {
  const v = sight();
  if (made.x >= v.x && made.y >= v.y && made.x + made.width <= v.x + v.width && made.y + made.height <= v.y + v.height) return;
  const zoom = Math.min(1, (v.high - 60) / made.height, (v.wide - 60) / made.width);
  penpot.viewport.zoom = zoom;
  penpot.viewport.center = { x: made.x + made.width / 2 + v.shift / zoom, y: made.y + made.height / 2 - TOOLS / 2 / zoom };
}

async function place(order, oldId) {
  const block = penpot.history.undoBlockBegin();
  try {
    try { penpot.flags.naturalChildOrdering = true; } catch { /* an older Penpot orders children in this way already */ }
    const { font, draw } = painter(order);
    const old = oldId && penpot.currentPage.getShapeById(oldId);
    const made = await draw();
    await settle();
    const to = old ? { x: old.x, y: old.y } : spot(made);
    if (old) {
      const parent = /** @type {any} */ (old.parent);
      if (parent) parent.insertChild(old.parentIndex, made);
      old.remove();
    }
    made.x = to.x;
    made.y = to.y;
    penpot.selection = [made];
    show(made);
    penpot.ui.sendMessage({ type: "placed", id: made.id, draft: order.draft, updated: Boolean(old), missingFont: font ? "" : order.font });
  } catch (e) {
    penpot.ui.sendMessage({ type: "failed", why: String((e && e.message) || e) });
  } finally {
    penpot.history.undoBlockFinish(block);
  }
}

/** The message made here that the selection is in, if any. */
function selected() {
  for (let s of penpot.selection) {
    for (; s; s = s.parent) {
      const draft = s.getPluginData("draft");
      if (draft) return { id: s.id, draft };
    }
  }
  return null;
}
const tellSelection = () => penpot.ui.sendMessage({ type: "selected", message: selected() });

penpot.ui.open("Chat Message Templates", "index.html", { width: 380, height: 700 });
penpot.on("themechange", (theme) => penpot.ui.sendMessage({ type: "theme", theme }));
penpot.on("selectionchange", tellSelection);
penpot.ui.onMessage((m) => {
  if (m.type === "ready") { penpot.ui.sendMessage({ type: "theme", theme: penpot.theme }); tellSelection(); }
  if (m.type === "insert") place(m.order);
  if (m.type === "update") place(m.order, m.id);
});
