import { fix } from 'fix-arabic-text';

// Text that was read with the wrong table, or copied out of a PDF. Links, HTML entities and escapes are written that
// way on purpose in a CMS, so a mark after their first sign keeps the repair away from them.
const DAMAGE = new Set(['utf8', 'win1256', 'iso6', 'shapes', 'reversed']);
const ON_PURPOSE = /[%&\\=](?=\S)/g;
const MARK = '\uF8FE';

const known = new Map();

/** The text as it was before it was damaged, and how many of its letters were never saved. Good text comes back as it is. */
export function repair(text) {
  if (!/[^\x00-\x7F]/.test(text) || text.includes(MARK)) return { text, lost: 0 };
  let answer = known.get(text);
  if (!answer) {
    const made = fix(text.replace(ON_PURPOSE, `$&${MARK}`));
    const damaged = made.steps.length > 0 && made.steps.every(({ kind }) => DAMAGE.has(kind));
    answer = damaged ? { text: made.text.replaceAll(MARK, ''), lost: made.lost } : { text, lost: 0 };
    known.set(text, answer);
  }
  return answer;
}

/** A copy of any value of the form with its damaged text repaired. `changes` gets each text before and after. */
export function repairAll(value, changes) {
  if (typeof value === 'string') {
    const { text, lost } = repair(value);
    if (text !== value) changes.push({ before: value, after: text, lost });
    return text;
  }
  if (Array.isArray(value)) return value.map(inside => repairAll(inside, changes));
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([key, inside]) => [key, repairAll(inside, changes)]));
  }
  return value;
}
