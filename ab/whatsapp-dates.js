/*! Dates for photos and videos saved from WhatsApp. (c) 2026 ArabyBot, MIT. https://arabybot.com/tools/whatsapp-photo-dates
 * Everything happens in the browser: the date is read from the file name (or from the exported chat) and written into the
 * file. The picture is not compressed again. The same rules as whatsapp.config for ExifTool. */
(function (root) {
  'use strict';

  // Umm al-Qura calendar: the day of 1 Muharram 1430, counted from 1 January 1970, and the months of 30 days up to 1480
  var FIRST = 14242;
  var MONTHS = ('655 6a9 754 b6a 56c aad 555 b29 b92 ba9 5d4 ada 55a aab 595 749 764 baa 5b5 2b6 a56 e4d b25 b52 b6a 5ad ' +
    '2ae 92f 497 64b 6a5 6ac ad6 55d 49d a4d d16 d95 5aa 5b5 2da 95b 4ad 595 6ca 6e4 aea 4f5 2b6 956 aaa').split(' ').map(function (x) { return parseInt(x, 16); });
  var DAY = 86400000;
  var HALF = '(?:[\\s_-]*([AaPp])\\.?\\s?[Mm](?![A-Za-z])|[\\s_-]*([\\u0635\\u0645])(?![\\u0600-\\u06ff]))?';
  var LONG = new RegExp('(?:^|\\D)(\\d{4})[-_. ](\\d\\d?)[-_. ](\\d\\d?)(?!\\d)(?:\\D{1,16}?(\\d\\d?)[-_.: ](\\d\\d)[-_.: ](\\d\\d)(?!\\d)' + HALF + ')?');
  var LINE = new RegExp('^\\s*\\[?(\\d{1,4})[\\/.\\-](\\d{1,2})[\\/.\\-](\\d{1,4})\\D{1,4}?(\\d{1,2}):(\\d\\d)(?::(\\d\\d))?' + HALF);

  /** Without the direction marks WhatsApp adds, and with the digits 0 to 9 */
  function plain(s) {
    return s.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\u061c\ufeff]/g, '').replace(/[\u202f\u00a0]/g, ' ')
      .replace(/[\u0660-\u0669]/g, function (c) { return c.charCodeAt(0) - 0x660; })
      .replace(/[\u06f0-\u06f9]/g, function (c) { return c.charCodeAt(0) - 0x6f0; });
  }

  function gregorian(y, m, d) {
    var t = Date.UTC(y, m - 1, d), x = new Date(t);
    return x.getUTCFullYear() === y && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? t / DAY : null;
  }

  function hijri(y, m, d) {
    var year = y - 1430, n = FIRST;
    if (year < 0 || year >= MONTHS.length || m < 1 || m > 12 || d < 1) return null;
    for (var i = 0; i <= year; i++) {
      for (var k = 1; k <= 12; k++) {
        var long = 29 + ((MONTHS[i] >> (12 - k)) & 1);
        if (i === year && k === m) return d > long ? null : n + d - 1;
        n += long;
      }
    }
    return null;
  }

  /** Whichever calendar the year belongs to. WhatsApp began in 2009. */
  function anyDay(y, m, d) {
    y = +y; m = +m; d = +d;
    if (y >= 1430 && y <= 1480) return hijri(y, m, d);
    return y >= 2009 && y <= 2099 ? gregorian(y, m, d) : null;
  }

  function seconds(h, m, s, half) {
    h = +h; m = +m; s = +(s || 0);
    if (half) {
      if (h < 1 || h > 12) return null;
      h = h % 12 + (/^[Pp\u0645]/.test(half) ? 12 : 0);
    }
    return h > 23 || m > 59 || s > 59 ? null : h * 3600 + m * 60 + s;
  }

  /** What a file name says: {day, secs (null if it has none), n (the number after WA)}, or null */
  function name(file) {
    var s = plain(file), m, day, secs;
    if ((m = s.match(/(?:^|[^A-Za-z0-9])[A-Z]{3}-(\d{4})(\d\d)(\d\d)-WA(\d+)/i))) {
      day = anyDay(m[1], m[2], m[3]);
      return day === null ? null : { day: day, secs: null, n: +m[4] };
    }
    if ((m = s.match(/(?:^|\D)\d{6,8}-[A-Z]+(?:_[A-Z]+)*-(\d{4})-(\d\d)-(\d\d)-(\d\d)-(\d\d)-(\d\d)(?!\d)/i))) {
      day = anyDay(m[1], m[2], m[3]); secs = seconds(m[4], m[5], m[6]);
      return day === null || secs === null ? null : { day: day, secs: secs, n: 0 };
    }
    if (!/whats[\W_]?app|\u0648\u0627\u062a\u0633\s?\u0627\u0628/i.test(s) || !(m = s.match(LONG))) return null;
    day = anyDay(m[1], m[2], m[3]);
    if (day === null) return null;
    return { day: day, secs: m[4] === undefined ? null : seconds(m[4], m[5], m[6], m[7] || m[8]), n: 0 };
  }

  /** The files an exported chat names: {"img-….jpg": [{secs, ways}]} */
  function chat(text, into) {
    var found = into || {}, last = '', same = 0;
    text.split(/\r?\n/).forEach(function (raw) {
      if (!/WA/i.test(raw)) return;
      var line = plain(raw), f = line.match(/([A-Z]{3}-\d{8}-WA\d+\.\w{2,5})/i), m = f && line.match(LINE);
      if (!m) return;
      var secs = seconds(m[4], m[5], m[6], m[7] || m[8]);
      if (secs === null) return;
      var minute = [m[1], m[2], m[3], secs].join('/');
      same = minute === last ? same + 1 : 0;
      last = minute;
      if (m[6] === undefined) secs += Math.min(same, 59);
      var c = +m[3] < 100 ? +m[3] + 2000 : +m[3];
      var key = f[1].toLowerCase();
      if (!found[key]) found[key] = { secs: secs, ways: +m[1] > 31 ? [[m[1], m[2], m[3]]] : [[c, m[2], m[1]], [c, m[1], m[2]]] };
    });
    return found;
  }

  /** Everything together: {day, secs, from: 'name' | 'day' | 'chat'}, or null */
  function find(file, chats) {
    var x = name(file);
    if (!x) return null;
    if (x.secs !== null) return { day: x.day, secs: x.secs, from: 'name' };
    var f = chats && plain(file).match(/([A-Z]{3}-\d{8}-WA\d+)[^.]*(\.\w{2,5})$/i), e = f && chats[(f[1] + f[2]).toLowerCase()];
    if (e) {
      for (var i = 0; i < e.ways.length; i++) {
        var n = anyDay(e.ways[i][0], e.ways[i][1], e.ways[i][2]);
        if (n !== null && Math.abs(n - x.day) <= 1) return { day: n, secs: e.secs, from: 'chat' };
      }
    }
    return { day: x.day, secs: 43200 + Math.min(x.n, 43199), from: 'day' };
  }

  function two(n) { return (n < 10 ? '0' : '') + n; }
  function parts(x) {
    var d = new Date(x.day * DAY);
    return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), Math.floor(x.secs / 3600), Math.floor(x.secs / 60) % 60, x.secs % 60];
  }
  /** 2026:12:27 14:05:33, as photos write it */
  function exif(x) {
    var p = parts(x);
    return p[0] + ':' + two(p[1]) + ':' + two(p[2]) + ' ' + two(p[3]) + ':' + two(p[4]) + ':' + two(p[5]);
  }
  /** The moment, taken as a time of this computer's own time zone */
  function moment(x) {
    var p = parts(x);
    return new Date(p[0], p[1] - 1, p[2], p[3], p[4], p[5]);
  }

  function join(list) {
    var n = 0, at = 0, out;
    list.forEach(function (b) { n += b.length; });
    out = new Uint8Array(n);
    list.forEach(function (b) { out.set(b, at); at += b.length; });
    return out;
  }
  function ascii(s) {
    var b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }

  var HEAD = ascii('Exif\0\0');

  /** The block of details with the date added. What was there keeps its place; only new lists are put behind it. */
  function dated(old, when) {
    var tiff = old || new Uint8Array([0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0]);
    var le = tiff[0] === 0x49, v = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
    if ((tiff[0] !== 0x49 && tiff[0] !== 0x4d) || tiff[0] !== tiff[1] || v.getUint16(2, le) !== 42) throw new Error('exif');
    function list(at) {
      var n = v.getUint16(at, le), out = [];
      if (at + 2 + n * 12 + 4 > tiff.length) throw new Error('exif');
      for (var i = 0; i < n; i++) out.push({ tag: v.getUint16(at + 2 + i * 12, le), raw: tiff.slice(at + 2 + i * 12, at + 14 + i * 12), at: at + 2 + i * 12 });
      return { list: out, next: v.getUint32(at + 2 + n * 12, le) };
    }
    var top = list(v.getUint32(4, le));
    var link = top.list.filter(function (e) { return e.tag === 0x8769; })[0];
    var sub = link ? list(v.getUint32(link.at + 8, le)) : { list: [], next: 0 };
    var has = sub.list.filter(function (e) { return e.tag === 0x9003 || e.tag === 0x9004; });
    for (var i = 0; i < has.length; i++) {
      var off = v.getUint32(has[i].at + 8, le);
      if (/^[12]\d{3}/.test(String.fromCharCode.apply(null, tiff.subarray(off, off + 4)))) return null;
    }
    var pad = tiff.length % 2, base = tiff.length + pad;
    function entry(tag, type, count, value) {
      var b = new Uint8Array(12), d = new DataView(b.buffer);
      d.setUint16(0, tag, le); d.setUint16(2, type, le); d.setUint32(4, count, le);
      if (value instanceof Uint8Array) b.set(value, 8); else d.setUint32(8, value, le);
      return { tag: tag, raw: b };
    }
    function write(entries, next) {
      entries.sort(function (a, b) { return a.tag - b.tag; });
      var b = new Uint8Array(2 + entries.length * 12 + 4), d = new DataView(b.buffer);
      d.setUint16(0, entries.length, le);
      entries.forEach(function (e, k) { b.set(e.raw, 2 + k * 12); });
      d.setUint32(2 + entries.length * 12, next, le);
      return b;
    }
    var text = ascii(when + '\0');                                    // 20 bytes, used by both dates
    var kept = sub.list.filter(function (e) { return e.tag !== 0x9003 && e.tag !== 0x9004; });
    if (!kept.some(function (e) { return e.tag === 0x9000; })) kept.push(entry(0x9000, 7, 4, ascii('0232')));
    var inner = write(kept.concat([entry(0x9003, 2, 20, base), entry(0x9004, 2, 20, base)]), sub.next);
    var innerAt = base + text.length, more = [text, inner], first = v.getUint32(4, le);
    if (!link) {
      first = innerAt + inner.length;
      more.push(write(top.list.concat([entry(0x8769, 4, 1, innerAt)]), top.next));
    }
    var out = join([tiff, new Uint8Array(pad)].concat(more)), o = new DataView(out.buffer);
    if (link) o.setUint32(link.at + 8, innerAt, le); else o.setUint32(4, first, le);
    return out;
  }

  /** A JPEG with the date in it, null if it already has one. Throws if the file is not a JPEG. */
  function jpeg(b, x) {
    if (b[0] !== 0xff || b[1] !== 0xd8) throw new Error('jpeg');
    var at = 2, after = 2, old = null, from = 0, to = 0;
    while (at + 4 <= b.length && b[at] === 0xff) {
      var mark = b[at + 1], size = b[at + 2] << 8 | b[at + 3];
      if (mark === 0xda || mark === 0xd9 || size < 2) break;
      if (mark === 0xe0 && at === 2) after = at + 2 + size;           // JFIF stays first
      if (mark === 0xe1 && !old && HEAD.every(function (c, i) { return b[at + 4 + i] === c; })) {
        old = b.slice(at + 10, at + 2 + size); from = at; to = at + 2 + size;
      }
      at += 2 + size;
    }
    var tiff = dated(old, exif(x));
    if (!tiff) return null;
    var n = tiff.length + 8;
    if (n > 65535) throw new Error('size');
    var seg = join([new Uint8Array([0xff, 0xe1, n >> 8, n & 255]), HEAD, tiff]);
    return old ? join([b.subarray(0, from), seg, b.subarray(to)]) : join([b.subarray(0, after), seg, b.subarray(after)]);
  }

  /** An MP4 with the date in it (videos keep universal time), null if it already has one */
  function mp4(b, x) {
    var out = b.slice(), v = new DataView(out.buffer), secs = Math.round(moment(x).getTime() / 1000) + 2082844800, set = 0, had = false, seen = false;
    function box(from, to) {
      while (from + 8 <= to) {
        var size = v.getUint32(from), kind = String.fromCharCode(out[from + 4], out[from + 5], out[from + 6], out[from + 7]), head = 8;
        if (size === 1) { if (from + 16 > to) return; size = v.getUint32(from + 8) * 4294967296 + v.getUint32(from + 12); head = 16; }
        if (size === 0) size = to - from;
        if (size < head || from + size > to) return;
        if (kind === 'ftyp') seen = true;
        if (kind === 'moov' || kind === 'trak' || kind === 'mdia') box(from + head, from + size);
        if (kind === 'mvhd' || kind === 'tkhd' || kind === 'mdhd') {
          var wide = out[from + head] === 1, p = from + head + 4, now = wide ? v.getUint32(p) * 4294967296 + v.getUint32(p + 4) : v.getUint32(p);
          if (kind === 'mvhd' && now > 2082844800) had = true;       // later than 1970: a real date
          for (var k = 0; k < 2; k++) {
            if (wide) { v.setUint32(p + k * 8, Math.floor(secs / 4294967296)); v.setUint32(p + k * 8 + 4, secs % 4294967296); }
            else v.setUint32(p + k * 4, secs);
          }
          set++;
        }
        from += size;
      }
    }
    box(0, out.length);
    if (!seen || !set) throw new Error('mp4');
    return had ? null : out;
  }

  var CRC = [];
  for (var i = 0; i < 256; i++) { var c = i; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ c >>> 1 : c >>> 1; CRC[i] = c >>> 0; }
  function crc(b) {
    var c = 0xffffffff;
    for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ c >>> 8;
    return (c ^ 0xffffffff) >>> 0;
  }

  /** A ZIP, not compressed, in which every file carries its own date: [{name, bytes, date (Date)}] */
  function zip(files) {
    var body = [], index = [], at = 0, used = {};
    files.forEach(function (f) {
      var label = f.name, n = 2;
      while (used[label.toLowerCase()]) label = f.name.replace(/(\.\w+)?$/, function (e) { return ' (' + n + ')' + e; }), n++;
      used[label.toLowerCase()] = 1;
      var d = f.date, id = new TextEncoder().encode(label), sum = crc(f.bytes);
      var time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, day = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate();
      var extra = new Uint8Array(9), e = new DataView(extra.buffer);
      e.setUint16(0, 0x5455, true); e.setUint16(2, 5, true); extra[4] = 1; e.setInt32(5, Math.floor(d.getTime() / 1000), true);
      var common = new Uint8Array(26), h = new DataView(common.buffer);
      h.setUint16(0, 20, true); h.setUint16(2, 0x800, true); h.setUint16(6, time, true); h.setUint16(8, day, true);
      h.setUint32(10, sum, true); h.setUint32(14, f.bytes.length, true); h.setUint32(18, f.bytes.length, true);
      h.setUint16(22, id.length, true); h.setUint16(24, extra.length, true);
      body.push(new Uint8Array([0x50, 0x4b, 3, 4]), common, id, extra, f.bytes);
      var tail = new Uint8Array(14);
      new DataView(tail.buffer).setUint32(10, at, true);
      index.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0]), common, tail, id, extra);
      at += 30 + id.length + extra.length + f.bytes.length;
    });
    var size = index.reduce(function (n, b) { return n + b.length; }, 0), end = new Uint8Array(22), z = new DataView(end.buffer);
    z.setUint32(0, 0x06054b50, true); z.setUint16(8, files.length, true); z.setUint16(10, files.length, true); z.setUint32(12, size, true); z.setUint32(16, at, true);
    return body.concat(index, [end]);
  }

  var api = { find: find, chat: chat, jpeg: jpeg, mp4: mp4, zip: zip, exif: exif, moment: moment, parts: parts };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WaDates = api;
})(typeof window !== 'undefined' ? window : this);
