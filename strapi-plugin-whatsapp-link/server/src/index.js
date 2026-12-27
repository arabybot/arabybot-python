const PLUGIN = 'whatsapp-link';
const FIELD = `plugin::${PLUGIN}.link`;

// A link that opens a chat, and nothing else: the admin panel and the API both refuse any other text.
const PATTERN = '^https:\\/\\/wa\\.me\\/\\d{7,15}(\\?text=\\S+)?$';

export default {
  register({ strapi }) {
    strapi.customFields.register({ name: 'link', plugin: PLUGIN, type: 'text', inputSize: { default: 6, isResizable: true } });

    for (const model of [...Object.values(strapi.contentTypes), ...Object.values(strapi.components)]) {
      for (const attribute of Object.values(model.attributes)) {
        if (attribute.customField !== FIELD || attribute.regex) continue;
        // Hidden from lists of the attribute's keys: the Content-Type Builder copies those into the project's schema files.
        Object.defineProperty(attribute, 'regex', { value: PATTERN, enumerable: false, configurable: true, writable: true });
      }
    }
  },
};
