// Serves the repository on :4400 the way the live folders will: with the CORS header, below a sub-folder.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
const T = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
createServer(async (q, r) => {
  const p = normalize(decodeURIComponent(new URL(q.url, "http://x").pathname));
  console.log(q.method, q.url);
  try { const b = await readFile(join(process.cwd(), p.endsWith("/") ? p + "index.html" : p)); r.writeHead(200, { "content-type": T[extname(p)] || "application/octet-stream", "access-control-allow-origin": "*", "cache-control": "no-store" }); r.end(b); }
  catch { r.writeHead(404, { "access-control-allow-origin": "*" }); r.end("not found"); }
}).listen(4400, () => console.log("serving"));
