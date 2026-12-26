'use strict';
/* global joplin */
const { parse } = require('./query.js');
const { Notes, KEYBOARD, FRANCO } = require('./notes.js');
const { highlight, excerpt } = require('./excerpt.js');
const { plain } = require('./plain.js');
const { wordsFor, fill } = require('./words.js');

const COMMAND = 'arabicSearch.toggle';
const FIELDS = ['id', 'title', 'body', 'markup_language', 'updated_time', 'user_updated_time', 'is_conflict', 'deleted_time', 'encryption_applied'];
const SHOWN = 50;
const NOTE = 1; // Joplin's number for a note in its list of changes
const MANY = 200; // after this many changes it is quicker to read all notes again
const REFRESH = 3000;

joplin.plugins.register({
  onStart: async () => {
    const words = wordsFor(await joplin.settings.globalValue('locale'));
    const panel = await joplin.views.panels.create('arabicSearch.panel');
    await joplin.views.panels.hide(panel);
    await joplin.views.panels.setHtml(panel, page(words));
    await joplin.views.panels.addScript(panel, './panel/panel.css');
    await joplin.views.panels.addScript(panel, './panel/panel.js');

    const tell = message => joplin.views.panels.postMessage(panel, message);
    const reader = new Reader(count => tell({ type: 'status', text: fill(words.reading, count.toLocaleString('en')) }));

    let opened = false; // the panel was asked for, and may not have been drawn yet

    joplin.views.panels.onMessage(panel, async message => {
      if (message.type === 'ready') {
        const focus = opened;
        opened = false;
        return { focus };
      }
      if (message.type === 'search') {
        try {
          return await answer(message.typed, await reader.read(), words);
        } catch (error) {
          return { status: fill(words.failed, error.message), notes: [] };
        }
      }
      if (message.type === 'open') {
        try {
          await joplin.data.get(['notes', message.id], { fields: ['id'] });
        } catch {
          return { status: words.gone };
        }
        await joplin.commands.execute('openNote', message.id);
      }
      if (message.type === 'close') await joplin.views.panels.hide(panel);
      return {};
    });

    await joplin.commands.register({
      name: COMMAND,
      label: words.name,
      iconName: 'fas fa-search-plus',
      execute: async () => {
        if (await joplin.views.panels.visible(panel)) return joplin.views.panels.hide(panel);
        opened = true;
        await joplin.views.panels.show(panel);
        await tell({ type: 'focus' });
      },
    });
    // Notes that change while the panel is open, by hand or by a synchronization
    setInterval(async () => {
      try {
        if (reader.cursor === null || reader.busy || !(await joplin.views.panels.visible(panel))) return;
        const before = reader.cursor;
        await reader.read();
        if (reader.cursor !== before) tell({ type: 'changed' });
      } catch { /* the next search says what is wrong */ }
    }, REFRESH);

    await joplin.views.toolbarButtons.create('arabicSearch.button', COMMAND, 'noteToolbar');
    await joplin.views.menuItems.create('arabicSearch.menu', COMMAND, 'edit', { accelerator: 'CmdOrCtrl+Shift+A' });
  },
});

/** Reads all notes once, and after that only what changed. */
class Reader {
  constructor(progress) {
    this.notes = new Notes();
    this.progress = progress;
    this.cursor = null;
    this.busy = null;
  }

  read() {
    this.busy = this.busy || (this.cursor === null ? this.all() : this.changes()).finally(() => { this.busy = null; });
    return this.busy.then(() => this.notes);
  }

  async all() {
    const { cursor } = await joplin.data.get(['events']);
    this.notes = new Notes();
    for (let page = 1, more = true; more; page++) {
      const answer = await joplin.data.get(['notes'], { fields: FIELDS, order_by: 'id', limit: 100, page });
      answer.items.forEach(note => this.take(note));
      more = answer.has_more;
      if (more && page % 5 === 0) this.progress(this.notes.size);
    }
    this.cursor = cursor;
  }

  async changes() {
    const changed = new Set();
    for (let more = true; more;) {
      if (changed.size > MANY) return this.all();
      const answer = await joplin.data.get(['events'], { cursor: this.cursor });
      answer.items.filter(one => one.item_type === NOTE).forEach(one => changed.add(one.item_id));
      this.cursor = answer.cursor;
      more = answer.has_more;
    }
    for (const id of changed) {
      const note = await joplin.data.get(['notes', id], { fields: FIELDS }).catch(() => null);
      if (note) this.take(note);
      else this.notes.remove(id);
    }
  }

  take(note) {
    if (note.is_conflict || note.deleted_time || note.encryption_applied) this.notes.remove(note.id);
    else this.notes.put(note);
  }
}

async function answer(typed, notes, words) {
  const parts = parse(typed);
  if (!parts.length) return { status: '', notes: [] };
  const found = notes.search(parts);
  const folders = new Map();
  const folder = id => {
    if (!folders.has(id)) folders.set(id, joplin.data.get(['folders', id], { fields: ['title'] }).then(one => one.title, () => ''));
    return folders.get(id);
  };
  const shown = await Promise.all(found.slice(0, SHOWN).map(async one => {
    const note = await joplin.data.get(['notes', one.id], { fields: ['title', 'body', 'markup_language', 'parent_id'] }).catch(() => null);
    return note && {
      id: one.id,
      title: note.title ? highlight(note.title, one.needles) : [{ text: words.untitled, hit: false }],
      line: excerpt(plain(note.body, note.markup_language), one.needles),
      folder: await folder(note.parent_id),
      way: { [KEYBOARD]: words.keyboard, [FRANCO]: words.franco }[one.way] || '',
    };
  }));
  const count = found.length.toLocaleString('en');
  return {
    status: !found.length ? words.none : fill(found.length > SHOWN ? words.first : words.count, count, SHOWN),
    notes: shown.filter(Boolean),
  };
}

function page(words) {
  const safe = text => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  return `<div id="arabic-search" dir="${words.dir}" data-hint="${safe(words.hint)}">
  <div class="top">
    <input id="typed" type="search" dir="auto" spellcheck="false" autocomplete="off" aria-label="${safe(words.name)}" aria-controls="found" placeholder="${safe(words.placeholder)}">
    <button id="close" type="button" aria-label="${safe(words.close)}" title="${safe(words.close)}">×</button>
  </div>
  <p id="status" role="status">${safe(words.hint)}</p>
  <ul id="found"></ul>
</div>`;
}
