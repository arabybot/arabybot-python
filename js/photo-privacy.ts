/* What a photo file says besides the picture, and the same file without the private part.
   JPEG, PNG and WebP; nothing is compressed again, only the blocks around the picture change.
   The same rules as webphotos.config for ExifTool. */

export type Tell =
  | { kind: "place"; lat: number; lon: number }
  | { kind: "address" | "serial" | "owner" | "people" | "folder" | "prompt"; text: string }
  | { kind: "device"; text: string; time: string }
  | { kind: "thumb" }
  | { kind: "video"; bytes: number };
export type Keep = "copyright" | "creator" | "credit" | "licence" | "text" | "ai" | "colour" | "turn";
export interface Report {
  format: "jpeg" | "png" | "webp";
  width: number;
  height: number;
  tells: Tell[];
  keeps: Keep[];
  /** the small copy inside the file, when it shows more than the picture does */
  thumb: Uint8Array | null;
}

type Bytes = Uint8Array;
const latin = (b: Bytes) => { let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return s; };
const utf8 = (b: Bytes) => new TextDecoder("utf-8").decode(b);
const ascii = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);
const enc = (s: string) => new TextEncoder().encode(s);
const join = (list: Bytes[]) => { const out = new Uint8Array(list.reduce((n, b) => n + b.length, 0)); let at = 0; for (const b of list) { out.set(b, at); at += b.length; } return out; };
const view = (b: Bytes) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const starts = (b: Bytes, s: string, at = 0) => { for (let i = 0; i < s.length; i++) if (b[at + i] !== s.charCodeAt(i)) return false; return true; };
/** Text in a photo is UTF-8 today and Latin-1 in old ones */
const words = (b: Bytes) => { try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { return latin(b); } };

const said = (s: string | undefined) => {
  // eslint-disable-next-line no-control-regex
  const t = (s ?? "").replace(/[\x00-\x1f]+/g, " ").trim();
  return !t || /^(0+|n\/?a|none|unknown|undef|-+|\?+|f{4,})$/i.test(t) ? "" : t;
};

/* ---------- EXIF ---------- */

interface Exif { [tag: string]: string | number | number[] | undefined }
interface ExifRead { main: Exif; photo: Exif; gps: Exif; thumb: Bytes | null }

function readExif(b: Bytes): ExifRead {
  const out: ExifRead = { main: {}, photo: {}, gps: {}, thumb: null };
  if (b.length < 14) return out;
  const v = view(b), le = b[0] === 0x49;
  if (v.getUint16(2, le) !== 42) return out;
  const size = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];
  const list = (at: number, into: Exif): number => {
    if (at < 8 || at + 2 > b.length) return 0;
    const n = v.getUint16(at, le);
    for (let i = 0; i < n; i++) {
      const e = at + 2 + i * 12;
      if (e + 12 > b.length) return 0;
      const type = v.getUint16(e + 2, le), count = v.getUint32(e + 4, le), len = (size[type] ?? 0) * count;
      const from = len > 4 ? v.getUint32(e + 8, le) : e + 8;
      if (!len || from + len > b.length || (count > 4096 && type !== 2)) continue;
      const tag = v.getUint16(e, le).toString(16);
      if (type === 2 || type === 1 && count > 4 || type === 7 && count > 4) { into[tag] = words(b.subarray(from, from + len)).replace(/\0[\s\S]*$/, ""); continue; }
      const one = (k: number) => {
        const p = from + k * size[type]!;
        if (type === 3) return v.getUint16(p, le);
        if (type === 4) return v.getUint32(p, le);
        if (type === 9) return v.getInt32(p, le);
        if (type === 5) return v.getUint32(p, le) / (v.getUint32(p + 4, le) || NaN);
        if (type === 10) return v.getInt32(p, le) / (v.getInt32(p + 4, le) || NaN);
        return b[p]!;
      };
      into[tag] = count === 1 ? one(0) : Array.from({ length: count }, (_, k) => one(k));
    }
    const next = at + 2 + n * 12;
    return next + 4 <= b.length ? v.getUint32(next, le) : 0;
  };
  const small: Exif = {};
  const next = list(v.getUint32(4, le), out.main);
  if (typeof out.main["8769"] === "number") list(out.main["8769"], out.photo);
  if (typeof out.main["8825"] === "number") list(out.main["8825"], out.gps);
  if (next) list(next, small);
  const at = small["201"], n = small["202"];
  if (typeof at === "number" && typeof n === "number" && at + n <= b.length && b[at] === 0xff && b[at + 1] === 0xd8) out.thumb = b.slice(at, at + n);
  return out;
}

