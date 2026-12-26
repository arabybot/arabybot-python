export type RuleId =
  | 'direction'
  | 'font'
  | 'cut-text'
  | 'tight-lines'
  | 'letter-spacing'
  | 'language'
  | 'punctuation'
  | 'digits'
  | 'italic'
  | 'case'
  | 'justify';

export type Level = 'error' | 'warning';

/** One element that a rule found. */
export interface FoundElement {
  /** A CSS selector that finds this element in the story, and no other. */
  selector: string;
  /** The element as a person would write it, such as `h3.title`. */
  name: string;
  /** The start of its text. */
  text: string;
  /** What was measured, such as `letter-spacing: 2px`. */
  detail: string;
  /** The text as it should be, when the rule can say so. */
  suggestion?: string;
}

export interface Finding {
  rule: RuleId;
  level: Level;
  title: string;
  why: string;
  fix: string;
  code: string;
  elements: FoundElement[];
}

export interface ArabicTextParameters {
  /** Switches the check off for a story, a component or the whole Storybook. */
  disable?: boolean;
  /** Switches single rules off: `{ digits: false }`. */
  rules?: Partial<Record<RuleId, boolean>>;
}

export interface Result {
  storyId: string;
  disabled?: boolean;
  /** How many elements with Arabic text the check looked at. */
  checked: number;
  findings: Finding[];
  error?: string;
}
