import { read, write } from './link.js';

const modelOf = record => record?.relationships?.item_type?.data?.id;

/**
 * The fields of a record, and of the blocks in it, that hold a number which is not a link yet.
 * `fields` are the fields that use the plugin. `load` gives the saved record when the payload does not name its model.
 */
export async function unfinished(record, fields, load) {
  if (!fields.length) return [];
  const model = modelOf(record) ?? (record.id && modelOf(await load(record.id)));
  const found = [];
  look(record, model, true);
  return found;

  function look(item, itsModel, top) {
    const attributes = item.attributes ?? {};
    for (const { attributes: field, relationships } of fields) {
      if (relationships.item_type.data.id !== itsModel || !(field.api_key in attributes)) continue;
      const value = attributes[field.api_key];
      const values = field.localized ? Object.entries(value ?? {}) : [[undefined, value]];
      for (const [locale, text] of values) {
        if (text && write(read(text)).problem) found.push({ label: field.label, path: field.api_key, locale, top });
      }
    }
    blocksIn(attributes).forEach(block => look(block, modelOf(block), false));
  }
}

function blocksIn(value) {
  if (!value || typeof value !== 'object') return [];
  if (value.attributes && modelOf(value)) return [value];
  return Object.values(value).flatMap(blocksIn);
}
