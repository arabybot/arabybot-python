(() => {
const modules = {
"./index.js": function (module, exports, require) {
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
},
"./query.js": function (module, exports, require) {
'use strict';
const { normalize, hasArabic } = require('./arabic.js');
const keyboard = require('./keyboard.js');
const franco = require('./franco.js');

/**
 * What was typed, as a list of parts that all have to be in a note. Each part has the ways it can be found:
 * { texts: [the text and its other spellings], keyboard: the text on the other keyboard language, franco: the Latin word }
 */
function parse(typed) {
  const parts = [];
  // "two words" in quotes have to stand next to each other
  for (const found of typed.matchAll(/["“”«»]([^"“”«»]+)["“”«»]|[^\s"“”«»]+/g)) {
    const raw = found[1] || found[0];
    const text = normalize(raw);
    if (!text) continue;
    const part = { texts: spellings(raw, text), keyboard: null, franco: null };
    if (raw.length >= 3 && !found[1]) {
      const other = hasArabic(raw) ? keyboard.toLatin(raw) : keyboard.toArabic(raw);
      const otherText = other ? normalize(other) : '';
      if (otherText.length >= 3) part.keyboard = otherText;
      if (franco.looksLikeFranco(text)) part.franco = text;
    }
    parts.push(part);
  }
  return parts;
}

// مسؤول is also written مسئول, and شؤون شئون
function spellings(raw, text) {
  const texts = [text];
  if (raw.includes('ؤو')) texts.push(normalize(raw.split('ؤو').join('ئو')));
  if (raw.includes('ئو')) texts.push(normalize(raw.split('ئو').join('ؤو')));
  return texts;
}

module.exports = { parse };
},
"./arabic.js": function (module, exports, require) {
'use strict';
// One spelling for an Arabic text. It is for comparing, never for showing.

const LETTERS = new Map();
const same = (from, to) => { for (const c of from) LETTERS.set(c, to); };
same('\u0622\u0623\u0625\u0671', '\u0627'); // آ أ إ ٱ
same('\u0649\u06cc\u06d0\u0626', '\u064a'); // ى ی ې ئ
same('\u0624', '\u0648'); // ؤ
same('\u06a9', '\u0643'); // ک
same('\u0629\u06be\u06c1\u06d5', '\u0647'); // ة ھ ہ ە
same('\u066b', '.');
same('\u066c', ',');
for (let digit = 0; digit < 10; digit++) {
  LETTERS.set(String.fromCharCode(0x660 + digit), String(digit));
  LETTERS.set(String.fromCharCode(0x6f0 + digit), String(digit));
}

// Vowel signs, tatweel, accents that stand on their own, and invisible marks of direction
const MARK = /[\u0300-\u036f\u0610-\u061a\u061c\u0640\u064b-\u065f\u0670\u06d6-\u06dc\u06df-\u06e4\u06e7\u06e8\u06ea-\u06ed\u08ca-\u08e1\u08e3-\u08ff\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/;
// The joined shapes that come out of old programs and PDF files, and accented Latin letters
const JOINED = /[\ufb50-\ufdff\ufe70-\ufefc]/;
const ACCENTED = /[\u00c0-\u024f\u1e00-\u1eff]/;
const ARABIC_LETTER = '\\u0621-\\u064a\\u066e-\\u06d3\\u06d5';
const WORDS = new RegExp(`[${ARABIC_LETTER}]{2,}`, 'g');
const HAS_ARABIC = new RegExp(`[${ARABIC_LETTER}]`);

function fold(c) {
  if (c <= '\u007f') return c.toLowerCase();
  if (MARK.test(c)) return '';
  if (JOINED.test(c)) return Array.from(c.normalize('NFKC').trim(), fold).join('');
  if (ACCENTED.test(c)) return c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return LETTERS.get(c) || c.toLowerCase();
}

const FOLDED = new Map();
function folded(c) {
  let to = FOLDED.get(c);
  if (to === undefined) FOLDED.set(c, to = fold(c));
  return to;
}

/** The text in one spelling, with every run of blanks as one space. */
function normalize(text) {
  let result = '';
  let blank = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (/\s/.test(c)) { blank = result !== ''; continue; }
    const to = folded(c);
    if (to === '') continue;
    if (blank) { result += ' '; blank = false; }
    result += to;
  }
  return result;
}

/** The same, and for each of its characters the place of the character it came from. */
function normalizeWithPlaces(text) {
  let result = '';
  const places = [];
  let blank = -1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (/\s/.test(c)) { if (result !== '' && blank < 0) blank = i; continue; }
    const to = folded(c);
    if (to === '') continue;
    if (blank >= 0) { result += ' '; places.push(blank); blank = -1; }
    for (let k = 0; k < to.length; k++) places.push(i);
    result += to;
  }
  return { text: result, places };
}

const hasArabic = text => HAS_ARABIC.test(text);
const arabicWords = normalized => normalized.match(WORDS) || [];
const isMark = c => MARK.test(c);

module.exports = { normalize, normalizeWithPlaces, hasArabic, arabicWords, isMark };
},
"./keyboard.js": function (module, exports, require) {
'use strict';
// What a word would have been with the other keyboard language: hgfk; is البنك.

const LATIN = "`qwertyuiop[]asdfghjkl;'zxcvnm,./";
const ARABIC = 'ذضصثقفغعهخحجدشسيبلاتنمكطئءؤرىةوزظ';
const LAM_ALEF = 'لا';

function toArabic(typed) {
  let result = '';
  let letter = false;
  for (const c of typed) {
    const low = c.toLowerCase();
    const at = LATIN.indexOf(low);
    if (low === 'b') { result += LAM_ALEF; letter = true; }
    else if (at >= 0) { result += ARABIC[at]; letter = true; }
    else result += c;
  }
  return letter ? result : null;
}

function toLatin(typed) {
  let result = '';
  let letter = false;
  for (const c of typed.split(LAM_ALEF).join('b')) {
    const at = ARABIC.indexOf(c);
    if (at >= 0) { result += LATIN[at]; letter = true; }
    else result += c;
  }
  return letter ? result : null;
}

module.exports = { toArabic, toLatin };
},
"./franco.js": function (module, exports, require) {
'use strict';
// Can a word in Franco (Arabic typed in Latin letters and digits: "masraf", "7esab") be read as an Arabic word?
// The Arabic word is known, because it comes from the notes, so no word list is needed.

const TABLE = require('./franco-table.js');

const load = text => new Map(text.split('|').map(row => {
  const [piece, ...readings] = row.split(' ');
  return [piece, readings.map(one => {
    const digits = one.search(/[0-9]/);
    return [one.slice(0, digits), Number(one.slice(digits))];
  })];
}));
const ANY = load(TABLE.any);
const START = load(TABLE.start);
const END = load(TABLE.end);

const NEVER = 1e9;
const COST_PER_LETTER = 38;
// "bank" also finds البنك and والبنك
const GLUED = ['ال', 'وال', 'بال', 'لل'];

const looksLikeFranco = word => word.length >= 3 && /^[a-z2-9']+$/.test(word) && /[a-z]/.test(word);

/** True when the Latin word spells the Arabic word or its beginning. Both come normalized. */
function spells(latin, arabic) {
  if (fits(latin, arabic)) return true;
  return GLUED.some(glued => arabic.length > glued.length + 1 && arabic.startsWith(glued) && fits(latin, arabic.slice(glued.length)));
}

function fits(latin, arabic) {
  const n = latin.length;
  const m = arabic.length;
  const best = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(NEVER));
  best[0][0] = 0;

  const step = (table, piece, next, j, cost) => {
    for (const [letters, extra] of table.get(piece) || []) {
      const end = j + letters.length;
      if (end <= m && arabic.startsWith(letters, j) && cost + extra < best[next][end]) best[next][end] = cost + extra;
    }
  };

  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= m; j++) {
      const cost = best[i][j];
      if (cost >= NEVER) continue;
      for (let length = Math.min(3, n - i); length > 0; length--) {
        const piece = latin.substr(i, length);
        if (i + length === n) step(END, piece, n, j, cost);
        if (i === 0) step(START, piece, length, j, cost);
        step(ANY, piece, i + length, j, cost);
      }
      // A doubled consonant is one Arabic letter: "mo7ammed"
      if (latin[i] === latin[i + 1] && !'aeiou'.includes(latin[i])) step(ANY, latin[i], i + 2, j, cost);
    }
  }

  for (let j = Math.min(3, m); j <= m; j++) {
    if (best[n][j] + (j < m ? 25 : 0) <= COST_PER_LETTER * n) return true;
  }
  return false;
}

