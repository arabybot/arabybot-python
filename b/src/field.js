import { read, write } from './link.js';
import { at, dress, make } from './dom.js';
import { namesIn } from './names.js';
import { wordsFor } from './words.js';

let parts;
let typed = { value: null };
// The values the form may still hold while it has not taken the last change yet. They must not undo what is being typed.
let earlier = new Set();

/** Draws the field, and draws it again each time the form changes. */
export function drawField(ctx) {
  dress(ctx);
  parts ??= build(ctx);
  parts.ctx = ctx;

  const saved = at(ctx.formValues, ctx.fieldPath) ?? '';
  // What was typed stays as it was typed, until the record itself changes: a revert, or an older version.
  if (typed.value === saved) {
    earlier.clear();
  } else if (!earlier.has(saved)) {
    typed = { ...read(saved), value: saved };
    parts.number.value = typed.number;
    parts.message.value = typed.message;
  }
  parts.number.disabled = parts.message.disabled = ctx.disabled;
  say(ctx);
}

function build(ctx) {
  const words = wordsFor(ctx);
  const number = make('input', {
    id: 'number', type: 'tel', autocomplete: 'off', dir: 'ltr',
    placeholder: ctx.parameters.country ? '' : /\+[\d ]+\d/.exec(words.plus)[0],
    attributes: { 'aria-describedby': 'state' },
    oninput: change,
  });
  const message = make('textarea', { id: 'message', rows: 2, dir: 'auto', placeholder: words.example, oninput: change });
  const state = make('div', { id: 'state', attributes: { role: 'status' } });
  document.body.replaceChildren(
    make('div', { className: 'row' },
      make('p', {}, make('label', { htmlFor: 'number', textContent: words.number }), number),
      make('p', { className: 'wide' }, make('label', { htmlFor: 'message', textContent: words.message }), message)),
    state,
  );
  ctx.startAutoResizer();
  return { number, message, state };
}

function change() {
  const { ctx } = parts;
  const next = { number: parts.number.value, message: parts.message.value };
  const { value } = write(next, ctx.parameters.country);
  if (value !== typed.value) earlier.add(typed.value);
  earlier.delete(value);
  typed = { ...next, value };
  say(ctx);
  ctx.setFieldValue(ctx.fieldPath, value || null);
}

function say(ctx) {
  const words = wordsFor(ctx);
  const { value, region, problem } = write(typed, ctx.parameters.country);
  const country = namesIn(ctx.ui.locale);
  parts.number.setAttribute('aria-invalid', String(Boolean(problem)));
  if (problem) {
    const why = words[problem].replace('{country}', () => country(ctx.parameters.country));
    parts.state.replaceChildren(make('span', { className: 'wrong', textContent: why }));
  } else if (value) {
    parts.state.replaceChildren(
      make('a', { href: value, target: '_blank', rel: 'noopener', textContent: words.open }),
      make('span', { textContent: `${read(value).number}${region ? ` · ${country(region)}` : ''}` }),
    );
  } else {
    parts.state.replaceChildren();
  }
}
