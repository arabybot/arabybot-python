import { Md5, base64 } from "./hash.mjs";
const enc = new TextEncoder();
const join = (...parts)=>{
    const out = new Uint8Array(parts.reduce((n, p)=>n + p.length, 0));
    let at = 0;
    for (const p of parts){
        out.set(p, at);
        at += p.length;
    }
    return out;
};
const same = (a, b)=>{
    let d = a.length ^ b.length;
    for(let i = 0; i < a.length; i++)d |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return d === 0;
};
const ABC = "./ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
export function toB64(b, chars) {
    let out = "";
    for(let i = 0; out.length < chars; i += 3){
        const n = b[i] << 16 | (b[i + 1] ?? 0) << 8 | (b[i + 2] ?? 0);
        out += ABC[n >> 18 & 63] + ABC[n >> 12 & 63] + ABC[n >> 6 & 63] + ABC[n & 63];
    }
    return out.slice(0, chars);
}
export function fromB64(s, bytes) {
    const out = [];
    for(let i = 0; out.length < bytes; i += 4){
        const n = [
            0,
            1,
            2,
            3
        ].reduce((v, j)=>v << 6 | Math.max(0, ABC.indexOf(s[i + j] ?? ".")), 0);
        out.push(n >> 16 & 255, n >> 8 & 255, n & 255);
    }
    return Uint8Array.from(out.slice(0, bytes));
}
let start = null;
function pi() {
    if (start) return start;
    const count = 18 + 1024, one = 1n << BigInt(count * 32 + 64);
    const arctan = (x)=>{
        const x2 = x * x;
        let term = one / x, sum = term, minus = true;
        for(let n = 3n; term > 0n; n += 2n, minus = !minus){
            term /= x2;
            sum += minus ? -(term / n) : term / n;
        }
        return sum;
    };
    const digits = (16n * arctan(5n) - 4n * arctan(239n) - 3n * one >> 64n).toString(16).padStart(count * 8, "0");
    const all = Int32Array.from({
        length: count
    }, (_, i)=>parseInt(digits.slice(i * 8, i * 8 + 8), 16) | 0);
    return start = {
        P: all.slice(0, 18),
        S: all.slice(18)
    };
}
function cipher(P, S, lr) {
    let l = lr[0], r = lr[1];
    for(let i = 0; i < 16; i += 2){
        l ^= P[i];
        r ^= ((S[l >>> 24] + S[256 | l >>> 16 & 255] ^ S[512 | l >>> 8 & 255]) + S[768 | l & 255] | 0) ^ P[i + 1];
        l ^= (S[r >>> 24] + S[256 | r >>> 16 & 255] ^ S[512 | r >>> 8 & 255]) + S[768 | r & 255] | 0;
    }
    lr[0] = r ^ P[17];
    lr[1] = l ^ P[16];
}
const words = (b, n)=>Int32Array.from({
        length: n
    }, (_, i)=>[
            0,
            1,
            2,
            3
        ].reduce((v, j)=>v << 8 | b[(i * 4 + j) % b.length], 0));
