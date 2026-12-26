import { addons } from 'storybook/preview-api';
import type { ProjectAnnotations, Renderer } from 'storybook/internal/types';

import { inspect } from './check.ts';
import { EVENTS, PARAM_KEY } from './constants.ts';
import type { ArabicTextParameters, Result } from './types.ts';

/** The story, and what it put elsewhere on the page: dialogs, menus and tooltips that open in the body. */
function rootsOf(canvas: Element): Element[] {
  const { body } = canvas.ownerDocument;
  const elsewhere = [...body.children].filter(
    (e) => !e.contains(canvas) && !e.matches('script, style, link, [id^="storybook-"], [class^="sb-"], [id^="vite-"], vite-error-overlay'),
  );
  return [canvas, ...elsewhere];
}

let last: { storyId: string; canvas: Element; parameters: ArabicTextParameters } | undefined;
let listening = false;

async function check(): Promise<void> {
  if (!last) return;
  const { storyId, canvas, parameters } = last;
  let result: Result = { storyId, checked: 0, findings: [] };
  if (parameters.disable) {
    result.disabled = true;
  } else {
    try {
      result = { storyId, ...(await inspect(rootsOf(canvas), parameters.rules)) };
    } catch (error) {
      result.error = error instanceof Error ? error.message : String(error);
    }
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
    }
    await check();
  },
};

export default preview;
