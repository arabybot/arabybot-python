/*
 * A scanned Arabic PDF made searchable, inside the browser. The pages keep their look: only an invisible text layer is added.
 *   open(files)   a PDF, or photos of pages (JPG, PNG, WebP), as one document
 *   make(doc)     reads every page that has no text of its own (arabic-ocr.js) and writes the words where they stand
 * Uses pdf.js (Apache-2.0) to draw the pages, Tesseract (Apache-2.0) to read them and pdf-lib (MIT) to write.
 * Nothing leaves the device. MIT licence, https://github.com/arabyhost/searchable-arabic-pdf
 */
(function (root) {
  'use strict';
  var here = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src || '').replace(/[^\/]*$/, '');

  // ---------- files of the engine, fetched once, when they are needed ----------
  var loaded = {};
  function script(src) {
    return loaded[src] || (loaded[src] = new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { delete loaded[src]; s.remove(); no(new Error('load')); }; document.head.appendChild(s);
    }));
  }
  function pdfjs(base) {
    return loaded.pdfjs || (loaded.pdfjs = import(/* @vite-ignore */ base + 'pdf.min.mjs').then(function (m) { m.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs'; return m; }, function (e) { delete loaded.pdfjs; throw e; }));
  }
  // The faster build of the reader needs SIMD; browsers from before 2021 to 2023 get the plain one.
  var SIMD = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);
  function core() { var fast = false; try { fast = WebAssembly.validate(SIMD); } catch (e) { /* no */ } return fast ? 'tesseract-core-simd-lstm.wasm.js' : 'tesseract-core-lstm.wasm.js'; }

  // ---------- opening ----------
  function open(files, options) {
    var base = options && options.base || here; files = Array.prototype.slice.call(files);
    var pdf = files.filter(isPdf);
    if (pdf.length > 1 || (pdf.length && files.length > 1)) return Promise.reject(problem('one'));
    return Promise.all([script(base + 'pdf-lib.min.js'), pdfjs(base)]).then(function () {
      return pdf.length ? pdf[0].arrayBuffer() : fromPhotos(files);
    }).then(function (buffer) {
      var bytes = new Uint8Array(buffer);
      return pdfjs(base).then(function (lib) {
        // pdf.js takes the bytes over, so it gets a copy: the original is needed for writing.
        return lib.getDocument({ data: bytes.slice(), wasmUrl: base + 'wasm/', isEvalSupported: false, verbosity: 0 }).promise;
      }).then(function (view) {
        // Locked against changes, though it opens: pdf-lib cannot write into it. Said now, not after the reading.
        return view.getMetadata().then(function (m) { return !!(m.info && m.info.EncryptFilterName); }, function () { return false; }).then(function (locked) {
          if (locked) throw problem('password');
          return { bytes: bytes, view: view, pages: view.numPages, name: pdf.length ? pdf[0].name : (files[0].name.replace(/\.[^.]+$/, '') + '.pdf'), read: [] };
        });
      }).catch(function (e) { throw e && typeof e.code === 'string' ? e : problem(e && e.name === 'PasswordException' ? 'password' : 'broken'); });
    });
  }
  function isPdf(f) { return f.type === 'application/pdf' || /\.pdf$/i.test(f.name); }
  function problem(code) { var e = new Error(code); e.code = code; return e; }

  // Photos become the pages of a new PDF, turned the way the phone held them.
  function fromPhotos(files) {
    var L = root.PDFLib;
    return L.PDFDocument.create().then(function (doc) {
      return files.reduce(function (chain, f) {
        return chain.then(function () { return createImageBitmap(f, { imageOrientation: 'from-image' }); }).then(function (b) {
          var k = Math.min(1, 3000 / Math.max(b.width, b.height)), c = canvas(b.width * k, b.height * k), x = c.getContext('2d');
          x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); b.close();
          return new Promise(function (ok) { c.toBlob(ok, 'image/jpeg', .88); }).then(function (j) { return j.arrayBuffer(); }).then(function (j) { return doc.embedJpg(j); }).then(function (img) {
            var a4 = c.width > c.height ? 841.89 : 595.28, w = a4, h = a4 * c.height / c.width, p = doc.addPage([w, h]); p.drawImage(img, { x: 0, y: 0, width: w, height: h });
          });
        }, function () { throw problem('broken'); });
      }, Promise.resolve()).then(function () { return doc.save(); });
    });
  }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }

  // ---------- one page ----------
  // Drawn as sharp as its own picture is, between 150 and 300 dots an inch.
  function draw(page, longest) {
    var one = page.getViewport({ scale: 1 }), scale = longest ? longest / Math.max(one.width, one.height) : 200 / 72, native = 0;
    return (longest ? Promise.resolve() : page.getOperatorList().then(function (ops) {
      ops.fnArray.forEach(function (f, i) { var a = ops.argsArray[i]; if ((f === OPS.image || f === OPS.mask) && a) { var w = a[1] || a[0] && a[0].width || 0; native = Math.max(native, Math.min(w, a[2] || a[0] && a[0].height || w)); } });
      if (native) scale = Math.min(300 / 72, Math.max(150 / 72, native / Math.min(one.width, one.height)));
      scale = Math.min(scale, 3400 / Math.max(one.width, one.height));
    })).then(function () {
      var v = page.getViewport({ scale: scale }), c = canvas(v.width, v.height);
      return page.render({ canvas: c, viewport: v, background: '#fff' }).promise.then(function () { return { canvas: c, viewport: v }; });
    });
  }
  var OPS = { image: 85, mask: 83 };

  function readPage(doc, n, options) {
    return doc.view.getPage(n).then(function (page) {
      return page.getTextContent().then(function (t) {
        var own = t.items.map(function (i) { return i.str; }).join(' ').replace(/\s+/g, ' ').trim();
        if (own.replace(/ /g, '').length >= 25) return { page: n, own: true, text: own, lines: [], words: own.split(' ').length };
        return draw(page).then(function (d) {
          return root.ArabicOcr.read(d.canvas, d.canvas.width, d.canvas.height, { base: options.base, core: core(), lane: options.lane, progress: function (p, s) { if (options.progress && s === 'recognizing text') options.progress(n, p); } }).then(function (r) {
            var k = 1 / r.prepared.scale, m = r.prepared.margin, w = d.canvas.width, h = d.canvas.height, count = 0;
            r.prepared.canvas.width = d.canvas.width = 0; // give the memory back at once
            // Boxes as parts of the page's width and height, so that they fit any size the page is drawn at.
            var lines = r.lines.map(function (l) {
              count += l.words.length;
              return {
                gap: l.gap, base: l.base && [((l.base.x0 - m) * k) / w, ((l.base.y0 - m) * k) / h, ((l.base.x1 - m) * k) / w, ((l.base.y1 - m) * k) / h],
                words: l.words.map(function (x) { return { text: x.text, sure: x.sure, box: [((x.box[0] - m) * k) / w, ((x.box[1] - m) * k) / h, x.box[2] * k / w, x.box[3] * k / h] }; })
              };
            });
            return { page: n, own: false, text: r.text, lines: lines, words: count, sure: r.sure };
          });
        });
      }).then(function (r) { page.cleanup(); return r; });
    });
  }

  // ---------- writing ----------
  var MIRROR = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '«': '»', '»': '«', '<': '>', '>': '<' };
  // A PDF keeps Arabic the way it stands on paper, from the left; readers turn it round. Numbers inside keep their own direction.
  function onPaper(t) {
    if (!/[\u0590-\u06ff\u0750-\u077f]/.test(t.replace(/[٠-٩۰-۹]/g, ''))) return t;
    return (t.match(/[0-9٠-٩A-Za-z@.,:\/%٪+-]*[0-9٠-٩A-Za-z@%٪]|[\s\S]/g) || []).reverse().map(function (r) { return r.length === 1 ? MIRROR[r] || r : r; }).join('');
  }
  function hex(s) { var o = ''; for (var i = 0; i < s.length; i++) o += ('000' + s.charCodeAt(i).toString(16)).slice(-4); return o; }
  function num(v) { return (Math.round(v * 1000) / 1000).toString(); }

  // Tesseract's own font without shapes (pdf.ttf, Apache-2.0): every letter is the same empty box, half as wide as it is high.
  var GLYPHLESS = 'AAEAAAAKAIAAAwAgT1MvMlbeyJQAAAEoAAAAYGNtYXAACgA0AAABkAAAAB5nbHlmFSJBJAAAAbgAAAAYaGVhZAt48WUAAACsAAAANmhoZWEMAgQCAAAA5AAAACRobXR4BAAAAAAAAYgAAAAIbG9jYQAMAAAAAAGwAAAABm1heHAABAAFAAABCAAAACBuYW1l8usW2gAAAdAAAABLcG9zdAABAAEAAAIcAAAAIAABAAAAAQAAsJRxEF8PPPUEBwgAAAAAAM+a/G4AAAAA1MOn8gAAAAAEAAgAAAAAEAACAAAAAAAAAAEAAAgA//8AAAQAAAAAAAQAAAEAAAAAAAAAAAAAAAAAAAACAAEAAAACAAQAAQAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAwAAAZAABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAR09PRwBAAAAAAAAB//8AAAABAAGAAAAAAAAAAAAAAAAAAAABAAAAAAAABAAAAAAAAAIAAQAAAAAAFAADAAAAAAAUAAYACgAAAAAAAAAAAAAAAAAMAAAAAQAAAAAEAAgAAAMAADEhESEEAPwACAAAAAADACoAAAADAAAABQAWAAAAAQAAAAAABQALABYAAwABBAkABQAWAAAAVgBlAHIAcwBpAG8AbgAgADEALgAwVmVyc2lvbiAxLjAAAAEAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAA=';
  function font(doc) {
    var L = root.PDFLib, x = doc.context, raw = atob(GLYPHLESS), ttf = new Uint8Array(raw.length), map = new Uint8Array(131072), i;
    for (i = 0; i < raw.length; i++) ttf[i] = raw.charCodeAt(i);
    for (i = 1; i < map.length; i += 2) map[i] = 1;
    var file = x.register(x.flateStream(ttf, { Length1: ttf.length })), gid = x.register(x.flateStream(map));
    var uni = x.register(x.flateStream('/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identify-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n1 beginbfrange\n<0000> <FFFF> <0000>\nendbfrange\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n'));
    var desc = x.register(x.obj({ Type: 'FontDescriptor', FontName: 'GlyphLessFont', Ascent: 1000, CapHeight: 1000, Descent: -1, Flags: 5, FontBBox: [0, 0, 500, 1000], ItalicAngle: 0, StemV: 80, FontFile2: file }));
    var info = x.obj({ Supplement: 0 }); info.set(L.PDFName.of('Registry'), L.PDFString.of('Adobe')); info.set(L.PDFName.of('Ordering'), L.PDFString.of('Identity'));
    var cid = x.obj({ Type: 'Font', Subtype: 'CIDFontType2', BaseFont: 'GlyphLessFont', CIDToGIDMap: gid, DW: 500, FontDescriptor: desc }); cid.set(L.PDFName.of('CIDSystemInfo'), info);
    return x.register(x.obj({ Type: 'Font', Subtype: 'Type0', BaseFont: 'GlyphLessFont', Encoding: 'Identity-H', DescendantFonts: [x.register(cid)], ToUnicode: uni }));
  }

  // The words of one page as PDF drawing commands. W and H: the page as it is shown, in points; t: pdf.js' way from there to the paper.
  function layer(lines, W, H, t) {
    var det = t[0] * t[3] - t[1] * t[2], a = t[3] / det, b = -t[1] / det, c = -t[2] / det, d = t[0] / det, e = -(t[4] * a + t[5] * c), f = -(t[4] * b + t[5] * d);
    var s = 'q ' + [a, b, -c, -d, e, f].map(num).join(' ') + ' cm\nBT 3 Tr\n';
    lines.forEach(function (l) {
      var ws = l.words.map(function (w) { return { text: w.text, x: w.box[0] * W, y: w.box[1] * H, w: w.box[2] * W, h: w.box[3] * H }; }).filter(function (w) { return w.w > 0 && w.h > 0; }).sort(function (p, q) { return p.x - q.x; });
      if (!ws.length) return;
      var tall = ws.map(function (w) { return w.h; }).sort(function (p, q) { return p - q; }), h = Math.max(2, tall[Math.floor(tall.length * .75)] * 1.1), from = ws[0].x, to = ws[ws.length - 1].x + ws[ws.length - 1].w, slope = 0, foot;
      // A page that went into the scanner at a slant: the words follow their line.
      if (l.base && to - from > 6 * h) { slope = ((l.base[3] - l.base[1]) * H) / Math.max(1, (l.base[2] - l.base[0]) * W); if (Math.abs(slope) > .12 || Math.abs(slope) < .003) slope = 0; }
      if (slope) { var mid = ws.map(function (w) { return w.y + w.h / 2 - slope * (w.x + w.w / 2 - from); }).sort(function (p, q) { return p - q; }); foot = mid[mid.length >> 1] + h / 2; }
      else foot = Math.min(Math.max.apply(null, ws.map(function (w) { return w.y + w.h; })), ws.map(function (w) { return w.y + w.h / 2; }).sort(function (p, q) { return p - q; })[ws.length >> 1] + h * .62);
      var r = Math.atan(slope), cos = Math.cos(r), sin = Math.sin(r);
      s += '/AhOcr ' + num(h) + ' Tf\n';
      ws.forEach(function (w, i) {
        var next = ws[i + 1], wide = w.w, gap = 0, text = onPaper(w.text);
        // Words close up to a narrow space: a reader that sees a wide one starts a new column there.
        if (next) { gap = next.x - w.x - w.w; if (gap < 1.2 * h) { gap = .2 * h; wide = Math.max(w.w * .5, next.x - gap - w.x); } }
        s += num(100 * wide / (text.length * .5 * h)) + ' Tz ' + num(cos) + ' ' + num(-sin) + ' ' + num(sin) + ' ' + num(cos) + ' ' + num(w.x) + ' ' + num(-(foot + slope * (w.x - from))) + ' Tm <' + hex(text) + '> Tj\n';
        if (next) s += num(100 * gap / (.5 * h)) + ' Tz <0020> Tj\n';
      });
    });
    return s + 'ET Q\n';
  }

  function write(doc) {
    var L = root.PDFLib;
    return L.PDFDocument.load(doc.bytes, { updateMetadata: false }).then(function (out) {
      var f = null;
      return doc.read.filter(function (r) { return r && !r.own && r.words; }).reduce(function (chain, r) {
        return chain.then(function () { return doc.view.getPage(r.page); }).then(function (p) {
          f = f || font(out); var v = p.getViewport({ scale: 1 }), node = out.getPage(r.page - 1).node, x = out.context;
          node.normalize(); node.setFontDictionary(L.PDFName.of('AhOcr'), f);
          var q = x.register(x.stream('q\n')), text = x.register(x.flateStream('\nQ\n' + layer(r.lines, v.width, v.height, v.transform)));
          node.wrapContentStreams(q, text);
        });
      }, Promise.resolve()).then(function () { return out.save(); });
    }).then(function (b) { return new Blob([b], { type: 'application/pdf' }); }, function (e) { throw problem(/encrypt/i.test(e && e.message) ? 'password' : 'broken'); });
  }

  // ---------- the whole document ----------
  // options: { base, lanes, page: function (n, part), done: function (result, finished, all), stop: function () -> true when the reader pressed stop }
  function make(doc, options) {
    options = options || {}; var base = options.base || here, next = 1, finished = 0, lanes = Math.min(doc.pages, options.lanes || lanesHere());
    function lane(i) {
      if (next > doc.pages || (options.stop && options.stop())) return Promise.resolve();
      var n = next++;
      return readPage(doc, n, { base: base, lane: i, progress: options.page }).then(function (r) { doc.read[n - 1] = r; finished++; if (options.done) options.done(r, finished, doc.pages); return lane(i); });
    }
    return Promise.all([script(base + 'tesseract.min.js'), script(base + 'arabic-digits.js'), script(base + 'arabic-ocr.js')]).then(function () {
      var all = []; for (var i = 0; i < lanes; i++) all.push(lane(i)); return Promise.all(all);
    }).then(function () { return root.ArabicOcr.close(); }).then(function () { return write(doc); });
  }
  function lanesHere() { var cores = navigator.hardwareConcurrency || 2, memory = navigator.deviceMemory || 4; return cores >= 8 && memory >= 8 ? 3 : cores >= 4 && memory >= 4 ? 2 : 1; }

  function text(doc) { return doc.read.filter(Boolean).map(function (r) { return r.text; }).join('\n\n'); }

  root.SearchablePdf = { open: open, make: make, text: text, draw: draw, lanes: lanesHere };
})(typeof window !== 'undefined' ? window : globalThis);
