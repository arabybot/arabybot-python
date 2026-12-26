import { HIGHLIGHT, REMOVE_HIGHLIGHT, SCROLL_INTO_VIEW } from 'storybook/highlight';
import type { ProjectAnnotations, Renderer } from 'storybook/internal/types';
import { addons } from 'storybook/preview-api';

import { compareDirections } from './compare.ts';
import { ADDON_ID, EVENTS, HIGHLIGHT_ID, PARAM_KEY } from './constants.ts';
import type { Findings, Result, RtlSideBySideParameters } from './types.ts';

/** True in the second frame, which only shows the story. The first one also looks for what did not mirror. */
const isSecondFrame = ((): boolean => {
  try {
    return window.frameElement?.getAttribute('data-addon') === ADDON_ID;
  } catch {
    return false;
  }
})();

const NOTHING: Findings = { css: [], icon: [], overflow: [], position: [], unreadable: [] };

let last: { storyId: string; canvas: Element; parameters: RtlSideBySideParameters } | undefined;
let listening = false;

function check(): void {
  if (!last) return;
  const { storyId, canvas, parameters } = last;
  let result: Result = { storyId, ...NOTHING };
  try {
    if (!parameters.disable) result = { storyId, ...compareDirections(canvas, parameters.rules) };
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
  }
  addons.getChannel().emit(EVENTS.RESULT, result);
}

/**
 * Storybook 11.1 places its outlines and their menu by `left`, and the browser's own style for them says `right: 0`.
 * On a right-to-left page the second one wins, and every outline lands at the right edge.
 */
function keepOutlinesInPlace(document: Document): void {
  const id = `${ADDON_ID}/outlines`;
  if (document.getElementById(id)) return;
  const style = document.createElement('style');
  style.id = id;
  style.textContent = '#storybook-highlights-root > [popover] { right: auto !important; }';
  document.head.append(style);
}

function listen(): void {
  if (listening) return;
  listening = true;
  const channel = addons.getChannel();
  if (!isSecondFrame) {
    channel.on(EVENTS.CHECK, check);
    return;
  }
  // Storybook talks to one frame. The panel sends the outlines for this one straight to it.
  window.addEventListener('message', ({ source, origin, data }) => {
    if (source !== window.parent || origin !== location.origin || data?.type !== HIGHLIGHT_ID) return;
    if (!data.highlight) {
      channel.emit(REMOVE_HIGHLIGHT, HIGHLIGHT_ID);
      return;
    }
    channel.emit(HIGHLIGHT, data.highlight);
    channel.emit(SCROLL_INTO_VIEW, data.highlight.selectors[0]);
  });
}

const preview: ProjectAnnotations<Renderer> = {
  initialGlobals: { direction: 'ltr' },

  beforeEach: ({ globals, viewMode, canvasElement }) => {
    if (viewMode !== 'story') return;
    (canvasElement as unknown as Element).ownerDocument.documentElement.dir = globals.direction === 'rtl' ? 'rtl' : 'ltr';
  },

  /** Runs after every render, also after a control was changed, and after the play function. */
  afterEach: ({ id, canvasElement, parameters, viewMode }) => {
    if (viewMode !== 'story') return;
    listen();
    keepOutlinesInPlace(document);
    if (isSecondFrame) return;
    last = { storyId: id, canvas: canvasElement as unknown as Element, parameters: parameters[PARAM_KEY] ?? {} };
    check();
  },
};

export default preview;
