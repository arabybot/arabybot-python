import { BCRYPT_BYTES, bcrypt, fromB64 } from "./htpasswd.mjs";
import { Md5, base64, hex } from "./hash.mjs";
const enc = new TextEncoder();
const ITOA = "./0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
export const phpTrim = (s)=>s.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, "");
const join = (a, b)=>{
    const o = new Uint8Array(a.length + b.length);
    o.set(a);
    o.set(b, a.length);
    return o;
};
export async function preHash(password) {
    const key = await crypto.subtle.importKey("raw", enc.encode("wp-sha384"), {
        name: "HMAC",
        hash: "SHA-384"
    }, false, [
        "sign"
    ]);
    return base64(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(phpTrim(password)))));
}
export function phpass(password, setting) {
    const rounds = ITOA.indexOf(setting[3]), salt = setting.slice(4, 12);
    if (!/^\$[PH]\$/.test(setting) || rounds < 7 || rounds > 30 || salt.length < 8) return null;
    const pw = enc.encode(password);
    let sum = new Md5().add(join(enc.encode(salt), pw)).end();
    for(let n = 2 ** rounds; n; n--)sum = new Md5().add(join(sum, pw)).end();
    let out = setting.slice(0, 12);
    for(let i = 0; i < 16; i += 3){
        let v = sum[i] | (sum[i + 1] ?? 0) << 8 | (sum[i + 2] ?? 0) << 16;
        for(let k = i === 15 ? 2 : 4; k; k--){
            out += ITOA[v & 63];
            v >>= 6;
        }
    }
    return out;
}
export async function make(kind, password, go) {
    const random = crypto.getRandomValues(new Uint8Array(16));
    if (kind === "md5") return hex(new Md5().add(enc.encode(phpTrim(password))).end());
    if (kind === "phpass" || kind === "phpbb") {
        const salt = Array.from(random.subarray(0, 8), (b)=>ITOA[b & 63]).join("");
        return phpass(kind === "phpass" ? phpTrim(password) : password, (kind === "phpass" ? "$P$B" : "$H$B") + salt);
    }
    const made = await bcrypt(kind === "wp" ? await preHash(password) : password, 10, random, go);
    return made && (kind === "wp" ? "$wp" + made : made);
}
export function read(text) {
    const hash = text.trim().replace(/^['"`]|['"`;,]+$/g, "");
    let m = hash.match(/^(\$wp)?\$2[abxy]\$(\d\d)\$[./A-Za-z0-9]{53}$/);
    if (m && +m[2] >= 4 && +m[2] <= 31) return {
        kind: m[1] ? "wp" : "bcrypt",
        cost: +m[2],
        hash
    };
    if (m = hash.match(/^\$([PH])\$([./0-9A-Za-z])[./0-9A-Za-z]{30}$/)) {
        const r = ITOA.indexOf(m[2]);
        return r < 7 || r > 30 ? null : {
            kind: m[1] === "P" ? "phpass" : "phpbb",
            rounds: 2 ** r,
            hash
        };
    }
    return /^[0-9a-f]{32}$/i.test(hash) ? {
        kind: "md5",
        hash
    } : null;
}
export async function fits(f, password, go) {
    if (f.kind === "md5" || f.kind === "phpass") password = phpTrim(password);
    if (f.kind === "md5") return hex(new Md5().add(enc.encode(password)).end()) === f.hash.toLowerCase();
    if (f.kind === "phpass" || f.kind === "phpbb") return f.rounds > 2 ** 18 ? null : phpass(password, f.hash) === f.hash;
    if (f.cost > 14) return null;
    const h = f.kind === "wp" ? f.hash.slice(3) : f.hash;
    const made = await bcrypt(f.kind === "wp" ? await preHash(password) : password, f.cost, fromB64(h.slice(7, 29), 16), go);
    return made === null ? null : made.slice(-31) === h.slice(-31);
}
export const tooLong = (kind, password)=>kind === "bcrypt" && enc.encode(password).length > BCRYPT_BYTES;