module.exports = { looksLikeFranco, spells };
},
"./franco-table.js": function (module, exports, require) {
'use strict';
// Made by tools/franco-table.js. Do not edit by hand.
module.exports = {
  any: "2 ا15 ء30 ق35 ي30 و40|3 ع0|4 ش40 ذ120|5 خ0|6 ط0|7 ح0 خ180|8 غ40 ق50|9 ص30 ق40|b ب0|p ب20|t ت0 ط80|th ث20 ذ80 ت120|g ج10 غ160 ق160|j ج0|7' خ0|h ه25 ح55|kh خ0|x كس30 خ80|d د10 ض70 ذ110|dh ذ20 ض40 ظ50|r ر0|z ز10 ذ80 ظ80|s س10 ص50 ث130|sh ش0|$ ش20|ch ش30 تش60|9' ض0|6' ظ0|3' غ0|gh غ0|f ف0|v ف20|q ق0|k ك10 ق90|c ك30 س60|ck ك20|l ل0|m م0|n ن0|2a قا50 ا20|w و10|y ي10|' 10 ء50 ع60|a 35 ا45|aa ا10|ah اه50|e 25 ي60 ا110|ee ي10|ii ي10|i 40 ي35|ea ي40 يا70|ie ي30 يي90|o 40 و40|oo و10|ou و10 80|u 40 و40|uu و10|ei ي20 اي50|ey ي20 اي60|ay ي20 اي40|ai ي20 اي40|au و20 او40|aw و20 او40|ow و20|aye اي20|ayi اي30|a2e اي20 اق40|a2i اي20 اق40",
  start: "2 ا5 ق30|a ا5 ع150|aa ا10|e ا5 ع160|i ا5 ي100|ee اي10|o ا10 او40 ع160|ou او20 ا40|oo او20 ا60|u ا10|ay اي10|ai اي10|ei اي10|ey اي10|aw او10|au او10|2a ا0 قا50|y ي0 ا150",
  end: "2 ء20 ق25 ا30 ي50|a ا15 ه15 ي25 اء80 140|ah ه10 اه20|aa ا10 اء40 اه60|e ي55 ه30 100|eh ه20 يه20|i ي5|y ي5|ee ي5 يه50|ie ي20 يه50|o و15 ه30 وا35 140|oh ه15 وه30|u و10 وا25 ه50|ou و10 وا15|oo و10 وا10 وه30|uh ه20 وه30|ia يه10 يا15|ya يه10 يا15|eya يه5 يا40|iya يه5 يا40|yya يه5|a' اء10 ع50|a2 اء15 ا30 اق40 ق50|an ان30 ا190 ن40|h ه15 ح70|w و10 وا80",
};
},
"./notes.js": function (module, exports, require) {
'use strict';
const { normalize, arabicWords } = require('./arabic.js');
const { plain } = require('./plain.js');
const { spells } = require('./franco.js');

const TEXT = 0;
const KEYBOARD = 1;
const FRANCO = 2;

/** The words of all notes, in memory only. */
class Notes {
  constructor() {
    this.notes = new Map(); // id: { title, body, words, updated }
    this.words = new Map(); // Arabic word: the ids of the notes that have it
  }

  get size() { return this.notes.size; }

  put(note) {
    this.remove(note.id);
    const title = normalize(note.title || '');
    const body = normalize(plain(note.body, note.markup_language));
    const words = new Set([...arabicWords(title), ...arabicWords(body)]);
    this.notes.set(note.id, { title, body, words, updated: note.user_updated_time || note.updated_time || 0 });
    for (const word of words) {
      const ids = this.words.get(word);
      if (ids) ids.add(note.id);
      else this.words.set(word, new Set([note.id]));
    }
  }

  remove(id) {
    const note = this.notes.get(id);
    if (!note) return;
    this.notes.delete(id);
    for (const word of note.words) {
      const ids = this.words.get(word);
      ids.delete(id);
      if (!ids.size) this.words.delete(word);
    }
  }

  /** The notes that have every part of the query: [{ id, way, needles }], the surest first, then the newest. */
  search(parts) {
    if (!parts.length) return [];
    const francoWords = parts.map(part => (part.franco ? [...this.words.keys()].filter(word => spells(part.franco, word)) : []));
    const found = [];
    for (const [id, note] of this.notes) {
      let way = TEXT;
      let inTitle = true;
      const needles = [];
      for (let i = 0; i < parts.length; i++) {
        const one = find(note, parts[i], francoWords[i]);
        if (!one) { way = -1; break; }
        way = Math.max(way, one.way);
        inTitle = inTitle && one.needles.some(needle => note.title.includes(needle));
        needles.push(...one.needles);
      }
      if (way >= 0) found.push({ id, way, needles, inTitle, updated: note.updated });
    }
    return found.sort((a, b) => a.way - b.way || b.inTitle - a.inTitle || b.updated - a.updated);
  }
}

function find(note, part, francoWords) {
  const has = text => note.title.includes(text) || note.body.includes(text);
  const texts = part.texts.filter(has);
  if (texts.length) return { way: TEXT, needles: texts };
  if (part.keyboard && has(part.keyboard)) return { way: KEYBOARD, needles: [part.keyboard] };
  const words = francoWords.filter(word => note.words.has(word));
  return words.length ? { way: FRANCO, needles: words } : null;
}

module.exports = { Notes, TEXT, KEYBOARD, FRANCO };
},
"./plain.js": function (module, exports, require) {
'use strict';
// The words of a note without the parts that nobody would search for: addresses of pictures inside Joplin, HTML tags, embedded files.

const HTML = 2; // Joplin's number for a note that was saved from the web as HTML
const MOST = 1000000;
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function plain(body, language) {
  let text = body || '';
  if (text.includes('base64,')) text = text.replace(/data:[a-z0-9.+/-]+;base64,[a-z0-9+/=\s]{40,}/gi, ' ');
  if (text.length > MOST) text = text.slice(0, MOST);
  if (text.includes(':/')) text = text.replace(/\]\(:\/[0-9a-f]{32}[^)\n]*\)/g, ']').replace(/:\/[0-9a-f]{32}/g, ' ');
  if (language === HTML) text = text.replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ');
  if (text.includes('&')) text = text.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]+));/gi, entity);
  return text;
}

