(() => {
const modules = {
"./index.js": function (module, exports, require) {
'use strict';
/* global joplin */
const { ascii, list, inTitle } = require('./names.js');
const { Registries, DAY } = require('./registry.js');
const { plan, daysLeft } = require('./plan.js');
const { wordsFor, fill, day } = require('./words.js');

const TAG = 'domain-expiry';
const NOTE = 1; // Joplin's number for a note
const KEY = 'facts'; // what the last check found, kept with the note and synchronized with it
const FIELDS = ['id', 'title', 'body', 'is_todo', 'todo_due', 'todo_completed', 'deleted_time', 'is_conflict', 'encryption_applied'];
const HOUR = 3600000;

joplin.plugins.register({
  onStart: async () => {
    const words = wordsFor(await joplin.settings.globalValue('locale'));
    await settings(words);
    const dialogs = joplin.views.dialogs;
    const form = await dialogs.create('domainExpiry.add');
    const result = await dialogs.create('domainExpiry.result');
    const message = await dialogs.create('domainExpiry.message');
    for (const dialog of [form, result, message]) await dialogs.addScript(dialog, './dialog/dialog.css');
    for (const dialog of [result, message]) await dialogs.setButtons(dialog, [{ id: 'ok', title: words.close }]);
    // Not showMessageBox: that is a window of the system, and all of Joplin stands still behind it
    const say = async text => {
      await dialogs.setHtml(message, `<p class="domain-expiry message" dir="${words.dir}">${safe(text)}</p>`);
      return dialogs.open(message);
    };

    let running = false;
    // One piece of work at a time. It hands back what to show, which does not keep the next one waiting
    const alone = async work => {
      if (running) return toast(words.busy);
      running = true;
      let show;
      try { show = await work(); } finally { running = false; }
      return show && show();
    };

    const show = async rows => {
      if (rows.length && rows.every(row => row.answer && row.answer.status === 'unreachable')) return say(words.offline);
      await dialogs.setHtml(result, table(rows, words));
      return dialogs.open(result);
    };

    const checkAll = async () => {
      const registries = new Registries();
      const rows = [];
      for (const note of await watched()) rows.push(await check(note, registries, words));
      await joplin.settings.setValue('lastCheck', Date.now());
      return rows;
    };

    await joplin.commands.register({
      name: 'domainExpiry.add',
      label: words.add,
      iconName: 'fas fa-globe',
      execute: () => alone(async () => {
        const folder = await joplin.workspace.selectedFolder();
        if (!folder) return () => say(words.noNotebook);
        await dialogs.setHtml(form, question(words, await joplin.settings.value('days')));
        await dialogs.setButtons(form, [{ id: 'ok', title: words.addButton }, { id: 'cancel', title: words.cancel }]);
        const given = await dialogs.open(form);
        if (given.id !== 'ok') return null;
        const names = list(given.formData && given.formData.add && given.formData.add.domains);
        if (!names.length) return () => say(words.noName);
        toast(words.checking);
        const rows = await add(names, folder.id, words);
        return () => show(rows);
      }),
    });

    await joplin.commands.register({
      name: 'domainExpiry.check',
      label: words.check,
      iconName: 'fas fa-sync',
      execute: () => alone(async () => {
        toast(words.checking);
        const rows = await checkAll();
        return () => (rows.length ? show(rows) : say(fill(words.nothing, TAG)));
      }),
    });

    await joplin.views.menus.create('domainExpiry.menu', words.menu, [{ commandName: 'domainExpiry.add' }, { commandName: 'domainExpiry.check' }], 'tools');

    const daily = async () => {
      if (running || !(await joplin.settings.value('daily'))) return;
      if (Date.now() - (await joplin.settings.value('lastCheck')) < DAY - 4 * HOUR) return;
      running = true;
      try { await checkAll(); } catch (error) { console.error('Domain Expiry:', error); } finally { running = false; }
    };
    setTimeout(daily, 60000); // Joplin starts and synchronizes first
    setInterval(daily, HOUR);
  },
});

async function settings(words) {
  await joplin.settings.registerSection('domainExpiry', { label: words.settings, iconName: 'fas fa-globe' });
  await joplin.settings.registerSettings({
    days: { section: 'domainExpiry', public: true, type: 1, value: 30, minimum: 1, maximum: 365, step: 1, label: words.settingDays, description: words.settingDaysHelp },
    daily: { section: 'domainExpiry', public: true, type: 3, value: true, label: words.settingDaily, description: words.settingDailyHelp },
    lastCheck: { section: 'domainExpiry', public: false, type: 1, value: 0, label: 'Last check' },
  });
}

async function pages(path, query) {
  const all = [];
  for (let page = 1, more = true; more; page++) {
    const answer = await joplin.data.get(path, { ...query, page, limit: 100 });
    all.push(...answer.items);
    more = answer.has_more;
  }
  return all;
}

async function tag(make) {
  const found = (await pages(['search'], { query: TAG, type: 'tag' })).find(one => one.title === TAG);
  return found || (make ? joplin.data.post(['tags'], null, { title: TAG }) : null);
}

/** The notes with the tag and a domain in the title. */
async function watched() {
  const found = await tag(false);
  if (!found) return [];
  const notes = await pages(['tags', found.id, 'notes'], { fields: FIELDS });
  return notes.filter(note => !note.deleted_time && !note.is_conflict && !note.encryption_applied && inTitle(note.title));
}

/** Asks about one note's domain and brings the note up to date. */
async function check(note, registries, words, known) {
  const name = inTitle(note.title);
  const answer = known || await registries.read(ascii(name));
  const saved = (await joplin.data.userDataGet(NOTE, note.id, KEY)) || null;
  const days = await joplin.settings.value('days');
  const next = plan({ note, saved, answer, days, now: Date.now(), words });
  if (next.changes) await joplin.data.put(['notes', note.id], null, next.changes);
  if (next.saved) await joplin.data.userDataSet(NOTE, note.id, KEY, next.saved);
  return { name, answer };
}

async function add(names, folder, words) {
  const registries = new Registries();
  const { id } = await tag(true);
  const have = new Set((await watched()).map(note => ascii(inTitle(note.title))));
  const rows = [];
  for (const typed of names) {
    const answer = await registries.read(ascii(typed));
    // shop.example.com is a part of example.com, and that is what expires
    const name = answer.name && answer.name !== ascii(typed) ? typed.split('.').slice(-answer.name.split('.').length).join('.') : typed;
    if (have.has(ascii(name))) { rows.push({ name, answer, note: words.already }); continue; }
    if (answer.status === 'not_found') { rows.push({ name, answer }); continue; } // most likely misspelt, so no to-do
    have.add(ascii(name));
    const note = await joplin.data.post(['notes'], null, { title: name, body: '', is_todo: 1, parent_id: folder });
    await joplin.data.post(['tags', id, 'notes'], null, { id: note.id });
    rows.push(await check({ ...note, body: '', is_todo: 1 }, registries, words, answer));
  }
  return rows;
}

function toast(message) {
  // Joplin has it since 3.2
  try { Promise.resolve(joplin.views.dialogs.showToast({ message, duration: 4000 })).catch(() => {}); } catch { /* an older Joplin */ }
}

const safe = text => String(text).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

const question = (words, days) => `<form name="add" class="domain-expiry" dir="${words.dir}">
  <h2><label for="domains">${safe(words.addTitle)}</label></h2>
  <p id="help">${safe(fill(words.addHelp, days))}</p>
  <textarea id="domains" name="domains" rows="7" dir="ltr" spellcheck="false" aria-describedby="help" placeholder="example.com" autofocus></textarea>
</form>`;

function table(rows, words) {
  const now = Date.now();
  const sorted = [...rows].sort((a, b) => (a.answer.expires || Infinity) - (b.answer.expires || Infinity) || a.name.localeCompare(b.name));
  return `<div class="domain-expiry" dir="${words.dir}"><div class="rows" tabindex="0" role="region" aria-label="${safe(words.menu)}"><table>
  <thead><tr><th>${safe(words.domain)}</th><th>${safe(words.expires)}</th><th>${safe(words.left)}</th></tr></thead>
  <tbody>${sorted.map(({ name, answer, note }) => {
    const left = answer.expires ? daysLeft(answer.expires, now) : null;
    const more = [note, words.states[answer.status]].filter(Boolean).map(text => `<small>${safe(text)}</small>`).join('');
    return `<tr${left !== null && left <= 30 ? ' class="soon"' : ''}><td><bdi>${safe(name)}</bdi>${more}</td><td>${answer.expires ? safe(day(answer.expires, words)) : '–'}</td><td>${left === null ? '–' : `<bdi dir="ltr">${left}</bdi>`}</td></tr>`;
  }).join('')}</tbody>
</table></div></div>`;
}
},
"./names.js": function (module, exports, require) {
'use strict';

/** "https://Shop.Example.com/cart" becomes "shop.example.com"; what is not a domain becomes "". Arabic names stay readable. */
function clean(text) {
  const name = String(text || '').trim().toLowerCase().replace(/^[a-z][a-z0-9+.-]*:\/\//, '').replace(/^[^@/]*@/, '').split(/[/?#:]/)[0].replace(/^\*\./, '').replace(/\.$/, '');
  return ascii(name) ? name : '';
}

/** The same name the way registries know it: مثال.شبكة becomes xn--mgbh0fb.xn--ngbc5azd */
function ascii(name) {
  if (!name || /[\s,;<>"'()[\]{}|\\]/.test(name)) return '';
  let host;
  try { host = new URL(`http://${name}`).hostname; } catch { return ''; }
  return /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+([a-z]{2,}|xn--[a-z0-9-]+)$/.test(host) ? host : '';
}

/** Every domain in a text with one or more of them, without repeats. */
function list(text) {
  const names = new Map();
  for (const word of String(text || '').split(/[\s,;،؛]+/)) {
    const name = clean(word);
    if (name && !names.has(ascii(name))) names.set(ascii(name), name);
  }
  return [...names.values()];
}

/** The first domain in a title: "example.com, the bakery" is about example.com */
const inTitle = title => list(title)[0] || '';

module.exports = { clean, ascii, list, inTitle };
},
"./registry.js": function (module, exports, require) {
'use strict';

// The list, kept by IANA, of the registry that answers for each ending.
const LIST = 'https://data.iana.org/rdap/dns.json';
const PATIENCE = 15000;
const PAUSE = 400;
const DAY = 86400000;

// What a registry says about a domain that does not work or is about to be lost. The worst comes first.
const TROUBLE = {
  pending_delete: ['pending delete'],
  redemption: ['redemption period', 'pending restore'],
  on_hold: ['client hold', 'server hold'],
};

const list = value => (Array.isArray(value) ? value : []);
const nothing = status => ({ status, name: '', expires: 0, registrar: '', servers: [] });

/** Asks each domain's own registry, over RDAP, the public service that replaced WHOIS. One of these serves one run. */
class Registries {
  constructor(get = download) {
    this.get = get;
    this.silent = new Set();
    this.servers = null;
  }

  /** { status, name: the registered part, expires: a time or 0, registrar, servers } */
  async read(name) {
    this.servers = this.servers || this.load();
    const servers = await this.servers;
    if (!servers) return nothing('unreachable');
    const parts = name.split('.');
    const server = servers.get(parts[parts.length - 1]);
    // Many countries, and .edu, publish nothing over RDAP. An ending of any other kind that is not in the list does not exist.
    if (!server) return nothing(/^(?:[a-z]{2}|xn--.+|edu|mil)$/.test(parts[parts.length - 1]) ? 'no_date' : 'not_found');
    if (this.silent.has(server)) return nothing('unreachable');

    let found = nothing('not_found');
    // shop.example.co.uk: first co.uk, which is nobody's domain, then example.co.uk. Some registries answer for co.uk
    // too, without a date, so such an answer is only taken when no longer name has one.
    for (let take = 2; take <= Math.min(parts.length, 4); take++) {
      const part = parts.slice(-take).join('.');
      const { status, data } = await this.get(`${server}domain/${part}`);
      if ([400, 404, 422].includes(status)) continue;
      if (status !== 200) {
        this.silent.add(server);
        return nothing('unreachable');
      }
      if (!data || data.objectClassName !== 'domain') continue;
      found = { ...details(data), name: part };
      if (found.expires) break;
    }
    return found;
  }

  async load() {
    const { status, data } = await this.get(LIST);
    if (status !== 200 || !data) return null;
    const servers = new Map();
    for (const service of list(data.services)) {
      const address = list(service && service[1]).find(one => typeof one === 'string' && one.startsWith('https://'));
      if (address) for (const ending of list(service[0])) servers.set(String(ending).toLowerCase(), address.replace(/\/*$/, '/'));
    }
    return servers.size ? servers : null;
  }
}

function details(answer) {
  const event = list(answer.events).find(one => one && one.eventAction === 'expiration');
  const time = Date.parse((event && event.eventDate) || '');
  const states = list(answer.status).map(state => String(state).toLowerCase());
  const trouble = Object.keys(TROUBLE).find(key => TROUBLE[key].some(state => states.includes(state)));
  const expires = Number.isNaN(time) ? 0 : time;
  return {
    status: trouble || (expires ? (expires < Date.now() ? 'expired' : 'ok') : 'no_date'),
    expires,
    registrar: registrar(answer),
    servers: list(answer.nameservers).map(one => String((one && one.ldhName) || '').toLowerCase().replace(/\.$/, '')).filter(Boolean).sort(),
  };
}

function registrar(answer) {
  const entity = list(answer.entities).find(one => list(one && one.roles).includes('registrar'));
  const line = list(entity && entity.vcardArray && entity.vcardArray[1]).find(one => one && one[0] === 'fn');
  return line && typeof line[3] === 'string' ? line[3].trim().slice(0, 100) : '';
}

const headers = { Accept: 'application/rdap+json, application/json' };

/** { status, data }; the status is 0 when there was no answer */
async function download(url) {
  await new Promise(go => setTimeout(go, PAUSE)); // registries slow down who asks too fast
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), PATIENCE);
  try {
    const answer = await fetch(url, { headers, signal: stop.signal, referrerPolicy: 'no-referrer', credentials: 'omit' });
    return { status: answer.status, data: answer.status === 200 ? await answer.json() : null };
  } catch {
    // Some registries, .de among them, do not allow pages to read their answer, and to the page that looks like no answer
    return stop.signal.aborted ? { status: 0, data: null } : direct(url);
  } finally {
    clearTimeout(timer);
  }
}

function direct(url, hops = 3) {
  return new Promise(resolve => {
    const failed = () => resolve({ status: 0, data: null });
    let https;
    try { https = require('https'); } catch { failed(); return; }
    const request = https.get(url, { headers, timeout: PATIENCE }, answer => {
      const to = answer.headers.location;
      if (answer.statusCode >= 300 && answer.statusCode < 400 && to && hops) {
        answer.resume();
        const next = new URL(to, url);
        if (next.protocol === 'https:') resolve(direct(next.href, hops - 1));
        else failed();
        return;
      }
      let text = '';
      answer.setEncoding('utf8');
      answer.on('data', part => { text += part; if (text.length > 5000000) request.destroy(); });
      answer.on('end', () => {
        try { resolve({ status: answer.statusCode, data: answer.statusCode === 200 ? JSON.parse(text) : null }); } catch { failed(); }
      });
      answer.on('error', failed);
    });
    request.on('timeout', () => request.destroy());
    request.on('error', failed);
  });
}

module.exports = { Registries, DAY };
},
"./plan.js": function (module, exports, require) {
'use strict';
const { ALL, day } = require('./words.js');
const { DAY } = require('./registry.js');

const HOUR = 10; // to-dos fall due at 10 in the morning
const TROUBLE = ['not_found', 'pending_delete', 'redemption', 'on_hold'];

/** Whole days between today and that day, both in UTC as registries count. */
const daysLeft = (expires, now) => Math.floor(expires / DAY) - Math.floor(now / DAY);

function morning(time) {
  const date = new Date(time);
  date.setHours(HOUR, 0, 0, 0);
  return date.getTime();
}

/** The morning a number of days before the end. When that has passed: tomorrow morning, or the end if it comes first. */
function dueDate(expires, days, now) {
  const wanted = morning(expires - days * DAY);
  if (wanted > now) return wanted;
  const tomorrow = morning(now + DAY);
  return expires > now ? Math.min(tomorrow, expires) : tomorrow;
}

/**
 * What to change in a note after its registry answered.
 * saved is what the last check left: { expires, status, registrar, servers, days }, or null the first time.
 * Gives { changes: fields of the note, or null; saved: what to keep, or null }.
 */
function plan({ note, saved, answer, days, now, words }) {
  if (answer.status === 'unreachable') return { changes: null, saved: null };
  const next = { expires: answer.expires, status: answer.status, registrar: answer.registrar, servers: answer.servers.join(', '), days };
  // "expired" follows from the date alone, so it changes nothing by itself
  const state = one => (one.status === 'expired' ? 'ok' : one.status);
  const fresh = !saved;
  const same = !fresh && Object.keys(next).every(key => (key === 'status' ? state(saved) === state(next) : saved[key] === next[key]));
  if (same) return { changes: null, saved: null };

  const changes = {};
  if (!note.is_todo) changes.is_todo = 1;
  const trouble = TROUBLE.includes(next.status);
  if (trouble && (fresh || saved.status !== next.status)) {
    changes.todo_due = morning(now + DAY);
    changes.todo_completed = 0;
  } else if (!trouble && next.expires && (fresh || saved.expires !== next.expires || saved.days !== days || TROUBLE.includes(saved.status))) {
    changes.todo_due = dueDate(next.expires, days, now);
    // It was renewed: the to-do that was ticked off opens again, for the next time
    if (!fresh && next.expires > saved.expires) changes.todo_completed = 0;
  }

  const body = fresh ? first(note.body || '', next, words) : update(note.body || '', saved, next, words);
  if (body !== (note.body || '')) changes.body = body;
  return { changes: Object.keys(changes).length ? changes : null, saved: next };
}

const safe = text => text.replace(/[\\`*_[\]<>|]/g, '\\$&').replace(/\s+/g, ' ');

function values(facts, words) {
  return {
    expires: facts.expires ? day(facts.expires, words) : '',
    state: words.states[facts.status === 'expired' ? 'ok' : facts.status],
    registrar: safe(facts.registrar),
    servers: safe(facts.servers),
  };
}

const line = (key, value, words) => `- **${words[key]}:** ${value}`;

function first(body, facts, words) {
  const all = values(facts, words);
  const lines = Object.keys(all).filter(key => all[key]).map(key => line(key, all[key], words));
  return [lines.join('\n'), body].filter(Boolean).join('\n\n') + (body ? '' : '\n\n');
}

// The line of one fact, in either language, also after the rich text editor wrote it anew
const lineOf = key => new RegExp(`^([ \\t]*(?:[-*+][ \\t]+)?(?:\\*\\*|__)?(?:${ALL.map(words => words[key]).join('|')}):(?:\\*\\*|__)?)[^\\n]*(\\n?)`, 'm');

function update(body, saved, next, words) {
  const before = values(saved, words);
  const after = values(next, words);
  for (const key of Object.keys(after)) {
    if (before[key] === after[key]) continue;
    const found = lineOf(key);
    if (found.test(body)) body = body.replace(found, (all, label, end) => (after[key] ? `${label} ${after[key]}${end}` : ''));
    // A line that somebody took out stays out, but news about the state always gets in
    else if (after[key] && (key === 'state' || !before[key])) body = `${line(key, after[key], words)}\n${body}`;
  }
  return body;
}

module.exports = { plan, dueDate, daysLeft };
},
"./words.js": function (module, exports, require) {
'use strict';
const ENGLISH = {
  locale: 'en-GB',
  dir: 'ltr',
  menu: 'Domain expiry',
  add: 'Add domains to watch…',
  check: 'Check all domains now',
  addTitle: 'Which domains?',
  addHelp: 'One on each line. Every domain becomes a to-do in the notebook that is open now, due {0} days before it expires.',
  addButton: 'Add',
  cancel: 'Cancel',
  close: 'Close',
  noName: 'There was no domain in what you typed. A domain looks like example.com.',
  noNotebook: 'Open a notebook first. The to-dos go into the notebook that is open.',
  nothing: 'No domain is watched yet. Add some under Tools > Domain expiry, or give a note the tag {0} and a domain as its title.',
  busy: 'The domains are being checked already.',
  offline: 'No registry could be reached. Your to-dos stay as they are.',
  checking: 'Asking the registries…',
  domain: 'Domain',
  expires: 'Expires',
  left: 'Days left',
  registrar: 'Registrar',
  servers: 'Name servers',
  state: 'State',
  already: 'already in your notes',
  settings: 'Domain expiry',
  settingDays: 'Remind me this many days before a domain expires',
  settingDaysHelp: 'The to-dos move to the new day at the next check.',
  settingDaily: 'Check the domains once a day while Joplin is open',
  settingDailyHelp: 'The names of your domains go to their registries, over HTTPS, and to nobody else.',
  states: {
    ok: '',
    expired: 'Expired',
    no_date: 'The registry of this ending does not publish the date',
    not_found: 'The registry does not know this domain: it is free, or the name is misspelt',
    pending_delete: 'About to be deleted',
    redemption: 'Expired and taken down. It can still be bought back from the registrar, usually at a higher price',
    on_hold: 'Stopped by the registrar or the registry, so the website and the email do not work',
    unreachable: 'The registry did not answer',
  },
};
const ARABIC = {
  locale: 'ar-EG-u-nu-latn',
  dir: 'rtl',
  menu: 'انتهاء الدومينات',
  add: 'إضافة دومينات للمتابعة…',
  check: 'فحص كل الدومينات الآن',
  addTitle: 'أي دومينات؟',
  addHelp: 'دومين في كل سطر. كل دومين يصبح مهمة في الدفتر المفتوح الآن، وموعدها قبل انتهائه بعدد أيام: {0}.',
  addButton: 'إضافة',
  cancel: 'إلغاء',
  close: 'إغلاق',
  noName: 'لا يوجد دومين فيما كتبته. الدومين يشبه example.com.',
  noNotebook: 'افتح دفترًا أولًا. المهام تُضاف إلى الدفتر المفتوح.',
  nothing: 'لا توجد دومينات تتم متابعتها بعد. أضفها من أدوات > انتهاء الدومينات، أو ضع على أي ملاحظة الوسم {0} واجعل عنوانها الدومين.',
  busy: 'الدومينات تُفحص الآن بالفعل.',
  offline: 'تعذّر الوصول إلى أي سجل. مهامك باقية كما هي.',
  checking: 'جارٍ سؤال سجلات الدومينات…',
  domain: 'الدومين',
  expires: 'ينتهي',
  left: 'الأيام الباقية',
  registrar: 'المسجِّل',
  servers: 'خوادم الأسماء',
  state: 'الحالة',
  already: 'موجود في ملاحظاتك بالفعل',
  settings: 'انتهاء الدومينات',
  settingDays: 'ذكّرني قبل انتهاء الدومين بعدد أيام',
  settingDaysHelp: 'تنتقل المهام إلى اليوم الجديد مع الفحص التالي.',
  settingDaily: 'فحص الدومينات مرة كل يوم وجوبلين مفتوح',
  settingDailyHelp: 'أسماء دوميناتك تُرسل إلى سجلاتها عبر HTTPS، ولا تُرسل إلى أي جهة أخرى.',
  states: {
    ok: '',
    expired: 'انتهى',
    no_date: 'سجل هذا الامتداد لا ينشر تاريخ الانتهاء',
    not_found: 'السجل لا يعرف هذا الدومين: إما أنه متاح أو أن الاسم مكتوب خطأ',
    pending_delete: 'على وشك الحذف',
    redemption: 'انتهى وتوقف. ما زال يمكن استرداده من المسجِّل، وغالبًا بسعر أعلى',
    on_hold: 'أوقفه المسجِّل أو السجل، فالموقع والبريد لا يعملان',
    unreachable: 'لم يرد السجل',
  },
};
const wordsFor = locale => (/^ar\b|^ar_/i.test(locale || '') ? ARABIC : ENGLISH);
const fill = (text, ...values) => text.replace(/\{(\d)\}/g, (all, i) => values[i]);
const day = (time, words) => new Intl.DateTimeFormat(words.locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(time);
module.exports = { wordsFor, fill, day, ALL: [ENGLISH, ARABIC] };
}
};
const loaded = {};
const load = name => {
  if (!modules[name]) return require(name);
  if (!loaded[name]) {
    loaded[name] = { exports: {} };
    modules[name](loaded[name], loaded[name].exports, load);
  }
  return loaded[name].exports;
};
load('./index.js');
})();
