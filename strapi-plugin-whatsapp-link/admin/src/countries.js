import codes from './phones/codes.json';
import { namesIn } from './names.js';

/** Every country as { id, code }, in the order of its English name. */
export function countries() {
  const name = namesIn('en');
  return Object.entries(codes)
    .map(([id, code]) => ({ id, code }))
    .sort((a, b) => name(a.id).localeCompare(name(b.id), 'en'));
}