function entity(all, decimal, hex, name) {
  if (name) return ENTITIES[name.toLowerCase()] || all;
  const code = decimal ? Number(decimal) : parseInt(hex, 16);
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
}

module.exports = { plain };
},
"./excerpt.js": function (module, exports, require) {
'use strict';
const { normalizeWithPlaces, isMark } = require('./arabic.js');

const BEFORE = 40;
const LENGTH = 180;

/** Where the needles stand in the text as it was written: [[from, to], …], in order and without overlaps. */
function marks(text, needles) {
  const { text: folded, places } = normalizeWithPlaces(text);
  const spans = [];
  for (const needle of new Set(needles)) {
    for (let at = folded.indexOf(needle); at >= 0; at = folded.indexOf(needle, at + needle.length)) {
      let to = places[at + needle.length - 1] + 1;
      while (to < text.length && isMark(text[to])) to++; // the vowel signs of the last letter
      spans.push([places[at], to]);
      if (spans.length > 2000) break;
    }
  }
  spans.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const kept = [];
  for (const span of spans) {
    const last = kept[kept.length - 1];
    if (last && span[0] < last[1]) last[1] = Math.max(last[1], span[1]);
    else kept.push(span);
  }
  return kept;
}

/** The text in pieces: [{ text, hit }] */
function pieces(text, spans) {
  const list = [];
  let from = 0;
  for (const [start, end] of spans) {
    if (start > from) list.push({ text: text.slice(from, start), hit: false });
    list.push({ text: text.slice(start, end), hit: true });
    from = end;
  }
  if (from < text.length) list.push({ text: text.slice(from), hit: false });
  return list;
}

const highlight = (text, needles) => pieces(text, marks(text, needles));

/** The part of a long text around the first needle, on one line. */
function excerpt(text, needles) {
  const [first] = marks(text, needles);
  let from = Math.max(0, (first ? first[0] : 0) - BEFORE);
  if (from > 0) {
    // begin with a whole word
    const blank = text.slice(from, first[0]).search(/\s/);
    if (blank >= 0) from += blank + 1;
  }
  let to = Math.min(text.length, from + LENGTH);
  if (to < text.length) {
    const blank = text.slice(from, to).search(/\s\S*$/);
    if (blank > BEFORE + 20) to = from + blank;
  }
  const line = text.slice(from, to).replace(/\s+/g, ' ').trim();
  if (!line) return [];
  return highlight((from > 0 ? '… ' : '') + line + (to < text.length ? ' …' : ''), needles);
}

module.exports = { highlight, excerpt };
},
"./words.js": function (module, exports, require) {
'use strict';
const ENGLISH = {
  dir: 'ltr',
  name: 'Arabic search',
  toggle: 'Show or hide Arabic search',
  placeholder: 'Arabic, Franco, or the wrong keyboard',
  close: 'Close',
  reading: 'Reading your notes: {0}',
  hint: 'أ إ آ ا are one letter here, and so are ة ه and ى ي. You can also type kahraba for كهرباء, or hgfk; when you meant البنك.',
  none: 'No note has this.',
  count: 'Notes found: {0}',
  first: 'Notes found: {0}. These are the first {1}.',
  untitled: 'Untitled',
  keyboard: 'other keyboard',
  franco: 'Franco',
  failed: 'Joplin did not hand over the notes: {0}',
  gone: 'This note is not there any more.',
};
const ARABIC = {
  dir: 'rtl',
  name: 'البحث العربي',
  toggle: 'إظهار البحث العربي أو إخفاؤه',
  placeholder: 'بالعربي، أو بالفرانكو، أو بلغة كيبورد غلط',
  close: 'إغلاق',
  reading: 'جارٍ قراءة ملاحظاتك: {0}',
  hint: 'هنا أ إ آ ا حرف واحد، وكذلك ة ه، وكذلك ى ي. ويمكنك أن تكتب kahraba لتجد كهرباء، أو hgfk; وأنت تقصد البنك.',
  none: 'لا توجد ملاحظة فيها هذا.',
  count: 'الملاحظات: {0}',
  first: 'الملاحظات: {0}. هذه أول {1}.',
  untitled: 'بدون عنوان',
  keyboard: 'لغة كيبورد أخرى',
  franco: 'فرانكو',
  failed: 'لم يسلّم جوبلين الملاحظات: {0}',
  gone: 'هذه الملاحظة لم تعد موجودة.',
};
const wordsFor = locale => (/^ar\b|^ar_/i.test(locale || '') ? ARABIC : ENGLISH);
const fill = (text, ...values) => text.replace(/\{(\d)\}/g, (all, i) => values[i]);
module.exports = { wordsFor, fill };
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
