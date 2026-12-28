/* Makes a bitmap font (BMFont format: .fnt text, XML or JSON, plus one PNG) from any font the browser can show.
   Everything happens in the page, nothing is sent anywhere. (c) 2026 ArabyBot, MIT licence. Needs arabic-line.js. */
var BitmapFont = (function () {
  'use strict';
  var FORMS = arabicForms, ZWJ = '\u200D', T = '\u0640\u0640\u0640';
  var SETS = {
    latin: range(0x20, 0x7E),
    latin1: range(0xA0, 0xFF).filter(function (c) { return c !== 0xAD; }).concat([0x152, 0x153, 0x178, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026, 0x20AC]),
    arabic: range(0x621, 0x63A).concat(range(0x641, 0x64A)),
    signs: [0x60C, 0x61B, 0x61F, 0x640, 0x66A, 0x66B, 0x66C, 0xAB, 0xBB],
    digits: range(0x660, 0x669),
    persian: [0x67E, 0x686, 0x698, 0x6A9, 0x6AF, 0x6CC].concat(range(0x6F0, 0x6F9)),
    urdu: [0x679, 0x688, 0x691, 0x6BA, 0x6BE, 0x6C0, 0x6C1, 0x6D2, 0x6D3, 0x6D4],
    maghrebi: [0x6A4, 0x6A8, 0x6AD]
  };
  function range(a, b) { var r = []; for (; a <= b; a++) r.push(a); return r; }
  function str(c) { return String.fromCodePoint(c); }

  /* One entry for every picture: ids that show it, the text to draw, the sides on which it touches its neighbour */
  function glyphs(sets, own) {
    var want = {}, list = [], lam = false;
    sets.forEach(function (s) { SETS[s].forEach(function (c) { want[c] = 1; }); });
    Array.from(own || '').forEach(function (ch) { var c = ch.codePointAt(0); if (c >= 0x20 && c !== 0x200D) want[c] = 1; });
    Object.keys(want).map(Number).sort(function (a, b) { return a - b; }).forEach(function (c) {
      var f = FORMS[c], s = str(c);
      if (c >= 0x64B && c <= 0x65F || c === 0x670) return; // vowel marks have no place of their own
      if (!f) { list.push({ ids: [c], s: s, left: c === 0x640, right: c === 0x640, ar: c === 0x640 }); return; }
      list.push({ ids: [c, f[0]], s: s, ar: true });
      if (f[1]) list.push({ ids: [f[1]], s: ZWJ + s, right: true, ar: true });
      if (f[2]) list.push({ ids: [f[2]], s: s + ZWJ, left: true, ar: true });
      if (f[3]) list.push({ ids: [f[3]], s: ZWJ + s + ZWJ, left: true, right: true, ar: true });
      if (c === 0x644) lam = true;
    });
    if (lam) [[0x622, 0xFEF5], [0x623, 0xFEF7], [0x625, 0xFEF9], [0x627, 0xFEFB]].forEach(function (p) {
      if (!want[p[0]]) return;
      list.push({ ids: [p[1]], s: '\u0644' + str(p[0]), ar: true });
      list.push({ ids: [p[1] + 1], s: ZWJ + '\u0644' + str(p[0]), right: true, ar: true });
    });
    return list;
  }

  function context(w, h) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    return c.getContext('2d', { willReadFrequently: true });
  }

  /* Letters the font does not have: the browser takes them from another font, so they look the same without ours */
  function* absent(list, o) {
    var c = context(8, 8), none = o.size + 'px "no such font 7"', font = o.size + 'px ' + o.family, S = Math.ceil(o.size * 2.4), a = context(S, S);
    function width(s, f, dir) { c.direction = dir; c.font = f; return c.measureText(s).width; }
    function dots(s, f, dir) { a.clearRect(0, 0, S, S); a.font = f; a.direction = dir; a.textAlign = 'left'; a.fillText(s, S / 5, S * 0.65); return a.getImageData(0, 0, S, S).data; }
    function equal(x, y) { for (var i = 3, ink = 0; i < x.length; i += 4) { if (x[i] !== y[i]) return false; ink |= x[i]; } return !!ink; }
    var box = width('\u0378', font, 'ltr'), boxDots = dots('\u0378', font, 'ltr'); // what is shown for a letter that no font has
    function same(s, dir) {
      var w = width(s, font, dir), d;
      if (Math.abs(w - width(s, none, dir)) < 0.01 && equal(d = dots(s, font, dir), dots(s, none, dir))) return true;
      return Math.abs(w - box) < 0.01 && equal(d || dots(s, font, dir), boxDots);
    }
    var out = [];
    for (var i = 0; i < list.length; i++) { if (same(list[i].s, list[i].left || list[i].right ? 'rtl' : 'ltr')) out.push(list[i]); yield; }
    return out;
  }

  /* o: family, size, bold, italic, color, color2, outline, outlineColor, shadowX, shadowY, shadowBlur, shadowColor, sharp */
  function* draw(list, o) {
    var font = (o.italic ? 'italic ' : '') + (o.bold ? 'bold ' : '') + o.size + 'px ' + o.family;
    var probe = context(8, 8); probe.font = font;
    var m = probe.measureText('\u0628Ag'), up = Math.ceil(m.fontBoundingBoxAscent), down = Math.ceil(m.fontBoundingBoxDescent);
    var ol = o.outline || 0, blur = o.shadowBlur || 0, sx = o.shadowX || 0, sy = o.shadowY || 0, hasShadow = o.shadowColor && (blur || sx || sy);
    var edge = Math.ceil(ol + (hasShadow ? Math.max(Math.abs(sx), Math.abs(sy)) + blur * 2 : 0)) + Math.ceil(o.size * 0.75) + 2;
    // Letters that touch a neighbour are drawn in a right-to-left line, otherwise the browser cuts the joiner off at the end
    probe.direction = 'rtl';
    var tail = probe.measureText(T).width, out = [], wide = 0;
    list.forEach(function (g) { probe.direction = g.left || g.right ? 'rtl' : 'ltr'; g.w = probe.measureText(g.s).width; if (g.w > wide) wide = g.w; });
    var W = Math.ceil(wide) + edge * 2, H = up + down + edge * 2, base = edge + up;
    var a = context(W, H), b = context(W, H);
    function pen(c, text, x, k, dir) { // k squeezes the picture a little, so that its width is a whole number of pixels
      c.save(); c.font = font; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.direction = dir; c.lineJoin = 'round';
      c.translate(edge, base); c.scale(k, 1); return function (how) { c[how](text, x / k, 0); };
    }
    for (var n = 0; n < list.length; n++) {
      yield;
      var g = list[n], V = Math.min(W, Math.ceil(g.w) + edge * 2), adv = Math.round(g.w), joined = g.left || g.right, k = joined && g.w > 0 && adv > 0 ? adv / g.w : 1, dir = joined ? 'rtl' : 'ltr', p;
      a.clearRect(0, 0, W, H);
      if (ol || hasShadow) {
        // Outline and shadow are drawn as if the neighbours were there, then cut at the joint: no line between joined letters
        b.clearRect(0, 0, W, H);
        var text = joined ? (g.right ? T : '') + g.s.split(ZWJ).join('') + (g.left ? T : '') : g.s, x = g.left ? -tail * k : 0;
        p = pen(b, text, x, k, dir);
        if (hasShadow) { b.shadowColor = o.shadowColor; b.shadowBlur = blur; b.shadowOffsetX = sx; b.shadowOffsetY = sy; }
        if (ol) { b.lineWidth = ol * 2; b.strokeStyle = o.outlineColor; p('strokeText'); } else { b.fillStyle = o.color; p('fillText'); }
        b.restore();
        if (ol && hasShadow) { p = pen(b, text, x, k, dir); b.lineWidth = ol * 2; b.strokeStyle = o.outlineColor; p('strokeText'); b.restore(); }
        if (g.left) b.clearRect(0, 0, edge, H);
        if (g.right) b.clearRect(edge + adv, 0, W, H);
        a.drawImage(b.canvas, 0, 0);
      }
      p = pen(a, g.s, 0, k, dir);
      if (o.color2) { var gr = a.createLinearGradient(0, -up, 0, down); gr.addColorStop(0, o.color); gr.addColorStop(1, o.color2); a.fillStyle = gr; } else a.fillStyle = o.color;
      p('fillText'); a.restore();
      var img = a.getImageData(0, 0, V, H), d = img.data, x0 = V, x1 = -1, y0 = H, y1 = -1, i, y, xx;
      for (y = 0, i = 3; y < H; y++) for (xx = 0; xx < V; xx++, i += 4) {
        if (o.sharp) d[i] = d[i] > 127 ? 255 : 0;
        if (d[i]) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      var e = { ids: g.ids, adv: adv, w: 0, h: 0, xo: 0, yo: 0, data: null };
      if (x1 >= 0) {
        e.w = x1 - x0 + 1; e.h = y1 - y0 + 1; e.xo = x0 - edge; e.yo = y0 - base + up;
        if (o.sharp) a.putImageData(img, 0, 0);
        e.data = a.getImageData(x0, y0, e.w, e.h);
      }
      out.push(e);
    }
    return { glyphs: out, up: up, line: up + down, font: font };
  }

  /* Skyline packing: puts every rectangle as high as it goes. Returns the used height, or 0 when it does not fit */
  function pack(rects, W, H) {
    var sky = [{ x: 0, y: 0, w: W }], used = 0;
    for (var r = 0; r < rects.length; r++) {
      var q = rects[r], best = null;
      for (var i = 0; i < sky.length; i++) {
        var x = sky[i].x, y = 0, left = q.pw, j = i;
        if (x + q.pw > W) break;
        for (; left > 0; j++) { y = Math.max(y, sky[j].y); left -= sky[j].w; }
        if (y + q.ph <= H && (!best || y < best.y)) best = { x: x, y: y, i: i };
      }
      if (!best) return 0;
      q.x = best.x; q.y = best.y; used = Math.max(used, best.y + q.ph);
      var end = best.x + q.pw, rest = [];
      sky.forEach(function (s) {
        if (s.x + s.w <= best.x || s.x >= end) { rest.push(s); return; }
        if (s.x < best.x) rest.push({ x: s.x, y: s.y, w: best.x - s.x });
        if (s.x + s.w > end) rest.push({ x: end, y: s.y, w: s.x + s.w - end });
      });
      rest.push({ x: best.x, y: best.y + q.ph, w: q.pw }); rest.sort(function (a, b) { return a.x - b.x; });
      sky = rest;
    }
    return used;
  }

  function* kerning(list, font) {
    var c = context(8, 8), ids = [], w = {}, out = []; c.font = font;
    list.forEach(function (g) { var i = g.ids[0]; if (!g.ar && i > 0x20 && i < 0x250) { ids.push(i); w[i] = c.measureText(str(i)).width; } });
    if (ids.length > 220) return out;
    for (var i = 0; i < ids.length; i++) { ids.forEach(function (b) { var a = ids[i], k = Math.round(c.measureText(str(a) + str(b)).width - w[a] - w[b]); if (k) out.push([a, b, k]); }); yield; }
    return out;
  }

  /* o as in draw(), and: sets, own, padding, spacing, texture ('auto' or a width and height), name */
  function* work(o) {
    var list = glyphs(o.sets, o.own), lost = o.keep ? [] : yield* absent(list, o), d;
    list = list.filter(function (g) { return lost.indexOf(g) < 0; });
    if (!list.length) return { empty: true, lost: lost };
    d = yield* draw(list, o); var pad = o.padding || 0, gap = o.spacing == null ? 1 : o.spacing;
    var rects = d.glyphs.filter(function (g) { return g.w; });
    rects.forEach(function (g) { g.pw = g.w + pad * 2 + gap; g.ph = g.h + pad * 2 + gap; });
    rects.sort(function (a, b) { return b.ph - a.ph || b.pw - a.pw; });
    var sizes = [], w, h, s, ok = 0;
    if (o.texture && o.texture !== 'auto') sizes.push([+o.texture, +o.texture]);
    else for (w = 64; w <= 4096; w *= 2) { sizes.push([w, w / 2], [w, w]); }
    for (var i = 0; i < sizes.length && !ok; i++) { yield; w = sizes[i][0]; h = sizes[i][1]; ok = pack(rects, w + gap, h + gap); }
    if (!ok) return { full: true };
    var c = context(w, h); c.canvas.width = w; c.canvas.height = h;
    rects.forEach(function (g) { c.putImageData(g.data, g.x + pad, g.y + pad); });
    var chars = [];
    d.glyphs.forEach(function (g) {
      g.ids.forEach(function (id) {
        chars.push(g.w ? { id: id, x: g.x, y: g.y, width: g.w + pad * 2, height: g.h + pad * 2, xoffset: g.xo - pad, yoffset: g.yo - pad, xadvance: g.adv }
          : { id: id, x: 0, y: 0, width: 0, height: 0, xoffset: 0, yoffset: 0, xadvance: g.adv });
      });
    });
    chars.sort(function (a, b) { return a.id - b.id; });
    var kerns = yield* kerning(list, d.font);
    return { name: o.name, face: o.face || o.name, size: o.size, bold: o.bold ? 1 : 0, italic: o.italic ? 1 : 0, smooth: o.sharp ? 0 : 1, pad: pad, gap: gap, outline: Math.round(o.outline || 0),
      line: d.line, base: d.up, w: w, h: h, chars: chars, kernings: kerns, pictures: rects.length, canvas: c.canvas, lost: lost.map(function (g) { return g.s.split(ZWJ).join(''); }).filter(function (x, i, a) { return a.indexOf(x) === i; }) };
  }

  function make(o) { var w = work(o), s = w.next(); while (!s.done) s = w.next(); return s.value; }

  /* The same in slices of a few milliseconds, so that a page stays awake meanwhile. Resolves with the font, or with null when still() says no */
  function later(o, still) {
    var w = work(o);
    return new Promise(function (done, fail) {
      (function slice() {
        try { for (var end = performance.now() + 10, s = w.next(); !s.done && performance.now() < end;) s = w.next(); } catch (e) { fail(e); return; }
        if (s.done) done(s.value); else if (still && !still()) done(null); else setTimeout(slice, 0);
      })();
    });
  }

  var KEYS = ['id', 'x', 'y', 'width', 'height', 'xoffset', 'yoffset', 'xadvance'];
  function heads(f) {
    return {
      info: [['face', f.face, 1], ['size', f.size], ['bold', f.bold], ['italic', f.italic], ['charset', '', 1], ['unicode', 1], ['stretchH', 100], ['smooth', f.smooth], ['aa', 1],
        ['padding', [f.pad, f.pad, f.pad, f.pad].join(',')], ['spacing', f.gap + ',' + f.gap], ['outline', f.outline]],
      common: [['lineHeight', f.line], ['base', f.base], ['scaleW', f.w], ['scaleH', f.h], ['pages', 1], ['packed', 0]]
    };
  }
  function text(f) {
    var h = heads(f), clean = function (v) { return String(v).replace(/["\r\n]/g, ''); };
    function row(tag, a) { return tag + ' ' + a.map(function (p) { return p[0] + '=' + (p[2] ? '"' + clean(p[1]) + '"' : p[1]); }).join(' '); }
    return [row('info', h.info), row('common', h.common), 'page id=0 file="' + f.name + '.png"', 'chars count=' + f.chars.length]
      .concat(f.chars.map(function (c) { return row('char', KEYS.map(function (k) { return [k, c[k]]; }).concat([['page', 0], ['chnl', 15]])); }))
      .concat(f.kernings.length ? ['kernings count=' + f.kernings.length] : [])
      .concat(f.kernings.map(function (k) { return 'kerning first=' + k[0] + ' second=' + k[1] + ' amount=' + k[2]; })).join('\n') + '\n';
  }
  function xml(f) {
    var h = heads(f), esc = function (v) { return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
    function row(tag, a) { return '<' + tag + ' ' + a.map(function (p) { return p[0] + '="' + esc(p[1]) + '"'; }).join(' ') + '/>'; }
    return ['<?xml version="1.0"?>', '<font>', '  ' + row('info', h.info), '  ' + row('common', h.common), '  <pages>', '    ' + row('page', [['id', 0], ['file', f.name + '.png']]), '  </pages>', '  <chars count="' + f.chars.length + '">']
      .concat(f.chars.map(function (c) { return '    ' + row('char', KEYS.map(function (k) { return [k, c[k]]; }).concat([['page', 0], ['chnl', 15]])); })).concat(['  </chars>'])
      .concat(f.kernings.length ? ['  <kernings count="' + f.kernings.length + '">'] : [])
      .concat(f.kernings.map(function (k) { return '    ' + row('kerning', [['first', k[0]], ['second', k[1]], ['amount', k[2]]]); }))
      .concat(f.kernings.length ? ['  </kernings>'] : []).concat(['</font>']).join('\n') + '\n';
  }
  function json(f) {
    var h = heads(f), o = { pages: [f.name + '.png'], chars: f.chars.map(function (c) { var r = {}; KEYS.forEach(function (k) { r[k] = c[k]; }); r.page = 0; r.chnl = 15; return r; }), info: {}, common: {} };
    h.info.forEach(function (p) { o.info[p[0]] = p[1]; }); h.common.forEach(function (p) { o.common[p[0]] = p[1]; });
    o.info.padding = [f.pad, f.pad, f.pad, f.pad]; o.info.spacing = [f.gap, f.gap];
    o.kernings = f.kernings.map(function (k) { return { first: k[0], second: k[1], amount: k[2] }; });
    return JSON.stringify(o) + '\n';
  }

  /* Draws a line with nothing but the finished font, the way a game does. Returns its width */
  function print(ctx, f, line, x, y, scale) {
    var at = f.index || (f.index = f.chars.reduce(function (m, c) { m[c.id] = c; return m; }, {})), start = x, prev = 0, missing = [];
    var kern = f.kernMap || (f.kernMap = f.kernings.reduce(function (m, k) { m[k[0] + ',' + k[1]] = k[2]; return m; }, {}));
    Array.from(line).forEach(function (ch) {
      var id = ch.codePointAt(0), c = at[id]; if (!c) { missing.push(ch); prev = 0; return; }
      x += (kern[prev + ',' + id] || 0) * scale;
      if (ctx && c.width) ctx.drawImage(f.canvas, c.x, c.y, c.width, c.height, x + c.xoffset * scale, y + c.yoffset * scale, c.width * scale, c.height * scale);
      x += c.xadvance * scale; prev = id;
    });
    return { width: x - start, missing: missing };
  }

  /* A ZIP without compression: [[name, Uint8Array], …] */
  function zip(files) {
    var table = [], parts = [], dir = [], at = 0, i, j, c, n = 0;
    for (i = 0; i < 256; i++) { for (c = i, j = 0; j < 8; j++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; table[i] = c >>> 0; }
    function bytes(a) { var o = []; a.forEach(function (p) { for (var k = 0; k < p[1]; k++) o.push(Math.floor(p[0] / Math.pow(256, k)) & 255); }); return new Uint8Array(o); }
    files.forEach(function (f) {
      var name = new TextEncoder().encode(f[0]), d = f[1], crc = 0xFFFFFFFF;
      for (var k = 0; k < d.length; k++) crc = table[(crc ^ d[k]) & 255] ^ (crc >>> 8);
      crc = (crc ^ 0xFFFFFFFF) >>> 0;
      var head = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x5C21, 2], [crc, 4], [d.length, 4], [d.length, 4], [name.length, 2], [0, 2]];
      parts.push(bytes([[0x04034B50, 4]].concat(head)), name, d);
      dir.push(bytes([[0x02014B50, 4], [20, 2]].concat(head, [[0, 2], [0, 2], [0, 2], [0, 4], [at, 4]])), name);
      at += 30 + name.length + d.length; n++;
    });
    var size = dir.reduce(function (s, d) { return s + d.length; }, 0);
    return new Blob(parts.concat(dir, [bytes([[0x06054B50, 4], [0, 2], [0, 2], [n, 2], [n, 2], [size, 4], [at, 4], [0, 2]])]), { type: 'application/zip' });
  }
  return { make: make, later: later, text: text, xml: xml, json: json, print: print, zip: zip, sets: SETS, glyphs: glyphs };
})();
