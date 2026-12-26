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
