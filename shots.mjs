import { chromium } from "playwright"
import fs from "node:fs"
const names = fs.readdirSync("src/demos").map((f) => f.replace(".tsx", ""))
const b = await chromium.launch()
for (const [mode, w, h] of [["light", 1200, 900], ["dark", 1200, 900], ["phone", 390, 800]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: mode === "phone" ? 1 : 1.5 })
  for (const n of names) {
    const err = []
    p.removeAllListeners("pageerror"); p.removeAllListeners("console")
    p.on("pageerror", (e) => err.push(String(e))); p.on("console", (m) => m.type() === "error" && err.push(m.text()))
    await p.goto(`http://127.0.0.1:4173/?d=${n}${mode === "dark" ? "&dark=1" : ""}`)
    await p.waitForTimeout(1500)
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    const high = await p.evaluate(() => document.documentElement.scrollHeight)
    await p.screenshot({ path: `../out/${n}-${mode}.png` })
    console.log(mode, n, "sideways", wide, "height", high, err.length ? "ERR " + err.join(" | ").slice(0, 300) : "ok")
  }
  await p.close()
}
await b.close()
