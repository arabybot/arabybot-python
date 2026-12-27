import { FieldIcon } from './components/FieldIcon.jsx';
import { countries } from './countries.js';
import { framed } from './direction.js';
import { namesIn } from './names.js';
import { key, PLUGIN } from './plugin.js';

export default {
  register(app) {
    app.registerPlugin({ id: PLUGIN, name: 'WhatsApp Link' });

    const english = namesIn('en');
    const options = countries()
      .map(({ id, code }) => ({ key: id, value: id, metadatas: { intlLabel: { id: key(`country.${id}`), defaultMessage: `${english(id)} (+${code})` } } }));

    app.customFields.register({
      name: 'link',
      pluginId: PLUGIN,
      type: 'text',
      icon: FieldIcon,
      intlLabel: { id: key('field'), defaultMessage: 'WhatsApp link' },
      intlDescription: { id: key('field.description'), defaultMessage: 'A phone number and a message, saved as a chat link' },
      components: { Input: async () => import('./components/Input.jsx') },
      options: {
        base: [
          {
            sectionTitle: null,
            items: [
              {
                name: 'options.country',
                type: 'select',
                intlLabel: { id: key('option.country'), defaultMessage: 'Country of the numbers' },
                description: { id: key('option.country.description'), defaultMessage: 'For numbers written without + or 00, like 0100 123 4567.' },
                options: [
                  { key: 'none', value: 'none', metadatas: { intlLabel: { id: key('option.country.none'), defaultMessage: 'None: every number starts with +' } } },
                  ...options,
                ],
              },
            ],
          },
        ],
        advanced: [
          {
            sectionTitle: { id: 'global.settings', defaultMessage: 'Settings' },
            items: [
              {
                name: 'required',
                type: 'checkbox',
                intlLabel: { id: key('option.required'), defaultMessage: 'Required field' },
                description: { id: key('option.required.description'), defaultMessage: 'An entry cannot be published while this field is empty.' },
              },
              {
                name: 'private',
                type: 'checkbox',
                intlLabel: { id: key('option.private'), defaultMessage: 'Private field' },
                description: { id: key('option.private.description'), defaultMessage: 'The API does not show this field.' },
              },
            ],
          },
        ],
      },
    });
  },

  registerTrads({ locales }) {
    return Promise.all(
      locales.map(async locale => {
        const names = namesIn(locale);
        const data = Object.fromEntries(countries().map(({ id, code }) => [key(`country.${id}`), `${names(id)} (\u2066+${code}\u2069)`]));
        try {
          const { default: words } = await import(`./translations/${locale}.json`);
          for (const [id, text] of Object.entries(words)) data[key(id)] = framed(locale, text);
        } catch {
          // This language has no translation yet: the English words are shown.
        }
        return { locale, data };
      }),
    );
  },
};
