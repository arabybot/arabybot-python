import { physicalDeclarations, tailwindInstead, type Physical } from './css.ts';
import { isSolidTriangle, namesDirection, outlineOf, pointsSideways } from './icons.ts';
import type { CssFinding, Direction, ElementFinding, Findings, Kind } from './types.ts';

const SKIP = 'script, style, link, template, noscript, option, .sb-wrapper, #storybook-docs, #storybook-highlights-root';
const LIMIT = 4000;
/** Two places count as the same when they are this close, because text is not always a whole number of pixels wide. */
const NEAR = 1.5;

const round = (n: number): string => `${Math.round(n)}px`;

const outside = (element: Element, root: Element): Element[] => {
  const list: Element[] = [];
  for (let e = root === element ? root.parentElement : element.parentElement; e; e = e.parentElement) list.push(e);
  return list;
};

export function selectorOf(element: Element): string {
  const steps: string[] = [];
  let e: Element | null = element;
  for (; e && e !== e.ownerDocument.body; e = e.parentElement) {
    if (e.id && e.ownerDocument.querySelectorAll(`#${CSS.escape(e.id)}`).length === 1) {
      steps.unshift(`#${CSS.escape(e.id)}`);
      return steps.join(' > ');
    }
    const name = e.localName;
    const twins = [...(e.parentElement?.children ?? [])].filter((c) => c.localName === name);
    steps.unshift(twins.length > 1 ? `${CSS.escape(name)}:nth-of-type(${twins.indexOf(e) + 1})` : CSS.escape(name));
  }
  return ['body', ...steps].join(' > ');
}

function nameOf(element: Element): string {
  const classes = [...element.classList].slice(0, 2).map((c) => `.${c}`);
  return element.localName + (element.id ? `#${element.id}` : classes.join(''));
}

/** A declaration, and the elements of the story that its rule is about. */
interface Declaration {
  where: string;
  source: string;
  physical: Physical;
  pseudo: string | null;
  /** True for `:hover` and the like: the browser gives no computed value for a state that is not on. */
  state: boolean;
  elements: Element[];
}

