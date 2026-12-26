// Serves this folder on http://localhost:4400 the way Penpot needs it: any page may read the files, nothing is kept.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
const ROOT = join(import.meta.dirname, "..");
const TYPE = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png" };
export const server = createServer(async (q, r) => {
  const path = normalize(decodeURIComponent(new URL(q.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
  try {
    const data = await readFile(join(ROOT, path));
    r.writeHead(200, { "content-type": TYPE[extname(path)] ?? "application/octet-stream", "access-control-allow-origin": "*", "cache-control": "no-store" }).end(data);
  } catch { r.writeHead(404, { "access-control-allow-origin": "*" }).end(); }
}).listen(4400, () => console.log("Plugin manifest: http://localhost:4400/public/manifest.json"));
