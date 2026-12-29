import { repairAll } from './repair.js';

/** The kinds of field that hold text written by people. */
const TEXT = new Set(['string', 'text', 'structured_text', 'rich_text', 'single_block', 'seo', 'file', 'gallery']);

/** Each field, and each language of it, that holds damaged text: where it is, what it says, and the value that repairs it. */
export function damagedFields(formValues, fields) {
  return fields
    .filter(({ attributes }) => TEXT.has(attributes.field_type))
    .sort((a, b) => a.attributes.position - b.attributes.position)
    .flatMap(({ attributes: { api_key: key, label, localized } }) => {
      const value = formValues[key];
      const places = localized ? Object.entries(value ?? {}).map(([locale, inside]) => ({ path: `${key}.${locale}`, locale, inside })) : [{ path: key, inside: value }];
      return places.flatMap(({ path, locale, inside }) => {
        const changes = [];
        const repaired = repairAll(inside, changes);
        return changes.length ? [{ path, key, label, locale, repaired, changes }] : [];
      });
    });
}
