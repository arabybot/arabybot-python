import domains, { Refused } from './domains.js';

const PLUGIN = 'domain-expiry';
const allow = uid => ({ policies: [{ name: 'admin::hasPermissions', config: { actions: [`plugin::${PLUGIN}.${uid}`] } }] });

export default {
  bootstrap({ strapi }) {
    return strapi.admin.services.permission.actionProvider.registerMany([
      { section: 'plugins', pluginName: PLUGIN, uid: 'read', displayName: 'See when the domains expire' },
      { section: 'plugins', pluginName: PLUGIN, uid: 'settings', displayName: 'Choose the domains' },
    ]);
  },

  services: { domains },

  controllers: {
    domains: ({ strapi }) => {
      const service = () => strapi.plugin(PLUGIN).service('domains');
      return {
        async dates(ctx) {
          ctx.body = await service().dates();
        },
        async check(ctx) {
          ctx.body = await service().dates({ now: true });
        },
        async settings(ctx) {
          ctx.body = await service().settings();
        },
        async save(ctx) {
          try {
            ctx.body = await service().save(ctx.request.body ?? {});
          } catch (error) {
            if (!(error instanceof Refused)) throw error;
            return ctx.badRequest(error.message, error.details);
          }
        },
      };
    },
  },

  routes: {
    admin: {
      type: 'admin',
      routes: [
        { method: 'GET', path: '/dates', handler: 'domains.dates', config: allow('read') },
        { method: 'POST', path: '/check', handler: 'domains.check', config: allow('read') },
        { method: 'GET', path: '/settings', handler: 'domains.settings', config: allow('settings') },
        { method: 'PUT', path: '/settings', handler: 'domains.save', config: allow('settings') },
      ],
    },
  },
};
