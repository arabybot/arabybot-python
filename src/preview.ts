import { addons } from 'storybook/preview-api';
import type { ProjectAnnotations, Renderer } from 'storybook/internal/types';

import { inspect } from './check.ts';
import { ADDON_ID, EVENTS, PARAM_KEY } from './constants.ts';
import type { ArabicTextParameters, Result } from './types.ts';

/** The story, and what it put elsewhere on the page: dialogs, menus and tooltips that open in the body. */
function rootsOf(canvas: Element): Element[] {
  const { body } = canvas.ownerDocument;
  const elsewhere = [...body.children].filter(
    (e) => !e.contains(canvas) && !e.matches('script, style, link, [id^="storybook-"], [class^="sb-"], [id^="vite-"], vite-error-overlay'),
  );
  return [canvas, ...elsewhere];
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

let last: { storyId: string; canvas: Element; parameters: ArabicTextParameters } | undefined;
let listening = false;

async function check(): Promise<void> {
  if (!last) return;
  const { storyId, canvas, parameters } = last;
  let result: Result = { storyId, checked: 0, findings: [] };
  try {
    if (!parameters.disable) result = { storyId, ...(await inspect(rootsOf(canvas), parameters.rules)) };
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
  }
  addons.getChannel().emit(EVENTS.RESULT, result);
}

const preview: ProjectAnnotations<Renderer> = {
  /** Runs after every render, also after a control was changed, and after the play function. */
  afterEach: async ({ id, canvasElement, parameters, viewMode }) => {
    if (viewMode !== 'story') return;
    last = { storyId: id, canvas: canvasElement as unknown as Element, parameters: parameters[PARAM_KEY] ?? {} };
    if (!listening) {
      listening = true;
      addons.getChannel().on(EVENTS.CHECK, check);
      keepOutlinesInPlace(document);
    }
    await check();
  },
};

export default preview;