function expand(P, S, key, salt) {
    const lr = new Int32Array(2);
    let at = 0;
    for(let i = 0; i < 18; i++)P[i] ^= key[i];
    const step = ()=>{
        if (salt) {
            lr[0] ^= salt[at];
            lr[1] ^= salt[at + 1];
            at ^= 2;
        }
        cipher(P, S, lr);
    };
    for(let i = 0; i < 18; i += 2){
        step();
        P[i] = lr[0];
        P[i + 1] = lr[1];
    }
    for(let i = 0; i < 1024; i += 2){
        step();
        S[i] = lr[0];
        S[i + 1] = lr[1];
    }
}
export const BCRYPT_BYTES = 72;
export async function bcrypt(password, cost, salt, go = ()=>true) {
    const from = pi(), P = from.P.slice(), S = from.S.slice();
    const key = words(join(enc.encode(password), Uint8Array.of(0)).slice(0, BCRYPT_BYTES), 18), four = words(salt, 4), round = words(salt, 18);
    expand(P, S, key, four);
    let last = performance.now();
    for(let i = 0, n = 2 ** cost; i < n; i++){
        expand(P, S, key, null);
        expand(P, S, round, null);
        if ((i & 7) === 7 && performance.now() - last > 14) {
            await new Promise((done)=>setTimeout(done));
            if (!go()) return null;
            last = performance.now();
        }
    }
    const text = words(enc.encode("OrpheanBeholderScryDoubt"), 6), out = new DataView(new ArrayBuffer(24)), lr = new Int32Array(2);
    for(let i = 0; i < 6; i += 2){
        lr[0] = text[i];
        lr[1] = text[i + 1];
        for(let j = 0; j < 64; j++)cipher(P, S, lr);
        out.setInt32(i * 4, lr[0]);
        out.setInt32(i * 4 + 4, lr[1]);
    }
    return `$2y$${String(cost).padStart(2, "0")}$${toB64(salt, 22)}${toB64(new Uint8Array(out.buffer).subarray(0, 23), 31)}`;
}
const ITOA = "./0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
export function apr1(password, salt, magic = "$apr1$") {
    const pw = enc.encode(password), st = enc.encode(salt), md5 = (...p)=>new Md5().add(join(...p)).end();
    let sum = md5(pw, st, pw);
    const first = [
        pw,
        enc.encode(magic),
        st
    ];
    for(let n = pw.length; n > 0; n -= 16)first.push(sum.subarray(0, Math.min(16, n)));
    for(let n = pw.length; n; n >>= 1)first.push(n & 1 ? Uint8Array.of(0) : pw.subarray(0, 1));
    sum = md5(...first);
    for(let i = 0; i < 1000; i++)sum = md5(...[
        i & 1 ? pw : sum,
        ...i % 3 ? [
            st
        ] : [],
        ...i % 7 ? [
            pw
        ] : [],
        i & 1 ? sum : pw
    ]);
    const put = (v, n)=>{
        let s = "";
        while(n--){
            s += ITOA[v & 63];
            v >>= 6;
        }
        return s;
    };
    const order = [
        [
            0,
            6,
            12
        ],
        [
            1,
            7,
            13
        ],
        [
            2,
            8,
            14
        ],
        [
            3,
            9,
            15
        ],
        [
            4,
            10,
            5
        ]
    ];
    return `${magic}${salt}$${order.map(([a, b, c])=>put(sum[a] << 16 | sum[b] << 8 | sum[c], 4)).join("")}${put(sum[11], 2)}`;
}
export const saltText = (random)=>Array.from(random.subarray(0, 8), (b)=>ITOA[b & 63]).join("");
export async function sha1(password) {
    return `{SHA}${base64(new Uint8Array(await crypto.subtle.digest("SHA-1", enc.encode(password))))}`;
}
export async function make(way, password, cost, go) {
    const random = crypto.getRandomValues(new Uint8Array(16));
    return way === "bcrypt" ? bcrypt(password, cost, random, go) : way === "apr1" ? apr1(password, saltText(random)) : sha1(password);
}
export function readLine(text) {
    const m = text.trim().replace(/\$\$/g, "$").match(/^(?:([^:]*):)?(\S+)$/);
    if (!m) return null;
    const user = m[1] ?? "", v = m[2];
    let g = v.match(/^(\$2[abxy]\$)(\d\d)\$([./A-Za-z0-9]{22})([./A-Za-z0-9]{31})$/);
    if (g && +g[2] >= 4 && +g[2] <= 31) return {
        user,
        way: "bcrypt",
        mark: g[1],
        cost: +g[2],
        salt: g[3],
        hash: g[4]
    };
    if (g = v.match(/^(\$apr1\$|\$1\$)([^$]{1,8})\$([./A-Za-z0-9]{22})$/)) return {
        user,
        way: "apr1",
        mark: g[1],
        salt: g[2],
        hash: g[3]
    };
    if (g = v.match(/^(\{SHA\})([A-Za-z0-9+/]{27}=)$/)) return {
        user,
        way: "sha",
        mark: g[1],
        hash: g[2]
    };
    if (g = v.match(/^(\$[56]\$)(.+)$/)) return {
        user,
        way: "crypt",
        mark: g[1],
        hash: g[2]
    };
    if (/^[./A-Za-z0-9]{13}$/.test(v)) return {
        user,
        way: "crypt",
        mark: "",
        hash: v
    };
    return null;
}
export async function fits(line, password, go) {
    if (line.way === "sha") return same(await sha1(password), line.mark + line.hash);
    if (line.way === "apr1") return same(apr1(password, line.salt, line.mark), `${line.mark}${line.salt}$${line.hash}`);
    if (line.way !== "bcrypt" || line.cost > 14) return null;
    const made = await bcrypt(password, line.cost, fromB64(line.salt, 16), go);
    return made === null ? null : same(made.slice(-31), line.hash);
}
