/* ArabyHost Domain Watch: the pages inside Shopify admin. MIT licence. */
(() => {
  'use strict';

  const start = JSON.parse(document.getElementById('start').textContent);
  const app = document.getElementById('app');
  const TONES = { ok: 'success', info: 'info', unknown: 'neutral', warn: 'warning', bad: 'critical' };
  const RANK = { ok: 0, info: 1, unknown: 2, warn: 3, bad: 4 };
  let ui = start.ui;
  let state = null;
  let broken = false;
  let suggest = '';
  const looking = new Set();
  const failed = new Map();

  const fill = (text, values = {}) => text.replace(/\{(\w+)\}/g, (all, key) => (key in values ? values[key] : all));

  /** Builds an element. Text always goes in as text, never as markup. */
  const h = (tag, props, ...kids) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props || {})) {
      if (value === undefined || value === null || value === false) continue;
      if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? '' : String(value));
    }
    for (const kid of kids.flat()) {
      if (kid !== undefined && kid !== null && kid !== false) node.append(kid);
    }
    return node;
  };

  const badge = (level) => h('s-badge', { tone: TONES[level] }, ui[level]);
  const waiting = () => h('s-badge', { tone: 'neutral' }, ui.checking);
  const ltr = (text) => h('span', { dir: 'ltr', class: 'name' }, text);

  /* ---------- talking to the server and to Shopify ---------- */

  const call = async (what, body = {}) => {
    const answer = await fetch('/api/' + what, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    let data = {};
    try {
      data = await answer.json();
    } catch {
      /* An answer that is not JSON counts as a failure below. */
    }
    if (!answer.ok || data.error) throw Object.assign(new Error(data.error || 'failed'), { code: ui[data.error] ? data.error : 'failed' });
    return data;
  };

  /** The store's own domain, asked from Shopify by this page. The server never holds a key to the store. */
  const store = async () => {
    try {
      const answer = await fetch('shopify:admin/api/graphql.json', { method: 'POST', body: JSON.stringify({ query: '{ shop { name primaryDomain { host } } }' }) });
      const shop = (await answer.json()).data.shop;
      return { name: shop.name, hosts: [shop.primaryDomain.host] };
    } catch {
      return {};
    }
  };

  const take = (data) => {
    if (data.ui) {
      ui = data.ui;
      state = data;
      document.documentElement.lang = data.language;
      document.documentElement.dir = data.rtl ? 'rtl' : 'ltr';
      document.title = ui.title;
      document.querySelector('#nav [rel=home]').textContent = ui.title;
      document.querySelector('#nav s-link:not([rel])').textContent = ui.settings;
    }
    if (data.domain) state.domains = state.domains.map((one) => (one.name === data.domain.name ? data.domain : one));
  };

  const find = (name) => state.domains.find((one) => one.name === name);

  const look = async (name, again = false) => {
    if (looking.has(name)) return;
    looking.add(name);
    failed.delete(name);
    draw();
    try {
      take(await call('look', { name, again }));
    } catch (error) {
      failed.set(name, error.code || 'failed');
    }
    looking.delete(name);
    draw();
  };

  const lookAtAll = () => {
    const now = Date.now() / 1000;
    for (const one of state.domains) if (!one.result || now - one.checked > 3600) look(one.name);
  };

  const open = async () => {
    broken = false;
    draw();
    try {
      const data = await call('open', { ...(await store()), locale: (window.shopify && shopify.config && shopify.config.locale) || document.documentElement.lang });
      suggest = data.suggest || '';
      take(data);
      draw();
      lookAtAll();
    } catch {
      broken = true;
      draw();
    }
  };

  /* ---------- the pages ---------- */

  const trouble = (text, action) =>
    h('s-banner', { tone: 'critical', heading: text }, action && h('s-button', { slot: 'secondary-actions', onclick: action }, ui.retry));

  const worst = (domains) => domains.reduce((level, one) => (one.result && RANK[one.result.level] > RANK[level] ? one.result.level : level), 'ok');

  /** The answer in one line, before the details. */
  const verdict = (icon, tone, title, text) =>
    h('s-section', { accessibilityLabel: title }, h('s-grid', { gridTemplateColumns: 'auto 1fr', gap: 'base', alignItems: 'center' }, h('s-icon', { type: icon, tone }), h('s-stack', { gap: 'small-400' }, h('s-heading', {}, title), h('s-text', { color: 'subdued' }, text))));

  const VERDICTS = {
    bad: () => verdict('alert-circle', 'critical', ui.some_bad, fill(ui.look_for, { mark: ui.bad })),
    warn: () => verdict('alert-triangle', 'warning', ui.some_warn, fill(ui.look_for, { mark: ui.warn })),
    unknown: () => verdict('info', 'info', ui.unknown, ui.unknown_text),
  };

  const summary = () => {
    const done = state.domains.filter((one) => one.result);
    if (state.domains.length === 0) return null;
    if (done.length === 0) return h('s-section', { heading: ui.none_yet }, h('s-spinner', { accessibilityLabel: ui.checking }));
    const level = worst(done);
    if (level === 'unknown') return verdict('info', 'info', ui.unknown, ui.unknown_text);
    if (RANK[level] < 3) return verdict('check-circle', 'success', ui.all_good, ui.all_good_text);
    const list = done.filter((one) => RANK[one.result.level] >= 3).sort((a, b) => RANK[b.result.level] - RANK[a.result.level]);
    return h(
      's-section',
      { heading: level === 'bad' ? ui.some_bad : ui.some_warn },
      h(
        's-stack',
        { gap: 'base' },
        list.map((one) => {
          const first = one.result.groups.flatMap((group) => group.findings).sort((a, b) => RANK[b.level] - RANK[a.level])[0];
          return h('s-stack', { direction: 'inline', gap: 'small-300 small', alignItems: 'center' }, badge(first.level), h('s-link', { href: '/domain?name=' + encodeURIComponent(one.name) }, ltr(one.shown)), h('s-text', {}, first.title));
        }),
      ),
    );
  };

  const cell = (one, key) => {
    if (looking.has(one.name)) return waiting();
    if (!one.result) return badge('unknown');
    const group = one.result.groups.find((some) => some.key === key);
    return group ? badge(group.level) : h('s-text', { color: 'subdued' }, '–');
  };

  const table = () =>
    h(
      's-section',
      { padding: 'none', accessibilityLabel: ui.domains },
      h(
        's-table',
        {},
        h(
          's-table-header-row',
          {},
          h('s-table-header', { listSlot: 'primary' }, ui.domain),
          h('s-table-header', { listSlot: 'inline' }, ui.state),
          h('s-table-header', { listSlot: 'labeled' }, ui.ends),
          h('s-table-header', { listSlot: 'labeled' }, ui.certificate),
          h('s-table-header', { listSlot: 'labeled' }, ui.email),
        ),
        h(
          's-table-body',
          {},
          state.domains.map((one) =>
            h(
              's-table-row',
              {},
              h('s-table-cell', {}, h('s-link', { href: '/domain?name=' + encodeURIComponent(one.name), accessibilityLabel: fill(ui.open, { name: one.shown }) }, ltr(one.shown))),
              h('s-table-cell', {}, looking.has(one.name) ? waiting() : badge(one.result ? one.result.level : 'unknown')),
              h('s-table-cell', {}, one.result ? h('s-stack', { gap: 'small-400' }, h('s-text', {}, one.result.ends || ui.not_published), one.result.left && h('s-text', { color: 'subdued' }, one.result.left)) : '–'),
              h('s-table-cell', {}, cell(one, 'certificate')),
              h('s-table-cell', {}, cell(one, 'mail')),
            ),
          ),
        ),
      ),
    );

  /* One box and one button. The report opens at once, with nothing else to set up. */
  const adder = () => {
    const first = state.domains.length === 0;
    const field = h('s-text-field', { label: ui.add_label, name: 'domain', placeholder: 'example.com', autocomplete: 'off', details: first ? undefined : ui.add_text });
    const button = h('s-button', { variant: first ? 'primary' : 'secondary' }, ui.add_button);
    const add = async () => {
      field.removeAttribute('error');
      if (!field.value || !field.value.trim()) return field.setAttribute('error', ui.bad_name);
      button.setAttribute('loading', '');
      try {
        const data = await call('add', { name: field.value });
        field.value = '';
        take(data);
        await go('/domain?name=' + encodeURIComponent(data.name));
        look(data.name);
      } catch (error) {
        button.removeAttribute('loading');
        field.setAttribute('error', fill(ui[error.code] || ui.failed, { most: state.most }));
      }
    };
    button.addEventListener('click', add);
    field.addEventListener('keydown', (event) => event.key === 'Enter' && add());
    return h('s-section', { heading: first ? ui.first : ui.add }, h('s-stack', { gap: 'base' }, first && h('s-paragraph', {}, ui.first_text), field, h('s-stack', { direction: 'inline' }, button)));
  };

  /** What a check looks at, for somebody who has not seen one yet. */
  const parts = () =>
    h(
      's-section',
      { heading: ui.parts },
      h(
        's-query-container',
        {},
        h(
          's-grid',
          { gridTemplateColumns: '@container (inline-size > 460px) 1fr 1fr, 1fr', gap: 'large' },
          [
            ['calendar', ui.registration, ui.part_registration],
            ['store', ui.store, ui.part_store],
            ['lock', ui.certificate, ui.part_certificate],
            ['email', ui.mail, ui.part_mail],
          ].map(([icon, title, text]) =>
            h('s-grid', { gridTemplateColumns: 'auto 1fr', gap: 'small', alignItems: 'start' }, h('s-icon', { type: icon }), h('s-stack', { gap: 'small-400' }, h('s-text', { type: 'strong' }, title), h('s-text', { color: 'subdued' }, text))),
          ),
        ),
      ),
    );

  const alertsCard = () => {
    const { on, email, confirmed } = state.alerts;
    if (!on) {
      return h('s-section', { slot: 'aside', heading: ui.alerts_off }, h('s-stack', { gap: 'base' }, h('s-paragraph', {}, ui.alerts_off_text), h('s-stack', { direction: 'inline' }, h('s-button', { href: '/settings', variant: state.domains.length ? 'primary' : 'secondary' }, ui.setup))));
    }
    return h(
      's-section',
      { slot: 'aside', heading: ui.alerts },
      h('s-stack', { gap: 'base' }, h('s-paragraph', {}, fill(confirmed ? ui.alerts_go : ui.alerts_wait, { email: '\u2066' + email + '\u2069' })), h('s-stack', { direction: 'inline' }, h('s-button', { href: '/settings' }, ui.settings))),
    );
  };

  const helpCard = () =>
    h('s-section', { slot: 'aside', accessibilityLabel: ui.help }, h('s-stack', { direction: 'inline', gap: 'base' }, h('s-link', { href: start.links.help[state.language] || start.links.help.en, target: '_blank' }, ui.help), h('s-link', { href: start.links.privacy, target: '_blank' }, ui.privacy)));

  const home = () => {
    const none = state.domains.length === 0;
    return h('s-page', { heading: ui.title }, none ? [adder(), parts()] : [summary(), table(), adder()], alertsCard(), none && storeCard(), helpCard());
  };

  /** A store on its myshopify.com address: the domain it connects later appears by itself. */
  const storeCard = () =>
    h('s-section', { slot: 'aside', heading: ui.empty }, h('s-stack', { gap: 'base' }, h('s-paragraph', {}, ui.empty_text), h('s-stack', { direction: 'inline' }, h('s-button', { href: 'shopify://admin/settings/domains', target: '_top' }, ui.open_domains))));

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      shopify.toast.show(ui.copied);
    } catch {
      shopify.toast.show(ui.copy_failed);
    }
  };

  const record = ([type, name, value]) => {
    const part = (label, text) => h('s-stack', { gap: 'small-400' }, h('s-text', { color: 'subdued' }, label), h('code', { dir: 'ltr' }, text));
    return h(
      's-query-container',
      {},
      h(
        's-box',
        { padding: 'small', background: 'subdued', borderRadius: 'base' },
        h(
          's-grid',
          { gridTemplateColumns: '@container (inline-size > 460px) auto 1fr auto, 1fr', gap: 'small base', alignItems: 'center' },
          h('s-stack', { direction: 'inline', gap: 'base' }, part(ui.record_type, type), part(ui.record_name, name)),
          part(ui.record_value, value),
          h('s-stack', { direction: 'inline' }, h('s-button', { icon: 'clipboard', accessibilityLabel: ui.copy + ' ' + value, onclick: () => copy(value) }, ui.copy)),
        ),
      ),
    );
  };

  const finding = (one) =>
    h('s-stack', { gap: 'small' }, h('s-stack', { direction: 'inline', gap: 'small', alignItems: 'center' }, badge(one.level), h('s-text', { type: 'strong' }, one.title)), h('s-paragraph', {}, one.text), one.records.map(record));

  const ownDate = (one) => {
    const field = h('s-date-field', { label: ui.date_label, name: 'date', value: one.ownDate || '' });
    const button = h('s-button', {}, ui.date_save);
    button.addEventListener('click', async () => {
      field.removeAttribute('error');
      if (!field.value) return field.setAttribute('error', ui.bad_date);
      button.setAttribute('loading', '');
      try {
        take(await call('date', { name: one.name, date: field.value }));
        shopify.toast.show(ui.saved);
        draw();
      } catch (error) {
        button.removeAttribute('loading');
        field.setAttribute('error', ui[error.code] || ui.failed);
      }
    });
    return h('s-stack', { gap: 'base' }, field, h('s-stack', { direction: 'inline' }, button));
  };

  const when = (seconds) => new Intl.DateTimeFormat({ ar: 'ar-EG-u-nu-latn', en: 'en-GB', fr: 'fr' }[state.language], { dateStyle: 'long', timeStyle: 'short' }).format(new Date(seconds * 1000));

  const domain = (one) => {
    const busy = looking.has(one.name);
    const TITLES = { registration: ui.registration, store: ui.store, certificate: ui.certificate, mail: ui.mail };
    const groups = one.result
      ? one.result.groups
          .filter((group) => group.findings.length)
          .map((group) => {
            const extra = [];
            if (group.key === 'registration') {
              if (one.result.registrar) extra.push(h('s-paragraph', { color: 'subdued' }, one.result.registrar));
              if (one.result.own || group.findings.some((some) => some.code === 'no_date')) extra.push(ownDate(one));
            }
            if (group.key === 'store' && RANK[group.level] >= 3) extra.push(h('s-stack', { direction: 'inline' }, h('s-button', { href: 'shopify://admin/settings/domains', target: '_top' }, ui.open_domains)));
            if (group.key === 'mail' && one.inStore) extra.push(h('s-stack', { direction: 'inline' }, h('s-button', { href: 'shopify://admin/settings/notifications', target: '_top' }, ui.open_notifications)));
            const parts = [];
            group.findings.forEach((some, i) => parts.push(i > 0 && h('s-divider'), finding(some)));
            return h('s-section', { heading: TITLES[group.key] }, h('s-stack', { gap: 'base' }, parts, extra));
          })
      : [];
    return h(
      's-page',
      { heading: one.shown },
      h('s-link', { slot: 'breadcrumb-actions', href: '/' }, ui.back),
      h('s-button', { slot: 'secondary-actions', loading: busy, onclick: () => look(one.name, true) }, ui.again),
      !one.inStore &&
        h(
          's-button',
          {
            slot: 'secondary-actions',
            onclick: async () => {
              try {
                take(await call('drop', { name: one.name }));
                shopify.toast.show(ui.removed);
                go('/');
              } catch {
                failed.set(one.name, 'failed');
                draw();
              }
            },
          },
          ui.remove,
        ),
      failed.has(one.name) && trouble(ui[failed.get(one.name)] || ui.failed),
      !one.result && busy && h('s-section', { heading: ui.none_yet }, h('s-spinner', { accessibilityLabel: ui.checking })),
      one.result && (VERDICTS[one.result.level] || (() => verdict('check-circle', 'success', ui.fine, ui.all_good_text)))(),
      groups,
      one.result && h('s-text', { color: 'subdued' }, fill(ui.checked, { time: when(one.checked) })),
    );
  };

  /* The settings use Shopify's own bar for saving, so nothing typed is lost by leaving the page. */
  const settings = () => {
    const before = { language: state.chosen || 'auto', on: state.alerts.on, email: state.alerts.email || suggest };
    const language = h(
      's-select',
      { label: ui.language, labelAccessibilityVisibility: 'exclusive', name: 'language', details: ui.language_text, value: before.language },
      h('s-option', { value: 'auto' }, ui.language_admin),
      h('s-option', { value: 'en' }, 'English'),
      h('s-option', { value: 'ar' }, 'العربية'),
      h('s-option', { value: 'fr' }, 'Français'),
    );
    const on = h('s-switch', { label: ui.alerts_on, name: 'alerts', details: ui.alerts_text, checked: before.on });
    const email = h('s-email-field', { label: ui.alerts_to, name: 'email', value: before.email, autocomplete: 'email' });
    const note = state.alerts.on && !state.alerts.confirmed;
    const save = h('button', { variant: 'primary' }, ui.save);
    const discard = h('button', {}, ui.discard);
    const bar = h('ui-save-bar', { id: 'save' }, save, discard);
    const now = () => ({ language: language.value, on: Boolean(on.checked), email: (email.value || '').trim() });
    const changed = () => {
      const next = now();
      const dirty = next.language !== before.language || next.on !== before.on || next.email !== before.email;
      shopify.saveBar[dirty ? 'show' : 'hide']('save');
    };
    for (const field of [language, on, email]) for (const kind of ['input', 'change']) field.addEventListener(kind, changed);
    discard.addEventListener('click', () => {
      shopify.saveBar.hide('save');
      draw(true);
    });
    save.addEventListener('click', async () => {
      const next = now();
      email.removeAttribute('error');
      save.setAttribute('loading', '');
      try {
        const data = await call('settings', { language: next.language, alerts: next.on, email: next.email });
        await shopify.saveBar.hide('save');
        take(data);
        shopify.toast.show(fill(ui[data.said], { email: data.alerts.email }));
        draw(true);
      } catch (error) {
        save.removeAttribute('loading');
        email.setAttribute('error', ui[error.code] || ui.failed);
      }
    });
    const again = h('s-button', {}, ui.send_again);
    again.addEventListener('click', async () => {
      again.setAttribute('loading', '');
      try {
        const data = await call('again');
        take(data);
        if (data.said) shopify.toast.show(fill(ui[data.said], { email: data.alerts.email }));
        draw(true);
      } catch (error) {
        again.removeAttribute('loading');
        email.setAttribute('error', ui[error.code] || ui.failed);
      }
    });
    return h(
      's-page',
      { heading: ui.settings },
      h('s-link', { slot: 'breadcrumb-actions', href: '/' }, ui.back),
      bar,
      h('s-section', { heading: ui.alerts }, h('s-stack', { gap: 'base' }, on, email, note && h('s-stack', { gap: 'small' }, h('s-paragraph', {}, fill(ui.confirm_sent, { email: '\u2066' + state.alerts.email + '\u2069' })), h('s-stack', { direction: 'inline' }, again)))),
      h('s-section', { heading: ui.language }, language),
      h('s-section', { slot: 'aside', heading: ui.preview }, h('s-box', { padding: 'base', background: 'subdued', borderRadius: 'base' }, h('s-paragraph', {}, state.sample))),
    );
  };

  /* ---------- moving between them ---------- */

  let shown = '';
  const draw = (fresh = false) => {
    const place = location.pathname + location.search;
    let page;
    if (broken) page = h('s-page', { heading: ui.title }, trouble(ui.failed, open));
    else if (!state) page = h('s-page', { heading: ui.title }, h('s-section', { heading: ui.none_yet }, h('s-spinner', { accessibilityLabel: ui.checking })));
    else if (location.pathname === '/settings') {
      // Results that arrive while somebody types must not empty the form.
      if (!fresh && shown === place) return;
      page = settings();
    } else if (location.pathname === '/domain') {
      const one = find(new URLSearchParams(location.search).get('name') || '');
      page = one ? domain(one) : home();
    } else {
      const typed = shown === place && app.querySelector('[name=domain]');
      page = home();
      if (typed && typed.value) page.querySelector('[name=domain]').setAttribute('value', typed.value);
    }
    shown = place;
    app.replaceChildren(page);
  };

  const go = async (href) => {
    if (window.shopify && shopify.saveBar) await shopify.saveBar.leaveConfirmation();
    if (href !== location.pathname + location.search) history.pushState(null, '', href);
    draw(true);
    scrollTo(0, 0);
  };

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const link = event.composedPath().find((node) => node.getAttribute && (node.getAttribute('href') || '').startsWith('/'));
    if (!link) return;
    event.preventDefault();
    go(link.getAttribute('href'));
  });
  addEventListener('popstate', () => draw(true));

  open();
})();