const degrees = (value: Exif[string], ref: Exif[string]) => {
  if (!Array.isArray(value)) return NaN;
  const d = value[0]! + (value[1] || 0) / 60 + (value[2] || 0) / 3600;
  return /^[SW]/i.test(String(ref ?? "")) ? -d : d;
};

/** A new, short EXIF block with nothing but these */
function writeExif(turn: number, space: number, text: [number, string][]): Bytes | null {
  const main: [number, number, number, number | Bytes][] = [];
  for (const [tag, s] of text) if (s) { const t = join([enc(s), new Uint8Array(1)]); main.push([tag, 2, t.length, t]); }
  if (turn > 1 && turn < 9) main.push([0x112, 3, 1, turn]);
  if (space) main.push([0x8769, 4, 1, -1]);
  if (!main.length) return null;
  main.sort((a, b) => a[0] - b[0]);
  const head = 8 + 2 + main.length * 12 + 4, tail: Bytes[] = [];
  let at = head;
  const out = new Uint8Array(head), v = view(out);
  out.set([0x4d, 0x4d, 0, 42, 0, 0, 0, 8]);
  v.setUint16(8, main.length);
  main.forEach(([tag, type, count, value], i) => {
    const e = 10 + i * 12;
    v.setUint16(e, tag); v.setUint16(e + 2, type); v.setUint32(e + 4, count);
    if (value instanceof Uint8Array) {
      if (value.length <= 4) { out.set(value, e + 8); return; }
      const even = value.length % 2 ? join([value, new Uint8Array(1)]) : value;
      v.setUint32(e + 8, at); tail.push(even); at += even.length;
    } else if (value === -1) {
      const sub = new Uint8Array(18), w = view(sub);
      w.setUint16(0, 1); w.setUint16(2, 0xa001); w.setUint16(4, 3); w.setUint32(6, 1); w.setUint16(10, space);
      v.setUint32(e + 8, at); tail.push(sub); at += sub.length;
    } else v.setUint16(e + 8, value);
  });
  return join([out, ...tail]);
}

/* ---------- XMP ---------- */

const NS: Record<string, string> = {
  dc: "http://purl.org/dc/elements/1.1/", photoshop: "http://ns.adobe.com/photoshop/1.0/", xmpRights: "http://ns.adobe.com/xap/1.0/rights/",
  plus: "http://ns.useplus.org/ldf/xmp/1.0/", Iptc4xmpCore: "http://iptc.org/std/Iptc4xmpCore/1.0/xmlns/", Iptc4xmpExt: "http://iptc.org/std/Iptc4xmpExt/2008-02-29/",
};
const KEPT = ["dc:creator", "dc:rights", "dc:title", "dc:description", "dc:subject", "photoshop:Credit", "photoshop:Source", "photoshop:Headline",
  "xmpRights:Marked", "xmpRights:WebStatement", "xmpRights:UsageTerms", "xmpRights:Owner", "plus:Licensor",
  "Iptc4xmpCore:AltTextAccessibility", "Iptc4xmpCore:ExtDescrAccessibility", "Iptc4xmpExt:DigitalSourceType"];

