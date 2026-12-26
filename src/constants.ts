export const ADDON_ID = 'storybook-addon-arabic-text';
export const PANEL_ID = `${ADDON_ID}/panel`;
export const HIGHLIGHT_ID = `${ADDON_ID}/highlight`;
export const PARAM_KEY = 'arabicText';

export const EVENTS = {
  /** Preview to manager: what the check found in a story. */
  RESULT: `${ADDON_ID}/result`,
  /** Manager to preview: look at the story again, as it stands now. */
  CHECK: `${ADDON_ID}/check`,
};