const DIRECTION_RULE = /\[dir\b|:dir\(|(?:^|[\s.,>+~(])(?:rtl|ltr)(?![\w-])|\.rtl\\?:|\.ltr\\?:/;
const STATE = /:(?:hover|focus|focus-visible|focus-within|active|visited|target|checked|disabled|invalid|open|popover-open)(?![\w-])/g;
const PSEUDO = /::?(before|after|placeholder|marker|first-letter|first-line|selection|backdrop)(?![\w-])/;

function sourceOf(sheet: CSSStyleSheet | null): string {
  const owner = sheet?.ownerNode as HTMLElement | null | undefined;
  const path = (sheet?.href ?? owner?.getAttribute?.('data-vite-dev-id') ?? '').split('?')[0]!;
  const file = path.split('/').pop()!;
  // A built Storybook writes Card-DyQKNHJk.css for Card.css.
  return path.includes('/assets/') ? file.replace(/-(?=[\w-]*[A-Z\d])[\w-]{8}(?=\.css$)/, '') : file;
}

/** Reads the rules that hold for the story now: media queries that do not match and unsupported blocks are left out. */
function collectDeclarations(document: Document, elements: Element[]): { declarations: Declaration[]; unreadable: string[] } {
  const view = document.defaultView!;
  const declarations: Declaration[] = [];
  const unreadable: string[] = [];

  const read = (selector: string, style: CSSStyleDeclaration, sheet: CSSStyleSheet | null): void => {
    if (DIRECTION_RULE.test(selector)) return;
    const physical = physicalDeclarations(style);
    if (!physical.length) return;
    const pseudo = selector.match(PSEUDO)?.[1] ?? null;
    const state = STATE.test(selector);
    STATE.lastIndex = 0;
    const plain = selector.replace(new RegExp(PSEUDO, 'g'), '').replace(STATE, '');
    let matching: Element[] = [];
    try {
      matching = elements.filter((e) => e.matches(plain.replace(/(^|[\s>+~,(])(?=$|[\s>+~,)])/g, '$1*')));
    } catch {
      return;
    }
    if (!matching.length) return;
    for (const p of physical) {
      declarations.push({ where: selector, source: sourceOf(sheet), physical: p, pseudo: pseudo && `::${pseudo}`, state, elements: matching });
    }
  };

  const walk = (rules: CSSRuleList, sheet: CSSStyleSheet | null, parent: string): void => {
    for (const rule of rules) {
      if (rule instanceof view.CSSStyleRule) {
        const own = rule.selectorText;
        const selector = !parent ? own : own.includes('&') ? own.replaceAll('&', `:is(${parent})`) : `:is(${parent}) ${own}`;
        read(selector, rule.style, sheet);
        if (rule.cssRules?.length) walk(rule.cssRules, sheet, selector);
      } else if (rule instanceof view.CSSMediaRule) {
        if (view.matchMedia(rule.media.mediaText).matches) walk(rule.cssRules, sheet, parent);
      } else if (rule instanceof view.CSSSupportsRule) {
        if (view.CSS.supports(rule.conditionText)) walk(rule.cssRules, sheet, parent);
      } else if (rule instanceof view.CSSImportRule) {
        if (rule.styleSheet) readSheet(rule.styleSheet);
      } else if ('style' in rule && parent && !('cssRules' in rule)) {
        read(parent, (rule as CSSStyleRule).style, sheet);
      } else if ('cssRules' in rule && !(rule instanceof view.CSSKeyframesRule)) {
        walk((rule as CSSGroupingRule).cssRules, sheet, parent);
      }
    }
  };

  const readSheet = (sheet: CSSStyleSheet): void => {
    if (sheet.disabled) return;
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      unreadable.push(sheet.href ?? 'a stylesheet');
      return;
    }
    walk(rules, sheet, '');
  };

  for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) readSheet(sheet);
  for (const element of elements) {
    const { style } = element as HTMLElement;
    if (!style?.length) continue;
    for (const physical of physicalDeclarations(style)) {
      declarations.push({ where: `style of ${nameOf(element)}`, source: '', physical, pseudo: null, state: false, elements: [element] });
    }
  }
  return { declarations, unreadable };
}

interface Icon {
  element: Element;
  name: string;
  why: string;
}

function collectIcons(elements: Element[]): Icon[] {
  const icons: Icon[] = [];
  for (const element of elements) {
    const isSvg = element.localName === 'svg';
    if (!isSvg && element.localName !== 'img' && !(element.localName === 'i' || /(?:^|[-_ ])icons?(?:$|[-_ ])/.test(element.getAttribute('class') ?? ''))) continue;
    if (!isSvg && element.querySelector('svg, img')) continue;
    const own = [
      element.id,
      ...['data-icon', 'data-testid', 'data-lucide', 'aria-label', 'title', 'alt'].map((a) => element.getAttribute(a)),
      element.getAttribute('src')?.startsWith('data:') ? '' : element.getAttribute('src')?.split(/[?#]/)[0]!.split('/').pop(),
      ...[...element.querySelectorAll('title, use')].map((e) => e.textContent || e.getAttribute('href')?.split('#').pop() || ''),
    ].filter((label): label is string => !!label);
    const classes = [...element.classList];
    const named = classes.find((name) => namesDirection(name, true)) ?? own.find((label) => namesDirection(label));
    if (named) {
      icons.push({ element, name: nameOf(element), why: `named “${named.slice(0, 40)}”` });
      continue;
    }
    const control = element.closest('button, a, [role=button]');
    const label = control?.getAttribute('aria-label') ?? control?.getAttribute('title') ?? '';
    if (control && !control.textContent?.trim() && /\b(?:back|next|previous|prev)\b/i.test(label)) {
      icons.push({ element, name: nameOf(element), why: `in a button named “${label.slice(0, 40)}”` });
      continue;
    }
    if (isSvg && ![...own, ...classes].some((l) => /play|volume|speaker/i.test(l))) {
      const points = outlineOf(element as SVGSVGElement);
      if (pointsSideways(points) && !isSolidTriangle(element as SVGSVGElement, points)) {
        icons.push({ element, name: nameOf(element), why: 'drawn as an arrow' });
      }
    }
  }
  return icons;
}

/** Arrow characters. Browsers turn ‹ › « » around in right-to-left text, and leave these as they are. */
const ARROWS = /[←→⟵⟶⇐⇒➔➜➝➞➡⬅⭠⭢]/u;

/** What is measured in each direction. */
interface Measure {
  boxes: Map<Element, DOMRect>;
  directions: Map<Element, string>;
  values: string[][];
  transforms: string[];
  width: number;
  spill: Map<Element, number>;
}

function measure(document: Document, elements: Element[], declarations: Declaration[], icons: Icon[], root: Element): Measure {
  const view = document.defaultView!;
  const boxes = new Map(elements.map((e) => [e, e.getBoundingClientRect()]));
  const directions = new Map(elements.map((e) => [e, view.getComputedStyle(e).direction]));
  const values = declarations.flatMap(({ elements: list, physical, pseudo }) =>
    list.map((e) => {
      const style = view.getComputedStyle(e, pseudo);
      return [style.position, style.content, ...physical.compare.flat().map((property) => style.getPropertyValue(property))];
    }),
  );
  const transforms = icons.map(({ element }) => {
    const chain = [element, ...outside(element, element).slice(0, 3)].filter((e) => root.contains(e));
    return chain.map((e) => ((s) => `${s.transform}|${s.scale}|${s.rotate}`)(view.getComputedStyle(e))).join('/') + (element.outerHTML.length < 5000 ? element.outerHTML : '');
  });
  const spill = new Map<Element, number>();
  for (const e of elements) {
    if (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1) spill.set(e, textBeyond(e, boxes.get(e)!));
  }
  return { boxes, directions, values, transforms, width: document.documentElement.clientWidth, spill };
}

/** How far the element's own words reach out of its box. Words in a block inside it are the business of that block. */
function textBeyond(element: Element, box: DOMRect): number {
  const document = element.ownerDocument;
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, (node) =>
    node.nodeType === Node.TEXT_NODE || /^(?:inline|contents)$/.test(document.defaultView!.getComputedStyle(node as Element).display)
      ? NodeFilter.FILTER_ACCEPT
      : NodeFilter.FILTER_REJECT,
  );
  const range = document.createRange();
  let beyond = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType !== Node.TEXT_NODE || !node.nodeValue?.trim()) continue;
    range.selectNodeContents(node);
    const { left, right, width } = range.getBoundingClientRect();
    if (width) beyond = Math.max(beyond, right - box.right, box.left - left);
  }
  return beyond;
}

