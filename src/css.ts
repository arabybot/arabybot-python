/** Which declarations name a side of the screen, and what to write so that they follow the direction of the text. */

export interface StyleLike {
  getPropertyValue(name: string): string;
}

export interface Physical {
  declared: string;
  instead: string;
  /** Properties to compare: the first left to right must be the second right to left. One name alone must change by itself. */
  compare: [string, string][];
  /** False for a value such as 0 that moves nothing by itself. */
  moves: boolean;
}

interface Pair {
  left: string;
  right: string;
  start: string;
  end: string;
  /** The logical property that takes both values. */
  both?: string;
}

const box = (name: string): Pair => ({
  left: `${name}-left`,
  right: `${name}-right`,
  start: `${name}-inline-start`,
  end: `${name}-inline-end`,
  both: `${name}-inline`,
});

const PAIRS: Pair[] = [
  box('margin'),
  box('padding'),
  { left: 'left', right: 'right', start: 'inset-inline-start', end: 'inset-inline-end', both: 'inset-inline' },
  box('scroll-margin'),
  box('scroll-padding'),
  { left: 'border-top-left-radius', right: 'border-top-right-radius', start: 'border-start-start-radius', end: 'border-start-end-radius' },
  { left: 'border-bottom-left-radius', right: 'border-bottom-right-radius', start: 'border-end-start-radius', end: 'border-end-end-radius' },
];

const KEYWORDS: Record<string, { left: string; right: string }> = {
  'text-align': { left: 'start', right: 'end' },
  float: { left: 'inline-start', right: 'inline-end' },
  clear: { left: 'inline-start', right: 'inline-end' },
  'justify-content': { left: 'start', right: 'end' },
  'justify-items': { left: 'start', right: 'end' },
  'justify-self': { left: 'start', right: 'end' },
};

const STILL = /^(?:0(?:px|%|em|rem)?|auto|none|initial|unset|inherit|revert|revert-layer|)$/;

function borderOf(style: StyleLike, side: 'left' | 'right'): string {
  const shorthand = style.getPropertyValue(`border-${side}`);
  if (shorthand) return shorthand;
  return ['width', 'style', 'color']
    .map((part) => style.getPropertyValue(`border-${side}-${part}`))
    .filter((value) => value && value !== 'initial')
    .join(' ');
}

export function physicalDeclarations(style: StyleLike): Physical[] {
  const found: Physical[] = [];
  const add = (declared: string, instead: string, compare: [string, string][], values: string[]): void => {
    found.push({ declared, instead, compare, moves: values.some((value) => !STILL.test(value)) });
  };

  for (const { left, right, start, end, both } of PAIRS) {
    const l = style.getPropertyValue(left).trim();
    const r = style.getPropertyValue(right).trim();
    const compare: [string, string][] = [[left, right]];
    if (l === r) continue;
    if (l && r) {
      add(`${left}: ${l}; ${right}: ${r};`, both ? `${both}: ${l} ${r};` : `${start}: ${l}; ${end}: ${r};`, compare, [l, r]);
    } else if (l) add(`${left}: ${l};`, `${start}: ${l};`, compare, [l]);
    else add(`${right}: ${r};`, `${end}: ${r};`, compare, [r]);
  }

  const [l, r] = [borderOf(style, 'left'), borderOf(style, 'right')];
  if (l !== r) {
    const parts = ['width', 'style', 'color'].map((part): [string, string] => [`border-left-${part}`, `border-right-${part}`]);
    const [declared, instead] = [
      [l && `border-left: ${l};`, r && `border-right: ${r};`],
      [l && `border-inline-start: ${l};`, r && `border-inline-end: ${r};`],
    ].map((sides) => sides.filter(Boolean).join(' '));
    add(declared!, instead!, parts, [l, r]);
  }

  for (const [property, sides] of Object.entries(KEYWORDS)) {
    const value = style.getPropertyValue(property).trim();
    if (value === 'left' || value === 'right') add(`${property}: ${value};`, `${property}: ${sides[value]};`, [[property, property]], [value]);
  }

  // The arrow of a select box, the glass in a search field. CSS has no logical value for it.
  const x = style.getPropertyValue('background-position-x').trim();
  if (/^(?:right|left [^0]|right .*|100%)/.test(x)) {
    const mirrored = x === '100%' ? 'left' : x.startsWith('right') ? x.replace('right', 'left') : x.replace('left', 'right');
    add(`background-position-x: ${x};`, `[dir='rtl'] & { background-position-x: ${mirrored}; }`, [['background-position-x', 'background-position-x']], [x]);
  }
  return found;
}

const TAILWIND: Record<string, string> = {
  ml: 'ms', mr: 'me', pl: 'ps', pr: 'pe', left: 'start', right: 'end',
  'scroll-ml': 'scroll-ms', 'scroll-mr': 'scroll-me', 'scroll-pl': 'scroll-ps', 'scroll-pr': 'scroll-pe',
  'border-l': 'border-s', 'border-r': 'border-e', 'rounded-l': 'rounded-s', 'rounded-r': 'rounded-e',
  'rounded-tl': 'rounded-ss', 'rounded-tr': 'rounded-se', 'rounded-bl': 'rounded-es', 'rounded-br': 'rounded-ee',
  'text-left': 'text-start', 'text-right': 'text-end', 'float-left': 'float-start', 'float-right': 'float-end',
  'clear-left': 'clear-start', 'clear-right': 'clear-end',
};

/** The Tailwind class that follows the direction, for a rule that is one Tailwind class: `.ml-2` gives `ms-2`. */
export function tailwindInstead(selector: string): string | null {
  const name = selector.replace(/\\/g, '').match(/^\.((?:[a-z0-9-]+:)*)(-?)([a-z-]+?)(-(?:\d[\d./]*|px|auto|full|\[.+\]|xs|sm|md|lg|\dxl|xl|none))?$/);
  if (!name) return null;
  const [, variants, minus, utility, value = ''] = name;
  const instead = TAILWIND[utility!];
  return instead ? `${variants}${minus}${instead}${value}` : null;
}
