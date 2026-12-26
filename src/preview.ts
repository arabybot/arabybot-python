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

/** The outlines for the second frame. Storybook talks to one frame, so the panel sends them straight to this one. */
let outlined: { selectors: string[] } | undefined;

function outline(): void {
  const channel = addons.getChannel();
  if (!outlined) {
    channel.emit(REMOVE_HIGHLIGHT, HIGHLIGHT_ID);
    return;
  }
  channel.emit(HIGHLIGHT, outlined);
  channel.emit(SCROLL_INTO_VIEW, outlined.selectors[0]);
}

/**
 * Storybook listens to its own frame only. What this one says would be dropped, with a warning in the console when it
 * arrives after the frame has moved on to another story, so it stays inside.
 */
async function keepEventsHere(): Promise<void> {
  const channel = await addons.ready();
  if (!channel.receive) return;
  channel.emit = (type, ...args) => channel.receive({ type, args, from: ADDON_ID });
}

let rendered = false;
if (isSecondFrame) {
  void keepEventsHere();
  window.addEventListener('message', ({ source, origin, data }) => {
    if (source !== window.parent || origin !== location.origin || data?.type !== HIGHLIGHT_ID) return;
    outlined = data.highlight;
    if (rendered) outline();
  });
}

/** Once, when the first story is there. */
function start(): void {
  if (rendered) return;
  rendered = true;
  keepOutlinesInPlace(document);
  if (!isSecondFrame) addons.getChannel().on(EVENTS.CHECK, check);
  else if (outlined) outline();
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
    start();
    if (isSecondFrame) return;
    last = { storyId: id, canvas: canvasElement as unknown as Element, parameters: parameters[PARAM_KEY] ?? {} };
    check();
  },
};

export default preview;