/**
 * Lays the story out in both directions, one after the other and before the browser paints, and puts everything back.
 * Transitions are held during that time, or the second layout would start from the first.
 */
function inBothDirections<T>(document: Document, root: Element, look: (direction: Direction) => T): Record<Direction, T> {
  const holders: Element[] = [document.documentElement, ...outside(root, root).filter((e) => e.hasAttribute('dir'))];
  for (let e: Element | null = root; e; e = e.childElementCount === 1 ? e.firstElementChild : null) if (e.hasAttribute('dir')) holders.push(e);
  const before = holders.map((e) => e.getAttribute('dir'));
  const scrolled = [...document.querySelectorAll('*')].filter((e) => e.scrollLeft !== 0).map((e) => [e, e.scrollLeft] as const);
  const still = document.createElement('style');
  still.textContent = '*, *::before, *::after { transition: none !important; }';
  document.head.append(still);
  const layOut = (direction: Direction): T => {
    for (const e of new Set(holders)) e.setAttribute('dir', direction);
    return look(direction);
  };
  try {
    return { ltr: layOut('ltr'), rtl: layOut('rtl') };
  } finally {
    holders.forEach((e, i) => (before[i] === null ? e.removeAttribute('dir') : e.setAttribute('dir', before[i]!)));
    for (const [e, x] of scrolled) e.scrollLeft = x;
    document.documentElement.getBoundingClientRect();
    still.remove();
  }
}

const isNear = (a: string, b: string): boolean => {
  if (a === b) return true;
  const [x, y] = [Number.parseFloat(a), Number.parseFloat(b)];
  return Math.abs(x - y) <= NEAR && a.replace(/^-?[\d.]+/, '') === b.replace(/^-?[\d.]+/, '');
};

/** True when a value moved to the other side, or was the same on both sides all along. */
function mirrored({ physical }: Declaration, ltr: string[], rtl: string[]): boolean {
  return physical.compare.every(([left, right], i) => {
    const [l1, r1, l2, r2] = [ltr[2 + 2 * i]!, ltr[3 + 2 * i]!, rtl[2 + 2 * i]!, rtl[3 + 2 * i]!];
    return left === right ? l1 !== l2 : isNear(l1, r2) && isNear(r1, l2);
  });
}

