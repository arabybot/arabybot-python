// Used by the tests only: hands back the layers that are on the pages, as Penpot itself sees them.
penpot.ui.open("Test reader", "index.html", { width: 240, height: 120 });
const read = (s) => ({ type: s.type, name: s.name, x: Math.round(s.x), y: Math.round(s.y), width: Math.round(s.width), height: Math.round(s.height), ...(s.type === "text" ? { text: s.characters, direction: s.direction, align: s.align, weight: s.fontWeight, font: s.fontFamily } : {}), ...(s.children ? { children: s.children.map(read) } : {}) });
penpot.ui.onMessage(() => penpot.ui.sendMessage(JSON.stringify(penpot.currentFile.pages.map((p) => ({ name: p.name, layers: p.root.children.map(read) })))));
