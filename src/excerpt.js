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
