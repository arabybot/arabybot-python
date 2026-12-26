import { words } from './words.js';

const input = (field, width, options = {}, more = {}) => ({ field, type: 'string', meta: { width, interface: 'input', options, ...more } });

export default {
  id: 'domain-expiry',
  icon: 'event_busy',
  // Directus reads these again each time the language of the Data Studio changes.
  get name() { return words().name; },
  get description() { return words().description; },

  overview: ({ domains, days }) => [
    { label: words().domains, text: typeof domains === 'string' ? domains.trim().replace(/\s*\n\s*/g, ', ') : JSON.stringify(domains ?? '') },
    { label: words().days, text: String(days ?? 30) },
  ],

  options: () => {
    const w = words();
    return [
      {
        field: 'domains',
        name: w.domains,
        type: 'text',
        meta: { width: 'full', interface: 'input-multiline', required: true, note: w.domains_note, options: { placeholder: 'example.com\nexample.org' } },
      },
      { ...input('field', 'full', { placeholder: 'domain', font: 'monospace' }, { note: w.field_note }), name: w.field },
      {
        field: 'days',
        name: w.days,
        type: 'integer',
        meta: { width: 'half', interface: 'input', options: { min: 1, step: 1 }, note: w.days_note },
        schema: { default_value: 30 },
      },
      {
        field: 'language',
        name: w.language,
        type: 'string',
        meta: { width: 'half', interface: 'select-dropdown', options: { choices: [{ text: 'English', value: 'en' }, { text: 'العربية', value: 'ar' }] }, note: w.language_note },
        schema: { default_value: w.code },
      },
    ];
  },
};
