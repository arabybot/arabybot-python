/*
 * Arabic text from a picture, inside the browser. Tesseract (Apache-2.0) reads; this file does what Arabic needs around it:
 *   prepare()  evens out shadows and coloured backgrounds, turns dark screens over, enlarges small pictures
 *   repair()   puts right what the Arabic models get wrong the same way every time (digits above all)
 *   read()     gives the text, and for every number the piece of the picture it came from
 * Nothing leaves the device. MIT licence, https://github.com/arabybot/arabic-ocr
 * Several pictures can be read side by side: give each its own `lane`.
 */
(function (root) {
  'use strict';
  var FA = '۰۱۲۳۴۵۶۷۸۹', AR = '٠١٢٣٤٥٦٧٨٩';
  var here = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src || '').replace(/[^\/]*$/, '');

  // Words that really end in a hamza; anywhere else a hamza at the end of a word was a comma.
  var HAMZA = /[اوآ]$|^(?:و|ف)?(?:ال|لل|ب|ل|ك)?(?:بد|جز|مر|عب|دف|نش|مل|در|بر|كف|بط|خب|شي|بري|بطي|مضي|ردي|جري|ملي|ني|دني|مجي|يجي|يضي|يسي|مسي|تسي|تجي|تضي|في)$/;
  function tidy(line) {
    line = line.replace(/([\u0621-\u064a]+)ء(?![\u0621-\u064a])/g, function (m, w) { return HAMZA.test(w) && !/^(?:جنيه|ريال|درهم|دينار|دولار|كيلو|جرام|يوم|شهر)ا$/.test(w) ? m : w + '،'; });
    return line.indexOf('«') < 0 ? line.replace(/([\u0621-\u064a])ء?»[ء:]?/g, '$1،') : line;
  }
  function repair(s) {
    s = s.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
      .replace(/[۰-۹]/g, function (c) { return AR[FA.indexOf(c)]; })
      .replace(/[یے]/g, 'ي').replace(/ک/g, 'ك').replace(/ہ/g, 'ه');
    // Inside a number in Arabic digits, a round Latin 0 is the Arabic five, and a Latin 1 the Arabic one.
    s = s.replace(/[٠-٩01]*[٠-٩][٠-٩01]*/g, function (n) { return n.replace(/0/g, '٥').replace(/1/g, '١'); });
    // The full stop or comma that follows a number is given before it.
    s = s.replace(/(^|\s)([.,،])([٠-٩0-9][٠-٩0-9.,\/٪%-]*)(?=\s|$)/gm, '$1$3$2');
    s = s.replace(/([\u0621-\u064a]) ?,/g, '$1،').replace(/([\u0621-\u064a]) ?;/g, '$1؛').replace(/([\u0621-\u064a]) ?\?/g, '$1؟');
    return s;
  }

  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // source: anything drawImage takes. Gives a clean grey canvas and its scale.
  function prepare(source, w, h, set) {
    set = set || {}; var small = w < 700 ? 3 : w < 1100 ? 2 : 1, scale = set.scale || (w > 3200 ? 3200 / w : small);
    scale = Math.min(scale, Math.sqrt(9e6 / (w * h)));
    var W = Math.round(w * scale), H = Math.round(h * scale), c = canvas(W, H), x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = 'high'; x.drawImage(source, 0, 0, W, H);
    var im = x.getImageData(0, 0, W, H), d = im.data, n = W * H, g = new Uint8ClampedArray(n), i, j;
    for (i = 0, j = 0; i < n; i++, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 151 + d[j + 2] * 28) >> 8;

    // Paper and screen colour, square by square: the bright end of each square, smoothed over its neighbours.
    var B = Math.max(24, Math.round(W / 60)), bw = Math.ceil(W / B), bh = Math.ceil(H / B), lo = new Float32Array(bw * bh), hi = new Float32Array(bw * bh), mid = 0;
    for (var by = 0; by < bh; by++) for (var bx = 0; bx < bw; bx++) {
      var hist = new Uint32Array(256), count = 0;
      for (var yy = by * B; yy < Math.min(H, by * B + B); yy += 2) for (var xx = bx * B; xx < Math.min(W, bx * B + B); xx += 2) { hist[g[yy * W + xx]]++; count++; }
      var a = 0, v = 0; while (a < count * .12 && v < 255) a += hist[v++]; lo[by * bw + bx] = v;
      while (a < count * .5 && v < 255) a += hist[v++]; mid += v;
      while (a < count * .85 && v < 255) a += hist[v++]; hi[by * bw + bx] = v;
    }
    var dark = mid / (bw * bh) < 105, bg = dark ? lo : hi;
    if (dark) { for (i = 0; i < n; i++) g[i] = 255 - g[i]; for (i = 0; i < bg.length; i++) bg[i] = 255 - bg[i]; }
    // The dark frame a scanner or a table leaves around the page: squares far darker than the paper, joined to the edge.
    var sorted = Array.prototype.slice.call(bg).sort(function (p, q) { return p - q; }), paperTone = sorted[sorted.length * .6 | 0], out0 = new Uint8Array(bg.length), todo = [];
    for (i = 0; i < bg.length; i++) if (((i % bw) === 0 || (i % bw) === bw - 1 || i < bw || i >= bg.length - bw) && bg[i] < paperTone * .55) { out0[i] = 1; todo.push(i); }
    while (todo.length) { i = todo.pop(); [i % bw ? i - 1 : -1, (i + 1) % bw ? i + 1 : -1, i - bw, i + bw].forEach(function (k) { if (k >= 0 && k < bg.length && !out0[k] && bg[k] < paperTone * .55) { out0[k] = 1; todo.push(k); } }); }
    var frame = new Uint8Array(bg.length), framed = 0;
    for (i = 0; i < bg.length; i++) if (out0[i]) { framed++; for (var q = -1; q <= 1; q++) for (var z = -1; z <= 1; z++) { var kx = i % bw + z, ky = (i / bw | 0) + q; if (kx >= 0 && kx < bw && ky >= 0 && ky < bh) frame[ky * bw + kx] = 1; } }
    if (framed > bg.length * .5) frame.fill(0);
    // A square full of ink borrows the paper of its neighbours.
    var s1 = new Float32Array(bg.length);
    for (by = 0; by < bh; by++) for (bx = 0; bx < bw; bx++) {
      var top = [];
      for (var ny = Math.max(0, by - 1); ny <= Math.min(bh - 1, by + 1); ny++) for (var nx = Math.max(0, bx - 1); nx <= Math.min(bw - 1, bx + 1); nx++) top.push(bg[ny * bw + nx]);
      top.sort(function (p, q) { return q - p; }); s1[by * bw + bx] = Math.max(40, (top[0] + top[1] + top[2]) / Math.min(3, top.length) || top[0]);
    }
    for (var y = 0; y < H; y++) {
      var fy = Math.min(bh - 1, Math.max(0, (y + .5) / B - .5)), y0 = fy | 0, y1 = Math.min(bh - 1, y0 + 1), ty = fy - y0;
      for (var xi = 0; xi < W; xi++) {
        var fx = Math.min(bw - 1, Math.max(0, (xi + .5) / B - .5)), x0 = fx | 0, x1 = Math.min(bw - 1, x0 + 1), tx = fx - x0;
        var paper = (s1[y0 * bw + x0] * (1 - tx) + s1[y0 * bw + x1] * tx) * (1 - ty) + (s1[y1 * bw + x0] * (1 - tx) + s1[y1 * bw + x1] * tx) * ty;
        i = y * W + xi; g[i] = frame[(y / B | 0) * bw + (xi / B | 0)] ? 255 : g[i] / paper * 255;
      }
    }
    // Darkest ink to black.
    var hs = new Uint32Array(256); for (i = 0; i < n; i++) hs[g[i]]++;
    var acc = 0, low = 0; while (acc < n * .01 && low < 120) acc += hs[low++];
    var white = set.white || 235; // above this it is paper, or the print of the other side showing through
    for (i = 0, j = 0; i < n; i++, j += 4) { v = Math.min(255, Math.max(0, (g[i] - low) * 255 / (white - low))); d[j] = d[j + 1] = d[j + 2] = v; d[j + 3] = 255; }
    x.putImageData(im, 0, 0);
    var M = 20, out = canvas(W + 2 * M, H + 2 * M), o = out.getContext('2d'); o.fillStyle = '#fff'; o.fillRect(0, 0, out.width, out.height); o.drawImage(c, M, M);
    return { canvas: out, scale: scale, margin: M, dark: dark };
  }

  var digitsReady = null;
  function loadDigits(base) { return digitsReady || (digitsReady = fetch(base + 'digits.json').then(function (r) { return r.json(); }).then(root.ArabicDigits.load)); }

  var ready = {}, tells = {};
  function worker(langs, base, lane, core) {
    var key = langs + '#' + lane;
    return ready[key] || (ready[key] = root.Tesseract.createWorker(langs.split('+'), 1, {
      workerPath: base + 'worker.min.js', corePath: base + (core || '').replace(/^\//, ''), langPath: base.replace(/\/$/, ''), gzip: false, workerBlobURL: false,
      logger: function (m) { if (tells[lane]) tells[lane](m); }
    }).then(function (w) { return w.setParameters({ preserve_interword_spaces: '0' }).then(function () { return w; }); }, function (e) { delete ready[key]; throw e; }));
  }
  // Ends the readers and gives their memory back.
  function close() { var all = ready; ready = {}; return Promise.all(Object.keys(all).map(function (k) { return all[k].then(function (w) { return w.terminate(); }, function () {}); })); }

  var NUM = /[0-9٠-٩]/;
  // options: see index.d.ts; base, the folder of the engine, is the one that matters
  function read(source, w, h, options) {
    options = options || {}; var p = prepare(source, w, h, options), ink = null; // ink: the prepared picture's pixels, read once
    var lane = options.lane || 0, tell = tells[lane] = function (m) { if (options.progress) options.progress(m.progress || 0, m.status); };
    var base = options.base || here, first = options.langs || 'ara+Arabic', layout = String(options.layout || 3);
    function pass(langs) {
      return worker(langs, base, lane, options.core).then(function (k) {
        return k.setParameters({ tessedit_pageseg_mode: layout }).then(function () { return k.recognize(p.canvas, { rotateAuto: !!options.rotate }, { text: false, blocks: true }); });
      }).then(function (r) { return r.data.blocks || []; });
    }
    function each(blocks, f) { blocks.forEach(function (b) { b.paragraphs.forEach(function (q) { q.lines.forEach(function (l, i) { f(l, i); }); }); }); }
    return pass(first).then(function (a) {
      var lines = [];
      each(a, function (l, li) {
        var ws = l.words.map(function (x) {
          var t = repair(x.text);
          return { text: t, sure: x.confidence, box: [x.bbox.x0, x.bbox.y0, x.bbox.x1 - x.bbox.x0, x.bbox.y1 - x.bbox.y0] };
        }).filter(function (x) { return x.text; });
        if (ws.length) lines.push({ words: ws, gap: li === 0 && lines.length > 0, base: l.baseline });
      });
      function numbers(some) { return root.ArabicDigits && some.length ? digits(some) : Promise.resolve(); }
      return numbers(lines).then(function () { return missed(lines); }).then(numbers).then(function () { return latin(lines); });
    }).then(function (lines) {
      lines.forEach(function (l) { l.words.forEach(function (w) { w.text = tidy(w.text); }); });
      var score = 0, words = 0; lines.forEach(function (l) { l.words.forEach(function (w) { score += w.sure; words++; }); });
      return {
        lines: lines, prepared: p, sure: words ? score / words : 0,
        text: lines.map(function (l) { return (l.gap ? '\n' : '') + tidy(repair(l.words.map(function (x) { return x.text; }).join(' '))); }).join('\n')
      };
    });

    // Tesseract sometimes walks past a whole paragraph. Rows of ink that no word covers are cut out and read once more.
    function missed(lines) {
      var W = p.canvas.width, H = p.canvas.height, S = 8, gw = Math.ceil(W / S), gh = Math.ceil(H / S), hs = [];
      lines.forEach(function (l) { l.words.forEach(function (w) { if (w.sure > 40) hs.push(w.box[3]); }); });
      if (options.again === false || hs.length < 5) return Promise.resolve([]);
      var high = hs.sort(function (a, b) { return a - b; })[hs.length >> 1]; ink = ink || p.canvas.getContext('2d').getImageData(0, 0, W, H).data;
      var dark = new Uint8Array(gw * gh);
      for (var y = 0; y < H; y += 2) for (var x = 0; x < W; x += 2) if (ink[(y * W + x) * 4] < 120) dark[(y / S | 0) * gw + (x / S | 0)]++;
      lines.forEach(function (l) { l.words.forEach(function (w) {
        var up = w.box[3] * .25; for (var gy = Math.max(0, (w.box[1] - up) / S | 0); gy <= Math.min(gh - 1, (w.box[1] + w.box[3] + up) / S | 0); gy++) for (var gx = Math.max(0, w.box[0] / S - 1 | 0); gx <= Math.min(gw - 1, (w.box[0] + w.box[2]) / S + 1 | 0); gx++) dark[gy * gw + gx] = 0;
      }); });
      // Squares with ink, joined across the space between words and lines.
      var rx = Math.ceil(high * .9 / S), ry = Math.ceil(high * .55 / S), seen = new Uint8Array(gw * gh), spots = [], added = [];
      for (var i = 0; i < dark.length; i++) if (dark[i] > 1 && !seen[i]) {
        var todo = [i], x0 = gw, x1 = 0, y0 = gh, y1 = 0, n = 0, full = 0; seen[i] = 1;
        while (todo.length) {
          var k = todo.pop(), cx = k % gw, cy = k / gw | 0; n++; full += dark[k]; x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
          for (var ny = Math.max(0, cy - ry); ny <= Math.min(gh - 1, cy + ry); ny++) for (var nx = Math.max(0, cx - rx); nx <= Math.min(gw - 1, cx + rx); nx++) { var q = ny * gw + nx; if (dark[q] > 1 && !seen[q]) { seen[q] = 1; todo.push(q); } }
        }
        var w = (x1 - x0 + 1) * S, h = (y1 - y0 + 1) * S, share = full / (n * 16);
        // Text is wide, at least a line high, and neither a rule nor a picture.
        if (w > high * 3 && h > high * .55 && h < H * .6 && n > w / S * .5 && share < .62) spots.push({ x: x0 * S, y: y0 * S, w: w, h: h });
      }
      if (options.debug && spots.length) options.debug(p.canvas, 'missed ' + JSON.stringify(spots));
      return spots.sort(function (a, b) { return b.w * b.h - a.w * a.h; }).slice(0, 6).reduce(function (chain, b) {
        return chain.then(function () { return worker(first, base, lane, options.core); }).then(function (k) {
          var m = Math.round(high * .5), x0 = Math.max(0, b.x - m), y0 = Math.max(0, b.y - m), x1 = Math.min(W, b.x + b.w + m), y1 = Math.min(H, b.y + b.h + m), c = canvas(x1 - x0 + 40, y1 - y0 + 40), t = c.getContext('2d');
          t.fillStyle = '#fff'; t.fillRect(0, 0, c.width, c.height); t.drawImage(p.canvas, x0, y0, x1 - x0, y1 - y0, 20, 20, x1 - x0, y1 - y0);
          function go(mode) { return k.setParameters({ tessedit_pageseg_mode: mode }).then(function () { return k.recognize(c, {}, { text: false, blocks: true }); }); }
          return (b.h < high * 1.9 ? go('11') : go('6').then(function (r) { return (r.data.blocks || []).length ? r : go('11'); })).then(function (r) {
            each(r.data.blocks || [], function (l) {
              var ws = l.words.map(function (w) { return { text: repair(w.text), sure: w.confidence, box: [w.bbox.x0 - 20 + x0, w.bbox.y0 - 20 + y0, w.bbox.x1 - w.bbox.x0, w.bbox.y1 - w.bbox.y0] }; }).filter(function (w) { return w.text && !covered(w.box); });
              if (!ws.length || ws.filter(function (w) { return w.sure > 60; }).length < ws.length / 2) return;
              var mid = ws[0].box[1] + ws[0].box[3] / 2, at = lines.length; // its place from top to bottom
              for (var i = 0; i < lines.length; i++) { var o = lines[i].words[0].box; if (o[1] + o[3] / 2 > mid) { at = i; break; } }
              lines.splice(at, 0, added[added.length] = { words: ws, gap: false, base: l.baseline && { x0: l.baseline.x0 - 20 + x0, y0: l.baseline.y0 - 20 + y0, x1: l.baseline.x1 - 20 + x0, y1: l.baseline.y1 - 20 + y0 } });
            });
          });
        });
      }, Promise.resolve()).then(function () { return added; });
      function covered(b) { return lines.some(function (l) { return l.words.some(function (w) { var o = w.box, a = Math.min(b[0] + b[2], o[0] + o[2]) - Math.max(b[0], o[0]), c = Math.min(b[1] + b[3], o[1] + o[3]) - Math.max(b[1], o[1]); return a > 0 && c > 0 && a * c > .4 * Math.min(b[2] * b[3], o[2] * o[3]); }); }); }
    }

    // The Arabic models lose Latin digits and words («180» comes out as «0»). Those spots are cut out and read by the English model.
    function latin(lines) {
      var spots = [];
      lines.forEach(function (l) {
        for (var i = 0; i < l.words.length; i++) if (odd(l.words[i])) {
          var from = i; while (from > 0 && l.words[from - 1].sure < 60 && !l.words[from - 1].spot) from--;
          while (i + 1 < l.words.length && (odd(l.words[i + 1]) || l.words[i + 1].sure < 60)) i++;
          var run = l.words.slice(from, i + 1); run.forEach(function (w) { w.spot = true; }); spots.push({ line: l, words: run });
        }
      });
      if (!spots.length || options.latin === false) return lines;
      tell({ status: 'checking', progress: 0 }); tells[lane] = null;
      return worker('eng', base, lane, options.core).then(function (k) {
        return k.setParameters({ tessedit_pageseg_mode: '7' }).then(function () {
          return spots.slice(0, 80).reduce(function (chain, s) { return chain.then(function () { return look(k, s, s.words).then(function (ok) {
            // A run that is not Latin as a whole may still hold one number.
            if (!ok && s.words.length > 1) return s.words.filter(odd).reduce(function (c, w) { return c.then(function () { return look(k, s, [w]); }); }, Promise.resolve());
          }); }); }, Promise.resolve());
        });
      }).then(function () {
        // What the English model refused was Arabic after all.
        var left = []; lines.forEach(function (l) { l.words.forEach(function (w) { if (w.spot && /[A-Za-z|]/.test(w.text)) left.push(w); }); });
        return !left.length ? lines : worker('ara', base, lane, options.core).then(function (k) {
          return k.setParameters({ tessedit_pageseg_mode: '7' }).then(function () {
            return left.reduce(function (chain, w) { return chain.then(function () {
              var b = cut([w]); return b && k.recognize(piece(b).canvas, {}, { text: true }).then(function (r) { var t = repair(r.data.text.trim()); if (r.data.confidence >= 55 && /^[\u0621-\u065f .،؛؟!:()«»]+$/.test(t)) { w.text = t; w.sure = r.data.confidence; } });
            }); }, Promise.resolve());
          });
        }).then(function () { return lines; });
      }).catch(function () { return lines; }); // offline before the English model was ever needed: the Arabic reading stands
    }
    function odd(w) { return /[0-9A-Za-z\/\\]/.test(w.text) && !/[٠-٩]/.test(w.text); }
    // Numbers in Arabic digits (١٢٥٠) are what Tesseract reads worst; they go to a small reader of their own.
    function digits(lines) {
      return loadDigits(base).then(function () {
        lines.forEach(function (l) { l.words.forEach(function (w) {
          if (!/[0-9٠-٩]/.test(w.text)) return;
          var b = cut([w]); if (!b) return; var W = p.canvas.width, y0 = Math.max(0, b.y - b.h * .25 | 0), y1 = Math.min(p.canvas.height, b.y + b.h * 1.25 | 0), g = new Uint8Array(b.w * (y1 - y0));
          for (var y = y0, k = 0; y < y1; y++) for (var x = b.x; x < b.x + b.w; x++) g[k++] = ink[(y * W + x) * 4];
          var r = root.ArabicDigits.read(g, b.w, y1 - y0, w.box[0] - b.x, w.box[0] + w.box[2] - b.x); if (options.debug) options.debug({ toDataURL: function () { var c = canvas(b.w, y1 - y0); c.getContext('2d').drawImage(p.canvas, -b.x, -y0); return c.toDataURL(); } }, 'digits ' + w.text + ' ' + (w.sure | 0) + ' -> ' + JSON.stringify(r));
          var latinNumber = /^[(%]*[0-9][0-9.,:\/%)]*$/.test(w.text) && w.sure > 80; // a number in Latin digits, clearly read, is not cut short
          if (r && latinNumber && r.text.replace(/[^٠-٩]/g, '').length < w.text.replace(/[^0-9]/g, '').length) r = null;
          if (r && r.sure >= (r.whole && /[٠-٩]/.test(w.text) ? .6 : .9) && (r.whole || r.text.length > 1 || /^[0-9٠-٩]$/.test(w.text))) { w.text = r.text; w.sure = r.sure * 100; w.whole = true; w.box = [b.x + r.a, b.y, r.b - r.a + 1, b.h]; }
        }); });
        // A number that Tesseract had broken in two is now whole: its pieces go.
        lines.forEach(function (l) { l.words = l.words.filter(function (w, i) {
          return !l.words.some(function (o, k) {
            if (!o.whole || k === i || !/[0-9٠-٩]/.test(w.text) || /[\u0621-\u064aA-Za-z]{2}/.test(w.text)) return false;
            var part = Math.min(o.box[0] + o.box[2], w.box[0] + w.box[2]) - Math.max(o.box[0], w.box[0]);
            return part > .6 * w.box[2] && (w.box[2] < o.box[2] || (w.box[2] === o.box[2] && k < i));
          });
        }); });
      });
    }
    // The columns of a line that hold ink, from the middle of the box outwards to the first gap as wide as a word space.
    function cut(ws) { var b = cutAt(ws, .24); return b && b.w > b.box * 1.5 + b.h * .8 ? cutAt(ws, .13) || b : b; }
    function cutAt(ws, gap) {
      var x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; ws.forEach(function (w) { x0 = Math.min(x0, w.box[0]); y0 = Math.min(y0, w.box[1]); x1 = Math.max(x1, w.box[0] + w.box[2]); y1 = Math.max(y1, w.box[1] + w.box[3]); });
      var W = p.canvas.width, H = p.canvas.height; ink = ink || p.canvas.getContext('2d').getImageData(0, 0, W, H).data;
      x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(W - 1, x1 | 0); y1 = Math.min(H - 1, y1 | 0);
      var h = y1 - y0, space = Math.max(2, h * gap), segs = [], cur = null, from = Math.max(0, x0 - h * 2 | 0), to = Math.min(W - 1, x1 + h * 2 | 0);
      for (var x = from; x <= to; x++) {
        var top = -1, low = -1; for (var y = y0; y <= y1; y++) if (ink[(y * W + x) * 4] < 130) { if (top < 0) top = y; low = y; }
        if (top < 0) continue;
        if (cur && x - cur.b <= space) { cur.b = x; cur.t = Math.min(cur.t, top); cur.l = Math.max(cur.l, low); } else segs.push(cur = { a: x, b: x, t: top, l: low });
      }
      segs = segs.filter(function (g) { return Math.min(g.b, x1) - Math.max(g.a, x0) > .5 * Math.min(g.b - g.a + 1, x1 - x0); });
      if (!segs.length) return null;
      return { x: segs[0].a, y: y0, w: segs[segs.length - 1].b - segs[0].a + 1, h: h, box: x1 - x0 };
    }
    function piece(b) {
      var f = 40 / Math.max(8, b.h), up = Math.max(2, b.h * .15), c = canvas(Math.round(b.w * f) + 48, Math.round((b.h + 2 * up) * f) + 32), x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(p.canvas, b.x, b.y - up, b.w, b.h + 2 * up, 24, 16, b.w * f, (b.h + 2 * up) * f);
      return { canvas: c, back: function (o) { return [b.x + (o.x0 - 24) / f, b.y, (o.x1 - o.x0) / f, b.h]; } };
    }
    // First with room for digits set wide apart: that counts only when it is one number and nothing else.
    function look(k, s, ws) { 
      var tries = ws.length === 1 && /^[0-9.,]+$/.test(ws[0].text) ? [.45, .38, .31, 0] : [0];
      return tries.reduce(function (c, gap) { return c.then(function (ok) { return ok || lookAt(k, s, ws, gap || .24, !!gap); }); }, Promise.resolve(false));
    }
    function lookAt(k, s, ws, gap, alone) {
      var b = cutAt(ws, gap); if (!b) return Promise.resolve(false); var c = piece(b);
      return k.recognize(c.canvas, {}, { text: false, blocks: true }).then(function (r) {
        if (options.debug) options.debug(c.canvas, JSON.stringify((r.data.blocks || []).map(function (b) { return b.paragraphs.map(function (q) { return q.lines.map(function (l) { return l.words.map(function (w) { return [w.text, w.confidence | 0]; }); }); }); })));
        var good = [], all = 0;
        each(r.data.blocks || [], function (l) { l.words.forEach(function (w) {
          all++;
          // A full stop that ends the Arabic sentence stands on the left of the number or word.
          var t = w.text.trim().replace(/^[.,'\u2018\u2019`_|-]+(?=[A-Za-z0-9])(.*)$/, '$1.').replace(/[.,|]+$/, '.'), number = /^[(]?[0-9][0-9.,:\/+%-]*[).,:]?$/.test(t), word = /^[(]?[A-Za-z][A-Za-z0-9.@\/+&'-]*[).,:]?$/.test(t) && /[A-Za-z]{2}/.test(t);
          if ((number && w.confidence >= 55) || (word && w.confidence >= (t.length > 4 ? 55 : 70))) good.push({ text: t, sure: w.confidence, box: c.back(w.bbox) });
        }); });
        if (!good.length || (alone && (all > 1 || !/^[0-9.,]+$/.test(good[0].text)))) return false;
        var kept = ws.filter(function (w) { return !good.some(function (g) { return Math.min(g.box[0] + g.box[2], w.box[0] + w.box[2]) - Math.max(g.box[0], w.box[0]) > .45 * Math.min(w.box[2], g.box[2]); }); });
        if (kept.length === ws.length) return false;
        // Back into the line, right to left; Latin words that stand together keep their own order.
        var row = kept.concat(good).sort(function (a, b) { return b.box[0] - a.box[0]; }), out = [], run = [];
        row.forEach(function (w) { if (good.indexOf(w) >= 0) run.unshift(w); else { out = out.concat(run, w); run = []; } }); out = out.concat(run);
        var at = s.line.words.indexOf(ws[0]); s.line.words.splice.apply(s.line.words, [at, ws.length].concat(out)); return true;
      });
    }
  }
  root.ArabicOcr = { read: read, close: close, prepare: prepare, repair: repair, isNumber: function (s) { return NUM.test(s); } };
})(typeof window !== 'undefined' ? window : globalThis);
