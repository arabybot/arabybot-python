export type Direction = 'ltr' | 'rtl';
export type Kind = 'css' | 'icon' | 'overflow' | 'position';

/** A declaration that names a side of the screen, on an element that did not mirror. */
export interface CssFinding {
  /** The selector of the rule, or the element whose style attribute it is. */
  where: string;
  /** The file, when the browser knows it. */
  source: string;
  declared: string;
  instead: string;
  /** How many elements of the story it holds back. */
  elements: string[];
}

export interface ElementFinding {
  name: string;
  detail: string;
  elements: string[];
}

export interface Findings {
  css: CssFinding[];
  icon: ElementFinding[];
  overflow: ElementFinding[];
  position: ElementFinding[];
  /** Stylesheets from other sites, which the browser does not let a page read. */
  unreadable: string[];
}

export interface Result extends Findings {
  storyId: string;
  disabled?: boolean;
  error?: string;
}

export interface RtlSideBySideParameters {
  /** One frame and no check, for a story, a component or the whole Storybook. */
  disable?: boolean;
  /** Switches one kind of finding off: `{ css: false }`. */
  rules?: Partial<Record<Kind, boolean>>;
  /** Globals for the right-to-left frame only, such as `{ locale: 'ar' }` for a toolbar of your own. */
  rtlGlobals?: Record<string, string | number | boolean>;
}
