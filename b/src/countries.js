import codes from './phones/codes.json' with { type: 'json' };
import { namesIn } from './names.js';

/** Every country as { id, code, name }, in the order of its name in a language. */
export function countries(locale) {
  const name = namesIn(locale);
  return Object.entries(codes)
    .map(([id, code]) => ({ id, code, name: name(id) }))
    .sort((a, b) => a.name.localeCompare(b.name, locale));
}
