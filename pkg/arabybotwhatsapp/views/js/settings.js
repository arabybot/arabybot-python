/**
 * ArabyBot WhatsApp for PrestaShop: the settings page.
 *
 * @author    ArabyBot <support@arabybot.com>
 * @copyright 2026 ArabyBot
 * @license   https://www.gnu.org/licenses/gpl-3.0.html GPL-3.0-or-later
 */
(function () {
  var D = JSON.parse(document.getElementById('abwa-data').textContent), T = D.text, box = document.getElementById('abwa');
  box.dir = T.dir;
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === 'on') { Object.keys(attrs.on).forEach(function (n) { e.addEventListener(n, attrs.on[n]); }); } else if (k in e && k !== 'list' && k !== 'form') { e[k] = attrs[k]; } else { e.setAttribute(k, attrs[k]); } });
    (Array.isArray(kids) ? kids : kids === undefined ? [] : [kids]).forEach(function (c) { if (c !== null) { e.append(c); } });
    return e;
  }
  function ask(link, body) {
    return fetch(D.links[link], { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }).then(function (r) { return r.json(); }).catch(function () { return { error: T.broken, reason: 'broken' }; });
  }
  function say(where, text, bad) { where.replaceChildren(el('div', { className: 'say' + (bad ? ' bad' : ''), role: bad ? 'alert' : 'status' }, text)); }
  function select(id, options, value, change) {
    var s = el('select', { id: id, on: { change: change || function () {} } }, options.map(function (o) { return el('option', { value: o[0] }, o[1]); }));
    s.value = value; return s;
  }
  function field(id, label, input, help) { return el('div', {}, [el('label', { htmlFor: id }, label), input, el('p', { className: 'wrong', id: 'wrong-' + id, hidden: true }), help ? el('p', { className: 'soft' }, help) : null]); }
  var two = function (code) { code = String(code).slice(0, 2).toLowerCase(); return D.ready[code] ? code : 'en'; };
  var known = null;

  // The connection
  var state = el('div'), key = el('input', { type: 'text', id: 'key', autocomplete: 'off', spellcheck: false, dir: 'ltr', placeholder: 'abk_…' });
  var from = select('from', [['', T.fromFirst]].concat(D.from ? [[D.from, '+' + D.from]] : []), D.from);
  var status = el('input', { type: 'checkbox', checked: !!D.status, id: 'status' });
  var check = el('button', { type: 'button', on: { click: function () { connect(true); } } }, T.check);
  box.append(el('section', {}, [
    el('h2', {}, T.connection),
    D.key ? null : el('p', {}, [T.start + ' ', el('a', { href: 'https://arabybot.com/integrations/prestashop', target: '_blank', rel: 'noopener' }, T.guide)]),
    el('label', { className: 'tick' }, [status, el('span', {}, T.enabled)]),
    el('div', { className: 'two' }, [field('key', T.key, key, D.key ? T.keySaved + ' ' + D.key + '. ' + T.keyHelp : null), field('from', T.from, from)]),
    check, state,
    D.phoneOptional ? el('p', { className: 'soft', style: 'margin:12px 0 0' }, T.phoneOptional) : null
  ]));

  // The messages
  var rows = {}, list = el('section', {}, [el('h2', {}, T.messages), el('p', { className: 'soft' }, T.messagesHelp)]);
  var notify = el('input', { type: 'checkbox', checked: !!D.notify, id: 'notify' }), owners = el('input', { type: 'text', id: 'owners', value: D.owners, dir: 'ltr', inputMode: 'tel', placeholder: '201001234567' });
  var ticks = D.statuses.map(function (s) { return el('input', { type: 'checkbox', value: String(s.id), checked: D.only.indexOf(s.id) >= 0 }); });
  Object.keys(D.defaults).forEach(function (kind) {
    var m = D.messages[kind], r = rows[kind] = { on: el('input', { type: 'checkbox', checked: !!m.on, id: 'on-' + kind }), chosen: {}, fields: m.fields.slice(), places: el('div', { className: 'places' }), selects: {}, wrong: el('p', { className: 'wrong', id: 'wrong-' + kind, hidden: true }) };
    D.languages.forEach(function (l) {
      r.chosen[l.code] = m.templates[l.code] || '';
      r.selects[l.code] = select('t-' + kind + '-' + l.code, [['', T.none]].concat(r.chosen[l.code] ? [[r.chosen[l.code], r.chosen[l.code].replace('|', ' · ')]] : []), r.chosen[l.code], function () { r.chosen[l.code] = this.value; places(kind); });
    });
    var codes = []; D.languages.forEach(function (l) { if (codes.indexOf(two(l.code)) < 0) { codes.push(two(l.code)); } });
    var ready = el('details', {}, [el('summary', {}, T.readyTitle), el('p', { className: 'soft' }, [T.readyHelp + ' ', el('code', { dir: 'ltr' }, D.ready.en[kind][0])])].concat(codes.map(function (c) {
      var text = D.ready[c][kind][1], copy = el('button', { type: 'button', on: { click: function () { navigator.clipboard.writeText(text).then(function () { copy.textContent = T.copied; setTimeout(function () { copy.textContent = T.copy; }, 1500); }); } } }, T.copy);
      return el('div', {}, [el('pre', { dir: c === 'ar' ? 'rtl' : 'ltr' }, text), el('div', { className: 'row1' }, [copy, el('span', { className: 'soft' }, [T.samplesHelp + ' ', el('bdi', { dir: c === 'ar' ? 'rtl' : 'ltr' }, D.defaults[kind].map(function (f, i) { return el('span', { className: 'one' }, [el('bdi', { dir: 'ltr' }, '{{' + (i + 1) + '}}'), ' ', el('bdi', {}, D.samples[c][f])]); }))])])]);
    })));
    var to = el('input', { type: 'text', id: 'to-' + kind, dir: 'ltr', inputMode: 'tel', placeholder: '201001234567', 'aria-label': T.testTo }), lang = select('l-' + kind, D.languages.map(function (l) { return [l.code, l.name]; }), (D.languages[0] || {}).code), out = el('div');
    var go = el('button', { type: 'button', on: { click: function () { go.disabled = true; ask('test', { kind: kind, to: to.value, code: lang.value }).then(function (a) { go.disabled = false; say(out, a.sent ? T.sent : a.reason === 'testMissing' ? T.testMissing : T.notSent + ' ' + a.error, !a.sent); }); } } }, T.send);
    list.append(el('div', { className: 'msg', 'data-kind': kind }, [
      el('header', {}, [r.on, el('div', {}, [el('h3', {}, el('label', { htmlFor: 'on-' + kind, style: 'margin:0' }, T.kinds[kind][0])), el('p', { className: 'soft' }, T.kinds[kind][1])])]), r.wrong,
      el('div', { className: 'in' }, [
        kind === 'owner' ? field('owners', T.owners, owners, T.ownersHelp) : null,
        el('div', { className: 'two' }, D.languages.map(function (l) { return field('t-' + kind + '-' + l.code, T.template + (D.languages.length > 1 ? ' · ' + l.name : ''), r.selects[l.code]); })),
        r.places, ready, el('details', {}, [el('summary', {}, T.test), el('p', { className: 'soft' }, T.testHelp), el('div', { className: 'row1' }, [to, D.languages.length > 1 ? lang : null, go]), out])
      ])
    ]));
    if (kind === 'status') {
      list.append(el('div', { className: 'msg' }, [el('h3', {}, T.onlyFor), el('div', { className: 'in' }, [el('label', { className: 'tick' }, [notify, el('span', {}, T.notify)]), el('details', { open: D.only.length > 0 }, [el('summary', {}, T.only), el('p', { className: 'soft' }, T.onlyHelp), el('div', { className: 'two', style: 'gap:2px 16px' }, D.statuses.map(function (s, i) { return el('label', { className: 'tick' }, [ticks[i], el('span', {}, s.name)]); }))])])]));
    }
  });
  box.append(list);

  function places(kind) {
    var r = rows[kind], t = null;
    D.languages.forEach(function (l) { t = t || (known && known[r.chosen[l.code]]) || null; });
    r.places.replaceChildren();
    if (!t || !t.count) { return; }
    r.places.append(el('p', { className: 'soft', style: 'width:100%;margin:0' }, T.places));
    for (var i = 0; i < t.count; i++) {
      (function (i) {
        r.fields[i] = r.fields[i] || D.defaults[kind][i] || 'number';
        var id = 'f-' + kind + '-' + i;
        r.places.append(el('span', {}, [el('label', { htmlFor: id, style: 'margin:0' }, '{{' + (t.names ? t.names[i] : i + 1) + '}}'), select(id, D.fields.map(function (f) { return [f, T.fields[f]]; }), r.fields[i], function () { r.fields[i] = this.value; })]));
      })(i);
    }
    r.fields.length = t.count;
  }

  function connect(byHand) {
    if (!D.key && !key.value.trim()) { return; }
    check.disabled = true;
    ask('connect', { key: key.value.trim(), from: from.value }).then(function (a) {
      check.disabled = false;
      if (a.error !== undefined) { say(state, a.reason === 'broken' ? a.error : T.problem + ' ' + a.error, true); return; }
      known = a.templates;
      say(state, T.connected + ' ' + a.numbers.map(function (n) { return '\u2066+' + n.number + (n.name ? ' (' + n.name + ')' : '') + '\u2069'; }).join(T.dir === 'rtl' ? '، ' : ', '));
      var now = from.value;
      from.replaceChildren(el('option', { value: '' }, T.fromFirst)); a.numbers.forEach(function (n) { from.append(el('option', { value: n.number }, '+' + n.number + (n.name ? ' · ' + n.name : ''))); }); from.value = now; if (from.selectedIndex < 0) { from.value = ''; }
      Object.keys(rows).forEach(function (kind) {
        var r = rows[kind];
        D.languages.forEach(function (l) {
          var s = r.selects[l.code], names = Object.keys(known).sort(function (x, y) { return (known[y].language.slice(0, 2) === two(l.code)) - (known[x].language.slice(0, 2) === two(l.code)) || (x < y ? -1 : 1); });
          s.replaceChildren(el('option', { value: '' }, T.none));
          names.forEach(function (n) { s.append(el('option', { value: n }, known[n].name + ' · ' + known[n].language + (known[n].status === 'PENDING' ? ' (' + T.pending + ')' : ''))); });
          if (!r.chosen[l.code]) { names.forEach(function (n) { if (!r.chosen[l.code] && known[n].name === D.ready.en[kind][0] && known[n].language.slice(0, 2) === two(l.code)) { r.chosen[l.code] = n; } }); }
          s.value = r.chosen[l.code]; if (s.selectedIndex < 0) { s.value = ''; r.chosen[l.code] = ''; }
        });
        places(kind);
      });
    });
  }

  // Save
  var said = el('div', { style: 'flex:1 1 260px' }), save = el('button', { type: 'button', className: 'main', id: 'abwa-save', on: { click: function () {
    var messages = {}; Object.keys(rows).forEach(function (k) { messages[k] = { on: rows[k].on.checked, templates: rows[k].chosen, fields: rows[k].fields }; });
    save.disabled = true; box.querySelectorAll('.wrong').forEach(function (w) { w.hidden = true; });
    ask('save', { status: status.checked, key: key.value.trim(), from: from.value, notify: notify.checked, only: ticks.filter(function (t) { return t.checked; }).map(function (t) { return t.value; }), owners: owners.value, messages: messages }).then(function (a) {
      save.disabled = false;
      if (a.errors) { var first = null; Object.keys(a.errors).forEach(function (k) { var w = document.getElementById('wrong-' + k); if (w) { w.textContent = T[a.errors[k]]; w.hidden = false; first = first || w; } }); say(said, a.errors.all ? T[a.errors.all] : first ? first.textContent : T.broken, true); if (first) { first.scrollIntoView({ block: 'center' }); } return; }
      if (a.error) { say(said, a.error, true); return; }
      if (key.value.trim()) { D.key = a.key; key.value = ''; key.placeholder = '…' + a.key; }
      if (a.cron) { cron.textContent = a.cron; }
      say(said, status.checked ? T.saved : T.savedOff); connect();
    });
  } } }, T.save);
  box.append(el('div', { className: 'bar' }, [save, said]));

  // The log
  var table = el('div'), cron = el('code', { className: 'addr' }, D.links.cron);
  function log(rows) {
    if (!rows || !rows.length) { table.replaceChildren(el('p', { className: 'soft' }, T.logEmpty)); return; }
    table.replaceChildren(el('table', {}, [el('thead', {}, el('tr', {}, [T.order, T.message, T.state, T.time].map(function (h) { return el('th', { scope: 'col' }, h); }))), el('tbody', {}, rows.map(function (r) {
      return el('tr', {}, [el('td', {}, r.link ? el('a', { href: r.link }, r.order) : r.order), el('td', {}, T.kinds[r.kind] ? T.kinds[r.kind][0] : r.kind), el('td', {}, T.states[r.status] + (r.reason && r.status !== 'sent' ? ': ' + (T.reasons[r.reason] || r.reason) : '')), el('td', { dir: 'ltr' }, r.at)]);
    }))]));
  }
  box.append(el('section', {}, [el('h2', {}, T.log), table, el('div', { className: 'row1' }, [
    el('button', { type: 'button', on: { click: function () { ask('log').then(function (a) { log(a.log); }); } } }, T.refresh),
    el('button', { type: 'button', on: { click: function () { ask('run').then(function (a) { log(a.log); }); } } }, T.run)
  ]), el('p', { className: 'soft' }, T.cron), cron]));
  log(D.log); connect();
})();
