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
