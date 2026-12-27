/*
 * Reads a number written in Arabic digits (٠١٢٣٤٥٦٧٨٩, and the Persian forms ۴۵۶) from a small picture of it.
 * These digits never join, so each one is cut out and shown to a small network trained on open Arabic fonts.
 * MIT licence, https://github.com/arabybot/arabic-ocr
 */
(function (root) {
  'use strict';
  var SIDE = 20, NAMES = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '/', '.', '-', '٪', '٫', '?'];

  // grey: one byte a pixel, 0 = ink. Gives the separate signs from left to right, each as a 20 by 20 patch of ink (0..255).
  function signs(grey, W, H) {
    var seen = new Int32Array(W * H), parts = [], n = 0, i, k;
    for (i = 0; i < W * H; i++) if (!seen[i] && grey[i] < 140) {
      var st = [i], c = { a: W, b: 0, t: H, l: 0, size: 0 }; seen[i] = ++n;
      while (st.length) { k = st.pop(); var x = k % W, y = k / W | 0; c.size++; if (x < c.a) c.a = x; if (x > c.b) c.b = x; if (y < c.t) c.t = y; if (y > c.l) c.l = y;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var X = x + dx, Y = y + dy, m = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && !seen[m] && grey[m] < 140) { seen[m] = n; st.push(m); } } }
      parts.push(c);
    }
    var big = 0; parts.forEach(function (c) { big = Math.max(big, c.l - c.t + 1); });
    parts = parts.filter(function (c) { return c.size >= Math.max(3, big * big * .004); }).sort(function (p, q) { return p.a - q.a; });
    var out = []; parts.forEach(function (c) { var o = out[out.length - 1]; if (o && Math.min(o.b, c.b) - Math.max(o.a, c.a) + 1 > .5 * Math.min(o.b - o.a + 1, c.b - c.a + 1)) { o.a = Math.min(o.a, c.a); o.b = Math.max(o.b, c.b); o.t = Math.min(o.t, c.t); o.l = Math.max(o.l, c.l); } else out.push(c); });
    if (!out.length) return [];
    var top = H, low = 0; out.forEach(function (c) { top = Math.min(top, c.t); low = Math.max(low, c.l); });
    var s = (low - top + 1) / 16, oy = top - 2 * s;
    out.forEach(function (c) {
      var ox = (c.a + c.b + 1) / 2 - SIDE / 2 * s, p = new Uint8Array(SIDE * SIDE);
      for (var y = 0; y < SIDE; y++) for (var x = 0; x < SIDE; x++) {
        var x0 = ox + x * s, x1 = x0 + s, y0 = oy + y * s, y1 = y0 + s, sum = 0, area = 0;
        for (var yy = Math.floor(y0); yy < y1; yy++) { var wy = Math.min(yy + 1, y1) - Math.max(yy, y0); for (var xx = Math.floor(x0); xx < x1; xx++) { var w = wy * (Math.min(xx + 1, x1) - Math.max(xx, x0)); area += w; if (yy >= 0 && yy < H && xx >= c.a && xx <= c.b) sum += w * (255 - grey[yy * W + xx]); } }
        p[y * SIDE + x] = sum / area;
      }
      c.patch = p; c.high = c.l - c.t + 1;
    });
    out.high = low - top + 1; return out;
  }

  var net = null; // { hidden, a: Int8Array, as, ab, b: Int8Array, bs, bb }
  function load(j) {
    function bytes(s) { return Int8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
    net = { h: j.h, a: bytes(j.a), as: j.as, ab: j.ab, b: bytes(j.b), bs: j.bs, bb: j.bb };
  }
  function guess(patch) {
    var h = net.h, n = SIDE * SIDE, z = new Float32Array(NAMES.length), i, k, best = 0, sum = 0;
    for (k = 0; k < z.length; k++) z[k] = net.bb[k];
    for (i = 0; i < h; i++) { var v = net.ab[i], at = i * n; for (k = 0; k < n; k++) if (patch[k]) v += net.a[at + k] * net.as * patch[k] / 255; if (v > 0) for (k = 0; k < z.length; k++) z[k] += v * net.b[k * h + i] * net.bs; }
    for (k = 1; k < z.length; k++) if (z[k] > z[best]) best = k;
    for (k = 0; k < z.length; k++) sum += Math.exp(z[k] - z[best]);
    var digit = 0; for (k = 1; k < 10; k++) if (z[k] > z[digit]) digit = k;
    return { sign: NAMES[best], sure: 1 / sum, digit: NAMES[digit], chance: Math.exp(z[digit] - z[best]) / sum };
  }
  // The number, how sure the weakest digit is, and where it stands. from and to: the columns where it is expected, so that
  // a piece of the next word in the picture is left out. null when there is no number.
  function read(grey, W, H, from, to) {
    var all = signs(grey, W, H), runs = [], run = null, best = null, most = 0; if (!all.length || all.length > 60) return null;
    var seen = all.map(function (c) { return guess(c.patch); });
    // A round sign between digits is a five, not the letter it looks like.
    function digit(k, i) { return seen[k] && /[٠-٩]/.test(seen[k].sign) && seen[k].sure > .9 && Math.max(all[k].a, all[i].a) - Math.min(all[k].b, all[i].b) < all.high * .28; }
    for (var again = true, n = 0; again && n < 24; n++) { again = false; for (var i = 0; i < seen.length; i++) { var g = seen[i]; if (g.sign === '?' && g.digit === '٥' && g.chance > .01 && (digit(i - 1, i) || digit(i + 1, i))) { g.sign = g.digit; g.sure = .91; again = true; } } }
    var wide = 0;
    all.forEach(function (c, i) {
      var g = seen[i]; if (g.sign === '?') { run = null; return; }
      if (!run) runs.push(run = { text: '', sure: 1, a: c.a, b: c.b, before: i ? c.a - all[i - 1].b : 1e9 }); else wide = Math.max(wide, c.a - run.b);
      run.text += g.sign; run.sure = Math.min(run.sure, g.sure); run.b = c.b; run.after = all[i + 1] ? all[i + 1].a - c.b : 1e9;
    });
    // A number is never cut short: what is left out must stand further away than the digits from one another.
    runs = runs.filter(function (r) { return Math.min(r.before, r.after) > Math.max(wide * 1.25, all.high * .12); });
    runs.forEach(function (r) { var o = Math.min(r.b, to == null ? W : to) - Math.max(r.a, from || 0); if (/[٠-٩]/.test(r.text) && o > most) { most = o; best = r; } });
    if (!best) return null; best.whole = best.a === all[0].a && best.b === all[all.length - 1].b;
    // A percent sign or a full stop printed on the left comes after the number.
    best.text = best.text.replace(/^([.٪٫-]+)(.*)$/, function (m, a, b) { return b + a.split('').reverse().join('').replace(/٫/g, '،'); });
    return best;
  }
  root.ArabicDigits = { signs: signs, read: read, load: load, guess: guess, names: NAMES, side: SIDE };
})(typeof window === 'undefined' ? globalThis : window);
