import { definePreviewAddon } from 'storybook/internal/csf';

import annotations from './preview.ts';
import type { ArabicTextParameters } from './types.ts';

export { checkArabicText } from './check.ts';
export type { ArabicTextParameters, Finding, FoundElement, Level, RuleId } from './types.ts';

export interface ArabicTextTypes {
  parameters: { arabicText?: ArabicTextParameters };
}

export default () => definePreviewAddon<ArabicTextTypes>(annotations);
