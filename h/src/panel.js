import { dress, make } from './dom.js';
import { damagedFields } from './find.js';
import { wordsFor } from './words.js';

let fields;
let latest;
let drawn;

/** Draws the panel, and draws it again when the texts of the record change. */
export async function drawPanel(ctx) {
  latest = ctx;
  dress(ctx);
  if (!fields) {
    fields = ctx.loadItemTypeFields(ctx.itemType.id);
    ctx.startAutoResizer();
  }
  const all = await fields;
  if (latest !== ctx) return;

  const found = damagedFields(ctx.formValues, all);
  const state = JSON.stringify([ctx.ui.locale, found.map(({ path, changes }) => [path, changes])]);
  if (state === drawn) return;
  drawn = state;

  const words = wordsFor(ctx);
  if (!found.length) {
    document.body.replaceChildren(make('p', { className: 'fine', textContent: words.fine }));
    return;
  }
  document.body.replaceChildren(
    make('ul', {}, ...found.map(one => entry(one, words))),
    ...(found.length > 1 ? [button(words.all(found.length), found, 'main')] : []),
    make('p', { className: 'note', textContent: words.save }),
  );
}

function entry(one, words) {
  const { label, locale, changes } = one;
  const [first] = changes;
  const lost = changes.reduce((sum, change) => sum + change.lost, 0);
  return make('li', {},
    make('h2', {}, label, ...(locale ? [make('span', { className: 'locale', textContent: locale })] : [])),
    make('p', { className: 'before', dir: 'ltr', textContent: excerpt(first.before) }),
    make('p', { className: 'after', dir: 'auto', textContent: excerpt(first.after) }),
    ...(changes.length > 1 ? [make('p', { className: 'note', textContent: words.more(changes.length - 1) })] : []),
    ...(lost ? [make('p', { className: 'note', textContent: words.lost })] : []),
    button(words.one, [one], ''));
}

function button(text, found, className) {
  return make('button', {
    type: 'button', className, textContent: text, disabled: latest.isSubmitting,
    async onclick() {
      this.disabled = true;
      for (const { path, repaired } of found) await latest.setFieldValue(path, repaired);
    },
  });
}

/** The start of a text without its HTML tags, for the panel. */
function excerpt(text) {
  const plain = text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return plain.length > 140 ? `${plain.slice(0, 140)}…` : plain;
}
