// Used by the tests only: draws a small bakery site with the mistakes a real draft has.
penpot.ui.open("Sample site", "index.html", { width: 240, height: 120 });
const C = { paper: "#FBF7F0", ink: "#2B2320", soft: "#7A6C62", crust: "#B4622D", oat: "#EBDDC8", white: "#FFFFFF" };
const font = (n) => penpot.fonts.findAllByName(n).find((f) => f.name === n);
const F = { en: font("Work Sans"), ar: font("IBM Plex Sans Arabic"), head: font("DM Serif Display") || font("Work Sans") };
function text(b, chars, x, y, { size = 16, colour = C.ink, weight = "400", w = 0, f = F.en, name, dir, align, line = 1.4 } = {}) {
  const t = penpot.createText(chars); f.applyToText(t, f.variants.find((v) => v.fontWeight === weight && v.fontStyle === "normal") || f.variants[0]);
  t.fontSize = String(size); t.lineHeight = String(line); t.fills = [{ fillColor: colour, fillOpacity: 1 }]; if (name) t.name = name;
  if (dir) t.direction = dir; if (align) t.align = align;
  if (w) { t.resize(w, size * 1.4); t.growType = "auto-height"; }
  b.appendChild(t); t.x = b.x + x; t.y = b.y + y; return t;
}
function box(b, x, y, w, h, fill, r = 0, name = "Shape") { const q = penpot.createRectangle(); q.name = name; q.resize(w, h); q.fills = [{ fillColor: fill, fillOpacity: 1 }]; q.borderRadius = r; b.appendChild(q); q.x = b.x + x; q.y = b.y + y; return q; }
function board(name, x, y, w, h) { const b = penpot.createBoard(); b.name = name; b.x = x; b.y = y; b.resize(w, h); b.fills = [{ fillColor: C.paper, fillOpacity: 1 }]; return b; }
function footer(b, y, year) { box(b, 0, y, b.width, 90, C.ink, 0, "Footer"); text(b, `© ${year} Nile Bakery`, 40, y + 34, { size: 14, colour: C.oat, name: "Copyright" }); }
const back = (b) => { for (const s of b.children) if (s.type === "rectangle") s.sendToBack(); };
(async () => {
  const h = board("Home", 0, 0, 760, 780);
  text(h, "Nile Bakery", 40, 28, { size: 22, f: F.head, name: "Logo" }); text(h, "Menu", 470, 32, { size: 15 }); text(h, "Our story", 540, 32, { size: 15 }); text(h, "Contact", 640, 32, { size: 15 });
  text(h, "Fresh bread,\nevery morning", 40, 110, { size: 46, w: 380, f: F.head, line: 1.1, name: "Headline" });
  text(h, "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor.", 40, 232, { w: 330, colour: C.soft, name: "Intro" });
  const btn = box(h, 40, 318, 170, 48, C.crust, 24, "Order button"); text(h, "Order online", 76, 331, { colour: C.white, weight: "600", name: "Button label" });
  try { btn.addInteraction("click", { type: "open-url", url: "https://example.com/order" }); } catch (e) { console.log("interaction " + e.message); }
  box(h, 430, 110, 290, 260, C.oat, 16, "Photo");
  text(h, "“The best loaf in the neighbourhood.”", 40, 430, { size: 20, w: 430, f: F.head, name: "Quote" }); text(h, "John Doe, regular customer", 40, 466, { size: 14, colour: C.soft, name: "Quote by" });
  text(h, "Visit us", 40, 530, { size: 18, weight: "600" }); text(h, "123 Main Street, Zamalek", 40, 560, { size: 15, name: "Street" }); text(h, "+20 100 234 5678", 40, 584, { size: 15, name: "Phone" });
  text(h, "www.nilebakery-cairo.com", 300, 560, { size: 15, colour: C.crust, name: "Website" }); text(h, "orders@nilebakrey-cairo.com", 300, 584, { size: 15, colour: C.crust, name: "Email" }); text(h, "nilebakerycairo@gmial.com", 300, 608, { size: 15, colour: C.crust, name: "Second email" });
  footer(h, 690, 2024);
  const a = board("Home, Arabic", 840, 0, 560, 780); const R = { f: F.ar, dir: "rtl", align: "right", w: 480 };
  text(a, "مخبز النيل", 40, 28, { ...R, size: 22, weight: "700", name: "Logo" });
  text(a, "خبز طازج كل صباح", 40, 110, { ...R, size: 40, weight: "700", line: 1.3, name: "Headline" });
  const m = text(a, "نخبز من الفجر, ونوصل إلى بابك قبل الإفطار.", 40, 190, { ...R, colour: C.soft, name: "Intro" }); F.ar.applyToRange(m.getRange(0, 4), F.ar.variants.find((v) => v.fontWeight === "700"));
  text(a, "هل تريد خبزك ساخنًا? اطلبه قبل السابعة.", 40, 250, { ...R, name: "Question" });
  text(a, "\uFE8D\uFEDF\uFECC\uFEE8\uFEEE\uFE8D\uFEE5: \uFE8D\uFEDF\uFEB0\uFEE3\uFE8E\uFEDF\uFEDA", 40, 320, { ...R, name: "Address" });
  text(a, "اتصل بنا، ونرد عليك في دقائق.", 40, 370, { f: F.ar, w: 480, name: "Call line" });
  text(a, "الخبز البلدي", 40, 440, { ...R, size: 18, weight: "600", name: "Product" }); text(a, "نص تجريبي", 40, 472, { ...R, size: 15, colour: C.soft, name: "Product text" }); text(a, "XX جنيه", 40, 500, { ...R, size: 15, name: "Price" });
  footer(a, 690, 2024);
  const first = penpot.currentPage; const second = penpot.createPage(); second.name = "Contact"; await penpot.openPage(second); await new Promise((r) => setTimeout(r, 800));
  const c = board("Contact", 0, 0, 760, 480); text(c, "Write to us", 40, 60, { size: 40, f: F.head, name: "Headline" }); text(c, "hello@nilebakery-cairo.com", 40, 130, { size: 16, colour: C.crust, name: "Email" }); text(c, "Your text here", 40, 170, { size: 15, colour: C.soft, name: "Note" }); footer(c, 390, 2024); back(c);
  await penpot.openPage(first); await new Promise((r) => setTimeout(r, 800)); back(h); back(a);
  penpot.viewport.zoomToFitAll(); penpot.ui.sendMessage("drawn");
})().catch((e) => console.log("sample " + e.message));