const raw = (x: string, name: string) => x.match(new RegExp(`<${name}(?:\\s[^>]*)?>[\\s\\S]*?</${name}>`))?.[0] ?? x.match(new RegExp(`<${name}\\s[^>]*/>`))?.[0] ?? "";
const attr = (x: string, name: string) => x.match(new RegExp(`[\\s]${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`))?.slice(1).find((s) => s !== undefined) ?? "";
const plain = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([\da-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, "&");
/** The value or values of a property, whichever way it is written */
function prop(x: string, name: string): string {
  const e = raw(x, name);
  if (e) {
    const li = [...e.matchAll(/<rdf:li(?:\s[^>]*)?>([^<]*)<\/rdf:li>/g)].map((m) => plain(m[1]!).trim()).filter(Boolean);
    if (li.length) return li.join(", ");
    const res = attr(e, "rdf:resource");
    return res ? plain(res) : plain(e.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
  }
  return plain(attr(x, name)).trim();
}
/** 30,2.664N or 30,2,39.84N */
function xmpDegrees(s: string) {
  const m = s.match(/^(\d+),(\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?))?\s*([NSEW])$/i);
  if (!m) return NaN;
  const d = +m[1]! + +m[2]! / 60 + +(m[3] ?? 0) / 3600;
  return /[SW]/i.test(m[4]!) ? -d : d;
}

function writeXmp(x: string, ai: string): string {
  const inside: string[] = [], outside: string[] = [];
  for (const name of KEPT) {
    const e = raw(x, name);
    if (e) { inside.push(e); continue; }
    const a = x.match(new RegExp(`\\s${name}\\s*=\\s*("[^"]*"|'[^']*')`))?.[1];
    if (a && a.length > 2) outside.push(`${name}=${a}`);
  }
  if (ai && ![...inside, ...outside].some((s) => /DigitalSourceType/.test(s))) outside.push(`Iptc4xmpExt:DigitalSourceType="${ai}"`);
  if (!inside.length && !outside.length) return "";
  const used = Object.entries(NS).filter(([p]) => [...inside, ...outside].some((s) => s.includes(`${p}:`))).map(([p, u]) => ` xmlns:${p}="${u}"`).join("");
  return `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>\n<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about=""${used}${outside.map((s) => ` ${s}`).join("")}>${inside.join("")}</rdf:Description></rdf:RDF></x:xmpmeta>\n<?xpacket end="r"?>`;
}

/* ---------- IPTC ---------- */

const KEPT_IPTC = new Set([5, 25, 80, 105, 110, 115, 116, 120]);
interface Iptc { place: string; keeps: number[]; block: Bytes | null }
function readIptc(b: Bytes): Iptc {
  const out: Iptc = { place: "", keeps: [], block: null };
  const v = view(b);
  let at = 0;
  while (at + 12 <= b.length && starts(b, "8BIM", at)) {
    const id = v.getUint16(at + 4), label = b[at + 6]! + 1, start = at + 6 + label + (label % 2);
    if (start + 4 > b.length) break;
    const n = v.getUint32(start), data = b.subarray(start + 4, start + 4 + n);
    if (id === 0x404) {
      const stay: Bytes[] = [];
      let p = 0;
      while (p + 5 <= data.length && data[p] === 0x1c) {
        const rec = data[p + 1]!, set = data[p + 2]!, len = data[p + 3]! << 8 | data[p + 4]!;
        if (len & 0x8000 || p + 5 + len > data.length) break;
        const all = data.subarray(p, p + 5 + len);
        if (rec === 2 && set === 92) out.place = said(words(data.subarray(p + 5, p + 5 + len)));
        if (rec === 1 && set === 90) stay.unshift(all);
        if (rec === 2 && KEPT_IPTC.has(set) && len) { stay.push(all); out.keeps.push(set); }
        p += 5 + len;
      }
      if (out.keeps.length) {
        const body = join(stay), head = new Uint8Array(12);
        head.set(ascii("8BIM")); view(head).setUint16(4, 0x404); view(head).setUint32(8, body.length);
        out.block = join([head, body, new Uint8Array(body.length % 2)]);
      }
    }
    at = start + 4 + n + (n % 2);
  }
  return out;
}

/* ---------- the three kinds of file ---------- */

interface Found {
  format: Report["format"];
  width: number;
  height: number;
  exif: ExifRead;
  xmp: string;
  iptc: Iptc;
  prompt: string;
  ai: string;
  colour: boolean;
  video: number;
  /** puts the file together again around new details */
  build: (exif: Bytes | null, xmp: string, iptc: Bytes | null) => Bytes;
}
const NONE: ExifRead = { main: {}, photo: {}, gps: {}, thumb: null };
const NO_IPTC: Iptc = { place: "", keeps: [], block: null };
const AI = "http://cv.iptc.org/newscodes/digitalsourcetype/";
/** The mark "made by AI" when only the content credentials (C2PA) have it */
const credentials = (b: Bytes) => { const m = latin(b).match(/digitalsourcetype\/(trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia|algorithmicMedia)/); return m ? AI + m[1] : ""; };

function jpeg(b: Bytes): Found {
  const HEAD = "Exif\0\0", XMP = "http://ns.adobe.com/xap/1.0/\0", PS = "Photoshop 3.0\0";
  const keep: Bytes[] = [], f = { exif: NONE, xmp: "", iptc: NO_IPTC, ai: "", colour: false };
  let first: Bytes | null = null, at = 2, width = 0, height = 0, end = 0;
  while (at + 4 <= b.length) {
    if (b[at] !== 0xff) throw new Error("broken");
    const mark = b[at + 1]!;
    if (mark === 0xff) { at++; continue; }
    if (mark === 0xda) break;
    const n = b[at + 2]! << 8 | b[at + 3]!, all = b.subarray(at, at + 2 + n), data = all.subarray(4);
    if (n < 2 || at + 2 + n > b.length) throw new Error("broken");
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) { height = data[1]! << 8 | data[2]!; width = data[3]! << 8 | data[4]!; }
    if (mark === 0xe1 && starts(data, HEAD)) { if (f.exif === NONE) f.exif = readExif(data.slice(6)); }
    else if (mark === 0xe1 && starts(data, XMP)) f.xmp ||= utf8(data.subarray(XMP.length));
    else if (mark === 0xed && starts(data, PS)) { if (f.iptc === NO_IPTC) f.iptc = readIptc(data.slice(PS.length)); }
    else if (mark === 0xe0 && !first && starts(data, "JFIF")) first = all;
    else if (mark === 0xe2 && starts(data, "ICC_PROFILE")) { keep.push(all); f.colour = true; }
    else if (mark === 0xeb) f.ai ||= credentials(data);
    else if (mark === 0xee || mark < 0xe0 || mark > 0xef && mark !== 0xfe) keep.push(all);
    at += 2 + n;
  }
  if (b[at + 1] !== 0xda || !width) throw new Error("broken");
  // the picture ends at its own end mark; whatever hangs behind it is not the picture
  for (end = at + 2; end + 1 < b.length; end++) if (b[end] === 0xff && b[end + 1] === 0xd9) { end += 2; break; }
  const behind = b.subarray(end), body = b.subarray(at, end);
  let video = 0;
  for (let i = 4; i + 4 < behind.length; i++) if (behind[i] === 0x66 && starts(behind, "ftyp", i)) { video = behind.length - i + 4; break; }
  const seg = (mark: number, head: string, data: Bytes) => {
    const n = 2 + head.length + data.length;
    return n > 65535 ? [] : [new Uint8Array([0xff, mark, n >> 8, n & 255]), ascii(head), data];
  };
  return { format: "jpeg", width, height, ...f, prompt: "", video,
    build: (exif, xmp, iptc) => join([b.subarray(0, 2), ...(first ? [first] : []), ...(exif ? seg(0xe1, HEAD, exif) : []), ...(xmp ? seg(0xe1, XMP, enc(xmp)) : []), ...(iptc ? seg(0xed, PS, iptc) : []), ...keep, body]) };
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
const crc = (b: Bytes) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255]! ^ c >>> 8; return (c ^ 0xffffffff) >>> 0; };

