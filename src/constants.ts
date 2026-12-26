export const ADDON_ID = 'storybook-addon-rtl-side-by-side';
export const PANEL_ID = `${ADDON_ID}/panel`;
export const TOOL_ID = `${ADDON_ID}/tool`;
export const FRAMES_ID = `${ADDON_ID}/frames`;
export const HIGHLIGHT_ID = `${ADDON_ID}/highlight`;
export const PARAM_KEY = 'rtlSideBySide';

export const EVENTS = {
  /** Preview to manager: what did not mirror in a story. */
  RESULT: `${ADDON_ID}/result`,
  /** Manager to preview: compare the two directions again, as the story stands now. */
  CHECK: `${ADDON_ID}/check`,
};
