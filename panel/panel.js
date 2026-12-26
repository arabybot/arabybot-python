/*
 * The panel that sends WhatsApp messages from a ticket. It knows nothing about the help desk it runs in: `Desk` below
 * brings the customer's phone and name, and carries every call to ArabyBot through the help desk's own server, which
 * puts the send key in. The key never reaches this page.
 */
(function () {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  let T = {}, templates = [], ticket = { id: '', phone: '', name: '' }, sent = [];

  function t(key, values) {
    let text = T[key] || key;
    Object.keys(values || {}).forEach(function (name) { text = text.split('{' + name + '}').join(values[name]); });
    return text;
  }

  function note(text, kind) {
    const box = $('note');
    box.textContent = text;
    box.className = 'note' + (kind ? ' ' + kind : '');
    box.hidden = !text;
    Desk.fit();
  }

  // the answer's own words: ArabyBot writes every refusal in Arabic and in English
  function reason(body) {
    if (!body) { return t('error.unreachable'); }
    return (Desk.locale === 'ar' ? body.message : body.message_en) || body.message_en || body.message || t('error.unknown');
  }

  // {{1}}, {{2}}… or {{name}}, each once and in the order of the text
  function variables(body) {
    const names = [], rule = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g;
    let found;
    while ((found = rule.exec(body || ''))) { if (names.indexOf(found[1]) < 0) { names.push(found[1]); } }
    return names.every(function (n) { return /^\d+$/.test(n); }) ? names.sort(function (a, b) { return a - b; }) : names;
  }

  function current() { return templates[Number($('template').value)] || null; }

  function draw() {
    const template = current(), box = $('values'), kept = {};
    if (!template) { return; }
    Array.prototype.forEach.call(box.querySelectorAll('input'), function (i) { kept[i.name] = i.value; });
    box.textContent = '';
    variables(template.body).forEach(function (name, index) {
      const label = document.createElement('label'), caption = document.createElement('span'), input = document.createElement('input');
      label.className = 'field';
      caption.textContent = t('value', { name: '\u2066{{' + name + '}}\u2069' });
      input.name = name; input.type = 'text'; input.dir = 'auto'; input.required = true; input.maxLength = 1024;
      input.value = kept[name] || (index === 0 ? ticket.name : '');
      input.addEventListener('input', preview);
      label.appendChild(caption); label.appendChild(input); box.appendChild(label);
    });
    if (template.header) { box.insertBefore(field('header', t('header.' + template.header)), box.firstChild); }
    for (let i = 0; i < template.buttons; i++) { box.appendChild(field('button', t('button'))); }
    preview();
  }

  function field(name, text) {
    const label = document.createElement('label'), caption = document.createElement('span'), input = document.createElement('input');
    label.className = 'field'; caption.textContent = text;
    input.dataset.part = name; input.type = 'text'; input.dir = 'auto'; input.required = true;
    label.appendChild(caption); label.appendChild(input);
    return label;
  }

  function preview() {
    const template = current(), bubble = $('bubble'), values = {};
    Array.prototype.forEach.call($('values').querySelectorAll('input[name]'), function (i) { values[i.name] = i.value.trim(); });
    bubble.textContent = '';
    String(template.body || '').split(/(\{\{\s*[A-Za-z0-9_]+\s*\}\})/).forEach(function (piece) {
      const name = (/^\{\{\s*([A-Za-z0-9_]+)\s*\}\}$/.exec(piece) || [])[1];
      if (!name) { bubble.appendChild(document.createTextNode(piece)); return; }
      if (values[name]) { bubble.appendChild(document.createTextNode(values[name])); return; }
      const gap = document.createElement('b');
      gap.textContent = '{{' + name + '}}';
      bubble.appendChild(gap);
    });
    Desk.fit();
  }

  function mode() { return document.querySelector('input[name=mode]:checked').value; }

  function show() {
    const text = mode() === 'text';
    $('part-template').hidden = text;
    $('part-text').hidden = !text;
    note('');
  }

  // one id for one click: if the answer is lost and the agent presses again, ArabyBot sends nothing twice
  let pending = null;
  function reference(message) {
    const key = JSON.stringify(message);
    if (!pending || pending.key !== key) { pending = { key: key, id: 'desk-' + ticket.id + '-' + Date.now().toString(36) }; }
    return pending.id;
  }

  function send(event) {
    event.preventDefault();
    const phone = $('phone').value.replace(/[^\d+]/g, ''), message = { to: phone };
    let missing = null;
    if (phone.replace(/\D/g, '').length < 8) {
      $('phone').setAttribute('aria-invalid', 'true');
      note(t('error.phone'), 'bad'); $('phone').focus();
      return;
    }

    if (mode() === 'text') {
      message.text = $('text').value.trim();
      if (!message.text) { missing = $('text'); }
    } else {
      const template = current(), named = {}, inOrder = [];
      message.template = template.name;
      message.language = template.language;
      Array.prototype.forEach.call($('values').querySelectorAll('input[name]'), function (i) {
        const value = i.value.trim();
        if (!value) { i.setAttribute('aria-invalid', 'true'); missing = missing || i; }
        inOrder.push(value); named[i.name] = value;
      });
      if (inOrder.length) { message.variables = Object.keys(named).every(function (n) { return /^\d+$/.test(n); }) ? inOrder : named; }
      Array.prototype.forEach.call($('values').querySelectorAll('[data-part]'), function (i) {
        const value = i.value.trim();
        if (!value) { i.setAttribute('aria-invalid', 'true'); missing = missing || i; }
        if (i.dataset.part === 'header') { message.header = value; } else { (message.buttons = message.buttons || []).push(value); }
      });
    }
    if (missing) { note(t('error.empty'), 'bad'); missing.focus(); return; }

    message.reference = reference(message);
    const from = ticket.id;
    $('send').disabled = true;
    note(t('sending'));
    Desk.call('POST', message.text ? '/messages/text' : '/messages/template', message).then(function (body) {
      $('send').disabled = false;
      if (ticket.id !== from) { return; } // the agent has gone on to another ticket
      if (!body || !body.success) { note(reason(body), 'bad'); return; }
      pending = null;
      note(body.status === 'queued' ? t('done.queued') : t('done.sent'), 'good');
      $('text').value = '';
      sent.unshift({ id: body.id, label: message.text ? message.text.slice(0, 60) : message.template, status: body.status });
      drawSent();
      follow(body.id, 0);
    }, function () {
      $('send').disabled = false;
      if (ticket.id === from) { note(t('error.unreachable'), 'bad'); }
    });
  }

  // delivered and read come a little later: asked four times, further apart each time, then left alone
  function follow(id, turn) {
    const waits = [4, 10, 30, 90];
    if (turn >= waits.length) { return; }
    setTimeout(function () {
      Desk.call('GET', '/messages/' + id).then(function (body) {
        const row = sent.filter(function (s) { return s.id === id; })[0];
        if (body && body.success && row) {
          row.status = body.status;
          if (body.status === 'failed' && body.error) { note(body.error.message || t('error.unknown'), 'bad'); }
          drawSent();
        }
        if (!body || ['read', 'failed'].indexOf(body.status) < 0) { follow(id, turn + 1); }
      }, function () { follow(id, turn + 1); });
    }, waits[turn] * 1000);
  }

  function drawSent() {
    const box = $('list');
    box.textContent = '';
    sent.slice(0, 5).forEach(function (item) {
      const li = document.createElement('li'), name = document.createElement('span'), state = document.createElement('span');
      name.textContent = item.label; name.dir = 'auto';
      state.textContent = t('state.' + item.status); state.className = 'state ' + item.status;
      li.appendChild(name); li.appendChild(state); box.appendChild(li);
    });
    $('sent').hidden = !sent.length;
    Desk.fit();
  }

  // no key yet, or one that ArabyBot no longer knows: say how to add it instead of only refusing
  function setup() {
    note('');
    $('form').hidden = true;
    $('setup-paste').textContent = t('setup.' + Desk.name);
    $('setup-help').href = 'https://arabybot.com/developers?lang=' + Desk.locale;
    $('setup').hidden = false;
    Desk.fit();
  }

  function load() {
    Desk.call('GET', '/templates').then(function (body) {
      $('app').removeAttribute('aria-busy');
      if (body && ['NO_KEY', 'INVALID_KEY'].indexOf(body.error_code) >= 0) { setup(); return; }
      if (!body || !body.success) { note(reason(body), 'bad'); return; }
      // `example` shows what a template needs. A map, cards, a countdown or an appointment are not filled in from a ticket,
      // and a sign-in code is written by a program, never by an agent.
      templates = (body.templates || []).filter(function (x) {
        const needs = x.example || {};
        return x.status === 'APPROVED' && x.category !== 'AUTHENTICATION' && !needs.cards && !needs.booking && !needs.offer_ends && !(needs.header && needs.header.latitude);
      }).map(function (x) {
        const needs = x.example || {}, link = needs.header;
        x.header = link ? (/^https?:/.test(typeof link === 'string' ? link : link.link || '') ? 'file' : 'text') : '';
        x.buttons = (needs.buttons || []).length;
        return x;
      });
      const select = $('template');
      templates.forEach(function (x, i) {
        const option = document.createElement('option');
        option.value = String(i); option.textContent = x.name + ' (' + x.language + ')';
        select.appendChild(option);
      });
      $('form').hidden = false;
      if (!templates.length) {
        document.querySelector('input[value=text]').checked = true;
        document.querySelector('input[value=template]').disabled = true;
        show(); note(t('no.templates'));
        return;
      }
      note('');
      draw();
    }, function () { $('app').removeAttribute('aria-busy'); note(t('error.unreachable'), 'bad'); });
  }

  Desk.ready().then(function (start) {
    T = start.strings; ticket = start.ticket;
    document.documentElement.lang = Desk.locale;
    document.documentElement.dir = Desk.locale === 'ar' ? 'rtl' : 'ltr';
    Array.prototype.forEach.call(document.querySelectorAll('[data-t]'), function (e) { e.textContent = t(e.dataset.t); });
    $('modes').setAttribute('aria-label', t('mode'));
    $('phone').value = ticket.phone;
    $('template').addEventListener('change', draw);
    $('form').addEventListener('submit', send);
    // once a marked field is being filled in, its mark and the complaint about it go
    $('form').addEventListener('input', function (event) {
      if (event.target.getAttribute('aria-invalid') !== 'true') { return; }
      event.target.removeAttribute('aria-invalid');
      if (!document.querySelector('[aria-invalid=true]')) { note(''); }
    });
    Array.prototype.forEach.call(document.querySelectorAll('input[name=mode]'), function (i) { i.addEventListener('change', show); });
    // a help desk that keeps the panel open from one ticket to the next says so: nothing of the last customer stays
    Desk.onTicket = function (next) {
      ticket = next; pending = null; sent = [];
      $('phone').value = ticket.phone;
      $('text').value = '';
      $('values').textContent = '';
      note('');
      drawSent();
      draw();
    };
    note(t('loading'));
    load();
  }).catch(function () {
    T = STRINGS[Desk.locale] || STRINGS.en;
    $('app').removeAttribute('aria-busy');
    note(t('error.open'), 'bad');
  });
})();
