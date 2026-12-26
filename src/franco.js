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
