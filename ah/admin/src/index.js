import { Earth } from '@strapi/icons';
import { framed } from './direction.js';
import { allowed, key, PLUGIN } from './plugin.js';

export default {
  register(app) {
    app.registerPlugin({ id: PLUGIN, name: 'Domain Expiry' });

    app.widgets.register({
      id: 'dates',
      pluginId: PLUGIN,
      icon: Earth,
      title: { id: key('title'), defaultMessage: 'Domain expiry' },
      link: { label: { id: key('manage'), defaultMessage: 'All domains' }, href: `/settings/${PLUGIN}` },
      permissions: allowed.read,
      component: async () => (await import('./components/Widget.jsx')).default,
    });
  },

  bootstrap(app) {
    app.addSettingsLink('global', {
      id: PLUGIN,
      to: PLUGIN,
      intlLabel: { id: key('title'), defaultMessage: 'Domain expiry' },
      permissions: allowed.settings,
      Component: () => import('./pages/Settings.jsx'),
    });
  },

  registerTrads({ locales }) {
    return Promise.all(
      locales.map(async locale => {
        try {
          const { default: words } = await import(`./translations/${locale}.json`);
          return { locale, data: Object.fromEntries(Object.entries(words).map(([id, text]) => [key(id), framed(locale, text)])) };
        } catch {
          // This language has no translation yet: the English words are shown.
          return { locale, data: {} };
        }
      }),
    );
  },
};
