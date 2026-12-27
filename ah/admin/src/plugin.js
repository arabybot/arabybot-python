export const PLUGIN = 'domain-expiry';

export const key = id => `${PLUGIN}.${id}`;

export const allowed = {
  read: [{ action: `plugin::${PLUGIN}.read`, subject: null }],
  settings: [{ action: `plugin::${PLUGIN}.settings`, subject: null }],
};