function unique(findings: ElementFinding[]): ElementFinding[] {
  const byText = new Map<string, ElementFinding>();
  for (const f of findings) {
    const same = byText.get(`${f.name}|${f.detail}`);
    if (same) same.elements.push(...f.elements);
    else byText.set(`${f.name}|${f.detail}`, f);
  }
  return [...byText.values()];
}

/** Compares the two directions of everything inside `root`. */
export function compareDirections(root: Element, rules: Partial<Record<Kind, boolean>> = {}): Findings {
  const document = root.ownerDocument;
  const skipped = (e: Element): boolean => e.closest(SKIP) !== null || e.parentElement?.closest('svg') != null;
  const elements = [...root.querySelectorAll('*')].filter((e) => !skipped(e) && e.checkVisibility()).slice(0, LIMIT);

  const { declarations, unreadable } = rules.css === false ? { declarations: [], unreadable: [] } : collectDeclarations(document, elements);
  const icons = rules.icon === false ? [] : collectIcons(elements);
  const { ltr, rtl } = inBothDirections(document, root, () => measure(document, elements, declarations, icons, root));
  /** Left alone: an element inside a dir of its own, such as a phone number or a piece of code. */
  const turns = (e: Element): boolean => ltr.directions.get(e) !== rtl.directions.get(e);

  // Declarations that kept an element on its side.
  const css = new Map<string, CssFinding>();
  /** `left: 50%` with a transform, for one, puts a box in the middle in both directions. */
  const standsMirrored = (e: Element): boolean => {
    const parent = e.parentElement!;
    const [p1, p2, b1, b2] = [ltr.boxes.get(parent), rtl.boxes.get(parent), ltr.boxes.get(e)!, rtl.boxes.get(e)!];
    return !!p1 && !!p2 && Math.abs(b1.left - p1.left - (p2.right - b2.right)) <= NEAR && Math.abs(b1.width - b2.width) <= NEAR;
  };
  const held = new Set<Element>();
  let at = 0;
  for (const declaration of declarations) {
    const { where, source, physical, state, pseudo } = declaration;
    const kept = declaration.elements.filter((e) => {
      const [a, b] = [ltr.values[at]!, rtl.values[at]!];
      at += 1;
      if (!turns(e)) return false;
      if (state) return physical.moves;
      const placed = /^(?:left|right|inset)/.test(physical.compare[0]![0]);
      if (placed && (a[0] === 'static' || (!pseudo && standsMirrored(e)))) return false;
      if (pseudo && /before|after/.test(pseudo) && a[1] === 'none') return false;
      return !mirrored(declaration, a, b);
    });
    if (!kept.length) continue;
    for (const e of kept) held.add(e);
    const tailwind = tailwindInstead(where);
    const key = `${where}|${physical.declared}|${source}`;
    const known = css.get(key);
    if (known) known.elements.push(...kept.map(selectorOf));
    else css.set(key, { where, source, declared: physical.declared, instead: tailwind ? `class ${tailwind}` : physical.instead, elements: kept.map(selectorOf) });
  }

  // Icons that point the same way in both directions.
  const icon: ElementFinding[] = icons
    .filter(({ element }, i) => turns(element) && ltr.transforms[i] === rtl.transforms[i])
    .map(({ element, name, why }) => ({ name, detail: why, elements: [selectorOf(element)] }));
  if (rules.icon !== false) {
    for (const e of elements) {
      const text = [...e.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.nodeValue).join('');
      const arrow = text.match(ARROWS)?.[0];
      if (arrow && turns(e)) icon.push({ name: nameOf(e), detail: `the character ${arrow} in its text`, elements: [selectorOf(e)] });
    }
  }

  return {
    css: [...css.values()].map((f) => ({ ...f, elements: [...new Set(f.elements)] })),
    icon: unique(icon),
    overflow: rules.overflow === false ? [] : unique(findOverflow(document, elements, ltr, rtl)),
    position: rules.position === false ? [] : unique(findUnmoved(document, elements, ltr, rtl, turns, held)),
    unreadable,
  };
}

