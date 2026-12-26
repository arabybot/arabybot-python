// Writes the demo as finished HTML, one page for each language, so that it can
// be read without JavaScript. The browser then takes over the same markup.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { render, pages } from "../.ssr/server.js"

const template = await readFile("site/index.html", "utf8")
for (const page of pages) {
  const { html, head } = render(page.lang)
  const text = template
    .replace(/<html[^>]*>/, `<html lang="${page.lang}" dir="${page.dir}">`)
    .replace("<!--head-->", head)
    .replace("<!--app-->", html)
  const folder = `site/${page.path}`
  await mkdir(folder, { recursive: true })
  await writeFile(`${folder}index.html`, text)
  console.log(`${folder}index.html`, text.length)
}
await rm(".ssr", { recursive: true, force: true })
