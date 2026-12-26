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
