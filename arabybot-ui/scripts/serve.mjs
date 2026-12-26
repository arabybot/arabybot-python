// The site and the registry as they are hosted: everything under /ui/.
import { createServer } from "node:http"
import { readFile } from "node:fs/promises"
import { extname, join, normalize } from "node:path"

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml",
}
const port = Number(process.env.PORT ?? 4173)

export async function answer(request, response) {
  const path = normalize(new URL(request.url, "http://localhost").pathname)
  const inside = path.replace(/^\/ui\/?/, "")
  const file = inside.startsWith("r/")
    ? inside
    : join("site", inside, path.endsWith("/") || path === "/ui" ? "index.html" : "")
  try {
    if (!path.startsWith("/ui")) throw new Error("outside")
    const body = await readFile(file)
    response.writeHead(200, {
      "content-type": TYPES[extname(file)] ?? "application/octet-stream",
    })
    response.end(body)
  } catch {
    response.writeHead(404, { "content-type": "text/plain" })
    response.end("Not found")
  }
}

if (process.argv[1]?.endsWith("serve.mjs")) {
  createServer(answer).listen(port, () =>
    console.log(`http://localhost:${port}/ui/`)
  )
}
