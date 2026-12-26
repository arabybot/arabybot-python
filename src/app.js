import { words } from './words.js';

// The mark keeps the plus sign on the left when the Data Studio runs from right to left.
const NUMBER = '\u200e+201001234567';

const field = (name, width, texts, { type = 'string', required = false, hidden = false, ...meta } = {}) => ({
  field: name,
  name: texts[name],
  type,
  meta: { width, interface: 'input', note: texts[`${name}_note`], required, hidden, ...meta },
});
const list = texts => ({
  type: 'json',
  interface: 'list',
  options: { template: '{{ value }}', addLabel: texts.add, fields: [{ field: 'value', name: texts.value, type: 'string', meta: { width: 'full', interface: 'input' } }] },
});

export default {
  id: 'arabybot-whatsapp-message',
  icon: 'chat',
  // Directus reads these again each time the language of the Data Studio changes.
  get name() { return words().name; },
  get description() { return words().description; },

  overview: ({ to, kind, template, text }) => {
    const w = words();
    return [
      { label: w.to, text: String(to ?? '') },
      kind === 'text' ? { label: w.text, text: String(text ?? '').replace(/\s+/g, ' ').slice(0, 80) } : { label: w.template, text: String(template ?? '') },
    ];
  },

  options: ({ kind } = {}) => {
    const w = words();
    const asText = kind === 'text';
    return [
      field('key', 'full', w, { required: true, options: { masked: true, placeholder: 'abk_…' } }),
      field('to', 'half', w, { required: true, options: { placeholder: NUMBER } }),
      {
        ...field('kind', 'half', w, { interface: 'select-dropdown', options: { choices: [{ text: w.kind_template, value: 'template' }, { text: w.kind_text, value: 'text' }] } }),
        schema: { default_value: 'template' },
      },
      field('text', 'full', w, { type: 'text', interface: 'input-multiline', required: asText, hidden: !asText }),
      field('template', 'half', w, { required: !asText, hidden: asText, options: { placeholder: 'order_shipped', font: 'monospace' } }),
      field('template_language', 'half', w, { hidden: asText, options: { placeholder: 'en', font: 'monospace' } }),
      field('variables', 'full', w, { ...list(w), hidden: asText }),
      field('header', 'full', w, { hidden: asText }),
      field('buttons', 'full', w, { ...list(w), hidden: asText }),
      field('reference', 'half', w, { options: { placeholder: 'order-{{ $trigger.keys[0] }}-shipped' } }),
      field('from', 'half', w, { options: { placeholder: NUMBER } }),
    ];
  },
};
