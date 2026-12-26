import { definePreviewAddon } from 'storybook/internal/csf';

import annotations from './preview.ts';
import type { RtlSideBySideParameters } from './types.ts';

export { compareDirections } from './compare.ts';
export type { CssFinding, Direction, ElementFinding, Findings, Kind, RtlSideBySideParameters } from './types.ts';

export interface RtlSideBySideTypes {
  parameters: { rtlSideBySide?: RtlSideBySideParameters };
  globals: { direction?: 'ltr' | 'rtl' };
}

export default () => definePreviewAddon<RtlSideBySideTypes>(annotations);