/** Content that is wider than the page or than its own box. */
function findOverflow(document: Document, elements: Element[], ltr: Measure, rtl: Measure): ElementFinding[] {
  const view = document.defaultView!;
  const contained = (e: Element): boolean => {
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (view.getComputedStyle(p).overflowX !== 'visible') return true;
    return false;
  };
  const beyond = (e: Element, m: Measure, direction: Direction): { scroll: number; cut: number } => {
    const box = m.boxes.get(e);
    if (!box?.width) return { scroll: 0, cut: 0 };
    const [left, right] = [-box.left, box.right - m.width];
    const [scroll, cut] = direction === 'ltr' ? [right, left] : [left, right];
    // Something wholly outside on the side that cannot be scrolled to was put there to be hidden.
    return { scroll: Math.max(0, scroll), cut: cut < box.width ? Math.max(0, cut) : 0 };
  };
  const findings: ElementFinding[] = [];
  for (const e of elements) {
    const parts: string[] = [];
    const parent = e.parentElement!;
    const sides = [beyond(e, ltr, 'ltr'), beyond(e, rtl, 'rtl')] as const;
    const parents = [beyond(parent, ltr, 'ltr'), beyond(parent, rtl, 'rtl')] as const;
    if (sides.some((s) => s.scroll > NEAR || s.cut > NEAR) && !contained(e)) {
      const [l, r] = sides.map((s, i) => ({
        scroll: s.scroll > NEAR && s.scroll > parents[i]!.scroll + NEAR ? s.scroll : 0,
        cut: s.cut > NEAR && s.cut > parents[i]!.cut + NEAR ? s.cut : 0,
      }));
      if (l!.scroll && r!.scroll) parts.push(`the page scrolls sideways in both directions, by ${round(Math.max(l!.scroll, r!.scroll))}`);
      else if (l!.scroll) parts.push(`the page scrolls sideways left to right, by ${round(l!.scroll)}`);
      else if (r!.scroll) parts.push(`the page scrolls sideways right to left, by ${round(r!.scroll)}`);
      if (l!.cut) parts.push(`${round(l!.cut)} are lost past the left edge, left to right`);
      if (r!.cut) parts.push(`${round(r!.cut)} are lost past the right edge, right to left`);
    }
    const [a, b] = [ltr.spill.get(e) ?? 0, rtl.spill.get(e) ?? 0];
    if (!parts.length && Math.max(a, b) > NEAR && view.getComputedStyle(e).overflowX === 'visible' && !view.getComputedStyle(e).display.startsWith('inline')) {
      parts.push(`its text is ${round(Math.max(a, b))} wider than its box${a > NEAR && b > NEAR ? '' : a > NEAR ? ', left to right' : ', right to left'}`);
    }
    if (parts.length) findings.push({ name: nameOf(e), detail: parts.join('; '), elements: [selectorOf(e)] });
  }
  return findings;
}

/** Boxes that are as far from the left of their parent as before, although no declaration above explains it. */
function findUnmoved(document: Document, elements: Element[], ltr: Measure, rtl: Measure, turns: (e: Element) => boolean, held: Set<Element>): ElementFinding[] {
  const view = document.defaultView!;
  const findings: ElementFinding[] = [];
  for (const e of elements) {
    const parent = e.parentElement!;
    const [p1, p2, b1, b2] = [ltr.boxes.get(parent), rtl.boxes.get(parent), ltr.boxes.get(e)!, rtl.boxes.get(e)!];
    if (!p1 || !p2 || !turns(e) || !turns(parent) || !b1.width || Math.abs(b1.width - b2.width) > 2 || Math.abs(p1.width - p2.width) > 2) continue;
    const style = view.getComputedStyle(e);
    // Words and what stands between them are ordered by the text, not mirrored.
    if (/^(?:inline|contents|ruby)/.test(style.display) && [...parent.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.nodeValue?.trim())) continue;
    if (/^(?:inline|contents)$/.test(style.display) && !/^(?:img|svg|video|canvas)$/.test(e.localName)) continue;
    if (parent.scrollWidth > parent.clientWidth + 1 || held.has(e) || held.has(parent) || [...parent.children].some((c) => held.has(c))) continue;
    const [before, after] = [b1.left - p1.left, p2.right - b2.right];
    if (Math.abs(before - after) <= 2) continue;
    const stayed = Math.abs(b1.left - p1.left - (b2.left - p2.left)) <= 2;
    const moved = /matrix/.test(style.transform) || (style.translate && style.translate !== 'none');
    findings.push({
      name: nameOf(e),
      detail: stayed
        ? `${round(before)} from the left of its parent in both directions${moved ? ', moved there by a transform' : ''}`
        : `${round(before)} from the start left to right, ${round(after)} right to left${moved ? ', moved by a transform' : ''}`,
      elements: [selectorOf(e)],
    });
  }
  return findings;
}