async function inflate(b: Bytes): Promise<string> {
  if (typeof DecompressionStream === "undefined") return "";
  try { return words(new Uint8Array(await new Response(new Blob([b as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer())); } catch { return ""; }
}

async function png(b: Bytes): Promise<Found> {
  const v = view(b), keep: Bytes[] = [], f = { exif: NONE, xmp: "", ai: "", colour: false, prompt: "" };
  let at = 8, width = 0, height = 0;
  const text: [string, Bytes][] = [];
  while (at + 12 <= b.length) {
    const n = v.getUint32(at), kind = latin(b.subarray(at + 4, at + 8)), data = b.subarray(at + 8, at + 8 + n), all = b.subarray(at, at + 12 + n);
    if (at + 12 + n > b.length) throw new Error("broken");
    if (kind === "IHDR") { width = view(data).getUint32(0); height = view(data).getUint32(4); }
    if (kind === "eXIf") f.exif = readExif(data.slice());
    else if (kind === "caBX") f.ai ||= credentials(data);
    else if (kind === "tEXt" || kind === "zTXt" || kind === "iTXt") {
      const cut = data.indexOf(0), key = latin(data.subarray(0, Math.max(0, cut)));
      let value = "";
      if (kind === "tEXt") value = words(data.subarray(cut + 1));
      else if (kind === "zTXt") value = await inflate(data.slice(cut + 2));
      else {
        const p = data.indexOf(0, cut + 3), q = data.indexOf(0, p + 1);
        value = data[cut + 1] ? await inflate(data.slice(q + 1)) : utf8(data.subarray(q + 1));
      }
      if (key === "XML:com.adobe.xmp") f.xmp = value;
      else if (/^(parameters|prompt|workflow)$/i.test(key)) f.prompt ||= said(value);
      else if (/^(Title|Author|Description|Copyright)$/.test(key) && said(value)) text.push([key, all]);
    } else if (kind !== "tIME") { keep.push(all); if (kind === "iCCP") f.colour = true; }
    at += 12 + n;
    if (kind === "IEND") break;
  }
  if (!width) throw new Error("broken");
  const chunk = (kind: string, data: Bytes) => {
    const body = join([ascii(kind), data]), out = new Uint8Array(body.length + 8), w = view(out);
    w.setUint32(0, data.length); out.set(body, 4); w.setUint32(body.length + 4, crc(body));
    return out;
  };
  const credit: Record<string, number> = { Copyright: 116, Author: 80, Title: 5, Description: 120 };
  return { format: "png", width, height, ...f, iptc: { place: "", keeps: text.map(([k]) => credit[k]!), block: null }, video: 0,
    build: (exif, xmp) => join([b.subarray(0, 8), keep[0]!, ...(exif ? [chunk("eXIf", exif)] : []), ...(xmp ? [chunk("iTXt", join([ascii("XML:com.adobe.xmp\0\0\0\0\0"), enc(xmp)]))] : []), ...text.map(([, all]) => all), ...keep.slice(1)]) };
}

function webp(b: Bytes): Found {
  const v = view(b), keep: [string, Bytes][] = [], f = { exif: NONE, xmp: "", ai: "", colour: false };
  let at = 12, width = 0, height = 0;
  while (at + 8 <= b.length) {
    const kind = latin(b.subarray(at, at + 4)), n = v.getUint32(at + 4, true), data = b.subarray(at + 8, at + 8 + n), all = b.subarray(at, at + 8 + n + n % 2);
    if (at + 8 + n > b.length) break;
    if (kind === "VP8X") { width = 1 + (data[4]! | data[5]! << 8 | data[6]! << 16); height = 1 + (data[7]! | data[8]! << 8 | data[9]! << 16); }
    else if (kind === "VP8 " && !width) { width = (data[6]! | data[7]! << 8) & 0x3fff; height = (data[8]! | data[9]! << 8) & 0x3fff; }
    else if (kind === "VP8L" && !width) { const x = view(data).getUint32(1, true); width = 1 + (x & 0x3fff); height = 1 + (x >> 14 & 0x3fff); }
    if (kind === "EXIF") f.exif = readExif(starts(data, "Exif\0\0") ? data.slice(6) : data.slice());
    else if (kind === "XMP ") f.xmp = utf8(data);
    else if (kind === "C2PA") f.ai ||= credentials(data);
    else { keep.push([kind, all]); if (kind === "ICCP") f.colour = true; }
    at += 8 + n + n % 2;
  }
  if (!width) throw new Error("broken");
  const chunk = (kind: string, data: Bytes) => { const head = new Uint8Array(8); head.set(ascii(kind)); view(head).setUint32(4, data.length, true); return join([head, data, new Uint8Array(data.length % 2)]); };
  return { format: "webp", width, height, ...f, iptc: NO_IPTC, prompt: "", video: 0,
    build: (exif, xmp) => {
      const parts = keep.map(([kind, all]) => {
        if (kind !== "VP8X") return all;
        const x = all.slice();
        x[8] = x[8]! & ~0x0c | (exif ? 8 : 0) | (xmp ? 4 : 0);
        return x;
      });
      if ((exif || xmp) && keep[0]?.[0] === "VP8X") { if (exif) parts.push(chunk("EXIF", exif)); if (xmp) parts.push(chunk("XMP ", enc(xmp))); }
      const body = join([ascii("WEBP"), ...parts]), head = new Uint8Array(8);
      head.set(ascii("RIFF")); view(head).setUint32(4, body.length, true);
      return join([head, body]);
    } };
}

async function open(b: Bytes): Promise<Found> {
  if (b[0] === 0xff && b[1] === 0xd8) return jpeg(b);
  if (starts(b, "\x89PNG\r\n\x1a\n")) return png(b);
  if (starts(b, "RIFF") && starts(b, "WEBP", 8)) return webp(b);
  throw new Error(starts(b, "ftyp", 4) && /^(hei|hev|mif|msf|avi)/.test(latin(b.subarray(8, 11))) ? "heic" : "kind");
}

function report(f: Found): Report {
  const { main, photo, gps, thumb } = f.exif, x = f.xmp, tells: Tell[] = [];
  const s = (v: Exif[string]) => said(v === undefined ? "" : String(v));

  let lat = degrees(gps["2"], gps["1"]), lon = degrees(gps["4"], gps["3"]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) { lat = xmpDegrees(prop(x, "exif:GPSLatitude")); lon = xmpDegrees(prop(x, "exif:GPSLongitude")); }
  if (Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) tells.push({ kind: "place", lat, lon });
  const address = f.iptc.place || said(prop(x, "Iptc4xmpCore:Location"));
  if (address) tells.push({ kind: "address", text: address });

  const time = s(photo["9003"]) || said(prop(x, "exif:DateTimeOriginal"));
  const maker = s(main["10f"]), model = s(main["110"]) || s(main["13c"]);
  const device = model && maker && !model.toLowerCase().includes(maker.toLowerCase().split(" ")[0]!) ? `${maker} ${model}` : model;
  if (device && time && !/^0000/.test(time)) tells.push({ kind: "device", text: device, time: time.replace(/^(\d{4})[:-](\d\d)[:-](\d\d)[T ](\d\d:\d\d(?::\d\d)?).*$/, "$1-$2-$3 $4") });
  const serial = s(photo["a431"]) || said(prop(x, "aux:SerialNumber")) || said(prop(x, "exifEX:BodySerialNumber")) || s(photo["a435"]) || said(prop(x, "aux:LensSerialNumber"));
  if (serial) tells.push({ kind: "serial", text: serial });
  const owner = s(photo["a430"]) || said(prop(x, "aux:OwnerName")) || said(prop(x, "exifEX:CameraOwnerName"));
  if (owner) tells.push({ kind: "owner", text: owner });
  const names = [...x.matchAll(/mwg-rs:Name(?:="([^"]*)"|>([^<]*)<)|MPReg:PersonDisplayName(?:="([^"]*)"|>([^<]*)<)/g)].map((m) => said(plain(m[1] ?? m[2] ?? m[3] ?? m[4] ?? "")));
  const people = [...new Set([...names, said(prop(x, "Iptc4xmpExt:PersonInImage"))])].filter(Boolean).join(", ");
  if (people) tells.push({ kind: "people", text: people });
  const was = [Number(photo["a002"]), Number(photo["a003"])];
  const ratio = (w: number, h: number) => (w > h ? w / h : h / w);
  const cropped = !!thumb && was[0]! > 0 && was[1]! > 0 && Math.abs(ratio(f.width, f.height) / ratio(was[0]!, was[1]!) - 1) > 0.03;
  if (cropped) tells.push({ kind: "thumb" });
  if (f.video || /GCamera:(MotionPhoto|MicroVideo)(="1"|>1<)/.test(x)) tells.push({ kind: "video", bytes: f.video });
  const folder = x.match(/["'>]\s*((?:[A-Za-z]:[\\/]|file:\/\/|\/Users\/|\/home\/)[^"'<>|\r\n]{3,200})/)?.[1];
  if (folder) tells.push({ kind: "folder", text: plain(folder).trim() });
  if (f.prompt) tells.push({ kind: "prompt", text: f.prompt });

  const keeps: Keep[] = [], has = (...n: string[]) => n.some((p) => said(prop(x, p))), iptc = (...n: number[]) => n.some((k) => f.iptc.keeps.includes(k));
  if (s(main["8298"]) || has("dc:rights") || iptc(116)) keeps.push("copyright");
  if (s(main["13b"]) || has("dc:creator") || iptc(80)) keeps.push("creator");
  if (has("photoshop:Credit", "photoshop:Source") || iptc(110, 115)) keeps.push("credit");
  if (has("xmpRights:WebStatement", "xmpRights:UsageTerms", "plus:Licensor")) keeps.push("licence");
  if (s(main["10e"]) || has("dc:title", "dc:description", "dc:subject", "photoshop:Headline", "Iptc4xmpCore:AltTextAccessibility", "Iptc4xmpCore:ExtDescrAccessibility") || iptc(5, 25, 105, 120)) keeps.push("text");
  if (/algorithmicMedia/i.test(prop(x, "Iptc4xmpExt:DigitalSourceType") || f.ai)) keeps.push("ai");
  if (f.colour) keeps.push("colour");
  if (Number(main["112"]) > 1) keeps.push("turn");
  return { format: f.format, width: f.width, height: f.height, tells, keeps, thumb: cropped ? thumb : null };
}

export async function readPhoto(b: Bytes): Promise<Report> { return report(await open(b)); }

/** The same picture without the private part. Copyright, credit, licence, texts, the AI mark, colours and direction stay. */
export async function cleanPhoto(b: Bytes): Promise<Bytes> {
  const f = await open(b), { main, photo } = f.exif, s = (k: string) => said(main[k] === undefined ? "" : String(main[k]));
  const exif = writeExif(Number(main["112"]) || 1, Number(photo["a001"]) || 0, [[0x8298, s("8298")], [0x13b, s("13b")], [0x10e, s("10e")]]);
  return f.build(exif, writeXmp(f.xmp, f.ai), f.iptc.block);
}
