export const ALGOS = [
    "md5",
    "sha1",
    "sha256",
    "sha384",
    "sha512"
];
export const NAMES = {
    md5: "MD5",
    sha1: "SHA-1",
    sha256: "SHA-256",
    sha384: "SHA-384",
    sha512: "SHA-512"
};
const K = Array.from({
    length: 64
}, (_, i)=>Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0);
const S = [
    7,
    12,
    17,
    22,
    5,
    9,
    14,
    20,
    4,
    11,
    16,
    23,
    6,
    10,
    15,
    21
];
export class Md5 {
    a = 0x67452301;
    b = 0xefcdab89 | 0;
    c = 0x98badcfe | 0;
    d = 0x10325476;
    rest = new Uint8Array(64);
    held = 0;
    length = 0;
    block(m, at) {
        let { a, b, c, d } = this;
        for(let i = 0; i < 64; i++){
            const part = i >> 4;
            let f, g;
            if (part === 0) {
                f = b & c | ~b & d;
                g = i;
            } else if (part === 1) {
                f = d & b | ~d & c;
                g = 5 * i + 1 & 15;
            } else if (part === 2) {
                f = b ^ c ^ d;
                g = 3 * i + 5 & 15;
            } else {
                f = c ^ (b | ~d);
                g = 7 * i & 15;
            }
            const x = a + f + K[i] + m.getInt32(at + g * 4, true) | 0, s = S[part * 4 + (i & 3)];
            a = d;
            d = c;
            c = b;
            b = b + (x << s | x >>> 32 - s) | 0;
        }
        this.a = this.a + a | 0;
        this.b = this.b + b | 0;
        this.c = this.c + c | 0;
        this.d = this.d + d | 0;
    }
    add(data) {
        this.length += data.length;
        let at = 0;
        if (this.held) {
            const take = Math.min(64 - this.held, data.length);
            this.rest.set(data.subarray(0, take), this.held);
            this.held += take;
            at = take;
            if (this.held < 64) return this;
            this.block(new DataView(this.rest.buffer), 0);
            this.held = 0;
        }
        const view = new DataView(data.buffer, data.byteOffset, data.length);
        for(; at + 64 <= data.length; at += 64)this.block(view, at);
        if (at < data.length) {
            this.rest.set(data.subarray(at));
            this.held = data.length - at;
        }
        return this;
    }
    end() {
        const bits = this.length * 8, tail = new Uint8Array(this.held < 56 ? 64 - this.held : 128 - this.held), view = new DataView(tail.buffer);
        tail[0] = 0x80;
        view.setUint32(tail.length - 8, bits >>> 0, true);
        view.setUint32(tail.length - 4, Math.floor(bits / 2 ** 32), true);
        this.add(tail);
        const out = new DataView(new ArrayBuffer(16));
        [
            this.a,
            this.b,
            this.c,
            this.d
        ].forEach((v, i)=>out.setInt32(i * 4, v, true));
        return new Uint8Array(out.buffer);
    }
}
const breathe = ()=>new Promise((done)=>setTimeout(done));
export async function md5(data, key, busy = ()=>{}, go = ()=>true) {
    let outer = null;
    const h = new Md5();
    if (key) {
        const k = new Uint8Array(64);
        k.set(key.length > 64 ? new Md5().add(key).end() : key);
        h.add(k.map((v)=>v ^ 0x36));
        outer = k.map((v)=>v ^ 0x5c);
    }
    const step = 1 << 22;
    for(let at = 0; at < data.length; at += step){
        h.add(data.subarray(at, at + step));
        if (data.length > step) {
            busy(Math.min(1, (at + step) / data.length));
            await breathe();
            if (!go()) return null;
        }
    }
    const inner = h.end();
    return outer ? new Md5().add(outer).add(inner).end() : inner;
}
export async function digest(algo, data, key, busy, go) {
    if (algo === "md5") return md5(data, key?.length ? key : undefined, busy, go);
    const hash = NAMES[algo];
    if (!key?.length) return new Uint8Array(await crypto.subtle.digest(hash, data));
    const k = await crypto.subtle.importKey("raw", key, {
        name: "HMAC",
        hash
    }, false, [
        "sign"
    ]);
    return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}
export const hex = (b)=>Array.from(b, (v)=>v.toString(16).padStart(2, "0")).join("");
export const base64 = (b)=>btoa(String.fromCharCode(...b));
export function given(text) {
    const t = text.trim(), sri = t.match(/^sha(?:1|256|384|512)-([A-Za-z0-9+/]{27,86})={0,2}$/i);
    if (sri) return {
        base64: sri[1]
    };
    const found = t.match(/\b[0-9a-f]{32,128}\b/i);
    if (found && [
        32,
        40,
        64,
        96,
        128
    ].includes(found[0].length)) return {
        hex: found[0].toLowerCase()
    };
    const groups = t.match(/(?:^|[:=]\s*)((?:[0-9a-f]{2,8}[\s:-]+){3,}[0-9a-f]{2,8})$/i);
    const pairs = (groups?.[1] ?? t).replace(/[\s:-]/g, "");
    if (/^[0-9a-f]+$/i.test(pairs) && [
        32,
        40,
        64,
        96,
        128
    ].includes(pairs.length)) return {
        hex: pairs.toLowerCase()
    };
    if (/^[0-9a-f]+$/i.test(pairs)) return null;
    return /^[A-Za-z0-9+/]{22,88}={0,2}$/.test(t) ? {
        base64: t.replace(/=+$/, "")
    } : null;
}
