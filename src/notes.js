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
