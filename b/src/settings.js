import { countries } from './countries.js';
import { dress, make } from './dom.js';
import { wordsFor } from './words.js';

let select;

/** The one setting of the field: whose numbers are written without + and the country code. */
export function drawSettings(ctx) {
  dress(ctx);
  if (!select) {
    const words = wordsFor(ctx);
    select = make('select', { id: 'country', attributes: { 'aria-describedby': 'about' }, onchange: () => ctx.setParameters({ country: select.value || null }) },
      make('option', { value: '', textContent: words.none }),
      ...countries(ctx.ui.locale).map(({ id, code, name }) => make('option', { value: id, textContent: `${name} (+${code})` })));
    document.body.replaceChildren(
      make('label', { htmlFor: 'country', textContent: words.ofCountry }), select,
      make('p', { id: 'about', className: 'about', textContent: words.about }));
    ctx.startAutoResizer();
  }
  select.value = ctx.parameters.country ?? '';
}
