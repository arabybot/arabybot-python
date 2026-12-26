const out = {};
const note = (k, f) => { try { out[k] = f(); } catch (e) { out[k] = "ERR " + e.message; } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
penpot.ui.open("Probe", "index.html", { width: 300, height: 300 });
penpot.ui.onMessage((m) => { console.log("PROBE hello " + JSON.stringify(m)); run(); });
let ran = false;
async function run() {
  if (ran) return; ran = true;
  try {
    note("version", () => penpot.version); note("theme", () => penpot.theme);
    note("fonts", () => ["IBM Plex Sans Arabic", "Cairo", "Noto Sans Arabic", "Noto Kufi Arabic", "Tajawal", "Almarai", "Inter", "Work Sans", "Source Sans Pro"].map((n) => { const f = penpot.fonts.findByName(n); return f ? [n, f.fontId, f.variants.map((v) => v.fontVariantId + ":" + v.fontWeight + ":" + v.fontStyle).join(" ")] : [n, null]; }));
    note("fontCount", () => penpot.fonts.all.length);
    const t = penpot.createText("مرحبًا بك، طلبك جاهز. Order 123\nسطر ثان"); t.x = 100; t.y = 100;
    note("textDefault", () => [t.direction, t.align, t.growType, t.width, t.height, t.fontFamily, t.fontSize, t.lineHeight]);
    await wait(1500); note("textAfter", () => [t.direction, t.width, t.height]);
    const f = penpot.fonts.findByName("IBM Plex Sans Arabic"); note("apply", () => { f.applyToText(t); return [t.fontFamily, t.fontWeight]; });
    note("rtl", () => { t.direction = "rtl"; t.align = "right"; t.growType = "auto-height"; t.resize(200, 20); return [t.direction, t.align, t.growType]; });
    await wait(1500); note("textFlow", () => [t.width, t.height, t.x]);
    const x = penpot.createText("ab\ncd 😀 ef"); x.x = 400; x.y = 100;
    note("range", () => [[0, 2], [2, 4], [3, 5], [3, 6], [6, 8], [8, 10], [9, 11]].map(([a, b]) => [a, b, x.getRange(a, b).characters]));
    note("rangeBold", () => { const r = x.getRange(3, 5); r.fontWeight = "700"; return [x.fontWeight, r.fontWeight, x.characters]; });
    note("rangeFill", () => { x.getRange(3, 5).fills = [{ fillColor: "#ff0000", fillOpacity: 1 }]; return JSON.stringify(x.fills); });
    note("rangeStrike", () => { x.getRange(0, 1).textDecoration = "line-through"; return x.textDecoration; });
    note("setCharsMixed", () => { const c = x.clone(); c.x = 600; c.characters = "Ab\ncd 😀 ef"; return [c.fontWeight, JSON.stringify(c.fills), c.characters, c.characters.length]; });
    const b = penpot.createBoard(); b.name = "Bubble"; b.x = 100; b.y = 300; b.resize(300, 100);
    note("natural", () => { penpot.flags.naturalChildOrdering = true; return penpot.flags.naturalChildOrdering; });
    const flex = b.addFlexLayout(); note("flex", () => { flex.dir = "column"; flex.rowGap = 8; flex.verticalPadding = 12; flex.horizontalPadding = 12; flex.verticalSizing = "auto"; flex.horizontalSizing = "fix"; return [flex.dir, flex.verticalSizing, flex.horizontalSizing, b.verticalSizing]; });
    b.borderRadius = 12; b.fills = [{ fillColor: "#ffffff", fillOpacity: 1 }]; b.shadows = [{ style: "drop-shadow", offsetX: 0, offsetY: 2, blur: 8, spread: 0, color: { color: "#000000", opacity: 0.12 } }];
    const one = penpot.createText("Your order is ready for pickup from the Nasr City branch until 9 p.m. Thank you."); one.growType = "auto-height"; b.appendChild(one);
    const two = penpot.createText("second line below"); two.growType = "auto-height"; b.appendChild(two);
    note("child", () => { one.layoutChild.horizontalSizing = "fill"; two.layoutChild.horizontalSizing = "fill"; return [one.layoutChild.horizontalSizing, one.layoutChild.verticalSizing]; });
    if (penpot.waitForLayoutUpdate) { const a = Date.now(); await penpot.waitForLayoutUpdate(4000).catch((e) => { out.waitErr = String(e); }); out.waited = Date.now() - a; }
    await wait(1500);
    note("bubble", () => [b.width, b.height, one.width, one.height, one.y - b.y, two.y - b.y, b.children.map((c) => c.name)]);
    note("inter", () => { const i = one.addInteraction("click", { type: "open-url", url: "http://" }); return JSON.stringify(one.interactions.map((q) => [q.trigger, q.action.type, q.action.url])); });
    note("data", () => { b.setPluginData("t", "{\"a\":1}"); return b.getPluginData("t"); });
    note("dataFile", () => { penpot.currentFile.setPluginData("ig", "x"); return penpot.currentFile.getPluginData("ig"); });
    const first = penpot.currentPage; const second = penpot.createPage(); note("newPageActive", () => [penpot.currentPage.name, second.name]);
    await penpot.openPage(second); await wait(800); note("opened", () => penpot.currentPage.name);
    const q = penpot.createText("on page two"); q.x = 10; q.y = 10; await wait(500);
    await penpot.openPage(first); await wait(800);
    note("other", () => second.findShapes({ type: "text" }).map((s) => [s.characters, s.name, s.parent && s.parent.name]));
    note("pages", () => penpot.currentFile.pages.map((p) => [p.name, p.findShapes().length]));
    note("select", () => { penpot.selection = [one]; return penpot.selection.map((s) => s.name); });
    note("view", () => { penpot.viewport.zoomIntoView([b]); return penpot.viewport.zoom; });
    note("wasm", () => JSON.stringify(penpot.currentFile.features));
    note("defaultParent", () => [one.parent.name, b.parent && b.parent.name, b.parent && b.parent.id]);
    note("arabicHidden", () => one.hidden);
    penpot.selection = [];
    penpot.viewport.zoomToFitAll();
  } catch (e) { out.crash = String(e && e.stack || e); }
  console.log("PROBE " + JSON.stringify(out));
  penpot.ui.sendMessage({ done: true });
}
