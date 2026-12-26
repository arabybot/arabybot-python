import { checkFont, forgetFonts } from './fonts.ts';
import { RULES } from './rules.ts';
import { excerpt, fixPunctuation, hasArabic, hasJoinedLetters, isMainlyArabic, mixedDigits } from './text.ts';
import type { ArabicTextParameters, Finding, FoundElement, RuleId } from './types.ts';

/** Elements whose text is not read as text, and the parts that Storybook adds to the page itself. */
const SKIP =
  'script, style, noscript, template, svg, canvas, iframe, option, .sb-wrapper, #storybook-docs, #storybook-highlights-root, .sb-story';
const CODE = 'code, pre, kbd, samp';
const TYPED = 'textarea, input:not([type=hidden], [type=password], [type=checkbox], [type=radio], [type=file], [type=range], [type=color])';

/** Languages written in Arabic letters. */
const ARABIC_SCRIPT_LANGUAGES =
  /^(?:ar|arz|ary|arq|apc|apd|afb|acm|ajp|ars|aeb|ayl|fa|prs|ur|ps|ckb|sd|ug|pnb|skr|bal|ks|azb|glk|mzn|lrc|bqi|ota|az-arab|ku-arab|ku|ms-arab|pa-arab|uz-arab|kk-arab|ky-arab|tg-arab|ha-arab|[a-z]{2,3}-arab)(?:-|$)/i;

/** A run of text that is laid out together: a paragraph with the links and bold words inside it, or a field of a form. */
interface Block {
  element: HTMLElement;
  text: string;
  /** The pieces of Arabic text, code included, with the element whose style each of them has. */
  parts: { element: HTMLElement; text: string; node: Text | null }[];
}

interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

const view = (element: Element): Window & typeof globalThis => element.ownerDocument.defaultView as Window & typeof globalThis;

const isInline = (style: CSSStyleDeclaration): boolean => /^(?:inline|contents|ruby.*)$/.test(style.display);

function isVisible(element: HTMLElement): boolean {
  return element.checkVisibility({ visibilityProperty: true }) && element.getClientRects().length > 0;
}

/** Text for screen readers only: a box of one pixel, or one that is clipped away. */
function isForScreenReaders(element: HTMLElement, root: Element): boolean {
  for (let e: HTMLElement | null = element; e && e !== root; e = e.parentElement) {
    const style = getComputedStyle(e);
    if (style.position === 'absolute' && ((e.offsetWidth <= 1 && e.offsetHeight <= 1) || /inset\(50%/.test(style.clipPath))) return true;
  }
  return false;
}

function collectBlocks(root: Element): Block[] {
  const blocks = new Map<HTMLElement, Block>();
  const blockOf = (element: HTMLElement): Block => {
    let holder = element;
    while (holder !== root && holder.parentElement && isInline(getComputedStyle(holder))) holder = holder.parentElement;
    let block = blocks.get(holder);
    if (!block) blocks.set(holder, (block = { element: holder, text: '', parts: [] }));
    return block;
  };

  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, (node) =>
    node instanceof view(root).Element && node !== root && node.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  );
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.nodeValue ?? '';
      const element = node.parentElement!;
      if (!text.trim() || element.matches(TYPED)) continue;
      const arabic = hasArabic(text);
      if (!isVisible(element)) continue;
      const block = blockOf(element);
      // Commas and digits in a command or a file name are part of it.
      block.text += element.closest(CODE) ? '…' : text;
      if (arabic) block.parts.push({ element, text, node: node as Text });
    } else if (node.nodeName === 'BR') {
      blockOf(node.parentElement!).text += '\n';
    } else if ((node as Element).matches(TYPED)) {
      const field = node as HTMLInputElement;
      const text = field.value || field.placeholder;
      if (hasArabic(text) && isVisible(field)) blocks.set(field, { element: field, text, parts: [{ element: field, text, node: null }] });
    }
  }
  return [...blocks.values()].filter((block) => block.parts.length);
}

/** The outermost element inside the story for which the test still holds: the one whose style or attribute to change. */
function outermost(element: HTMLElement, root: Element, holds: (e: HTMLElement) => boolean): HTMLElement {
  let owner = element;
  for (let e = element.parentElement; e && e !== root && root.contains(e) && holds(e); e = e.parentElement) owner = e;
  return owner;
}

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

/** Where the ink of each word is, which is not where its box is: tails and vowel marks reach out of the line. */
function wordsOf(part: Block['parts'][number], context: CanvasRenderingContext2D): (Box & { width: number })[] {
  const { element, node } = part;
  if (!node) return [];
  const style = getComputedStyle(element);
  context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  context.direction = style.direction as CanvasDirection;
  const range = node.ownerDocument.createRange();
  const words: (Box & { width: number })[] = [];
  for (const match of node.data.matchAll(/\S+/gu)) {
    if (words.length >= 200) break;
    if (!hasArabic(match[0])) continue;
    range.setStart(node, match.index);
    range.setEnd(node, match.index + match[0].length);
    const rects = range.getClientRects();
    if (rects.length !== 1) continue;
    const { top, left, right, width, height } = rects[0]!;
    const ink = context.measureText(match[0]);
    const above = ink.fontBoundingBoxAscent;
    // A scaled canvas (Storybook's zoom, a transform) scales the box and not the measured letters.
    const scale = height / (above + ink.fontBoundingBoxDescent) || 1;
    const baseline = top + above * scale;
    words.push({
      top: baseline - ink.actualBoundingBoxAscent * scale,
      bottom: baseline + ink.actualBoundingBoxDescent * scale,
      left,
      right,
      width,
    });
  }
  return words;
}

/** The nearest box around the text that hides what leaves it, per axis. A box that scrolls hides nothing. */
function clipOf(element: HTMLElement, axis: 'x' | 'y'): { element: HTMLElement; box: Box } | null {
  for (let e: HTMLElement | null = element; e && e !== e.ownerDocument.documentElement; e = e.parentElement) {
    const style = getComputedStyle(e);
    if (isInline(style)) continue;
    const overflow = axis === 'x' ? style.overflowX : style.overflowY;
    if (overflow === 'auto' || overflow === 'scroll') return null;
    if (overflow === 'hidden' || overflow === 'clip') {
      if (e === e.ownerDocument.body) return null;
      const rect = e.getBoundingClientRect();
      const top = rect.top + e.clientTop;
      const left = rect.left + e.clientLeft;
      return { element: e, box: { top, left, bottom: top + e.clientHeight, right: left + e.clientWidth } };
    }
  }
  return null;
}

const px = (value: number): string => `${Math.round(value * 10) / 10}px`;

/**
 * Looks at every Arabic text inside an element and returns what is wrong with it, one entry per rule.
 *
 * In a play function: `expect(await checkArabicText(canvasElement)).toEqual([])`.
 */
export async function checkArabicText(root: Element, { rules = {} }: ArabicTextParameters = {}): Promise<Finding[]> {
  return (await inspect([root], rules)).findings;
}

export async function inspect(
  roots: Element[],
  rules: NonNullable<ArabicTextParameters['rules']> = {},
): Promise<{ checked: number; findings: Finding[] }> {
  const document = roots[0]!.ownerDocument;
  await document.fonts.ready;
  forgetFonts();

  const found = new Map<RuleId, Map<Element, FoundElement>>();
  const report = (rule: RuleId, element: HTMLElement, text: string, detail: string, suggestion?: string): void => {
    if (rules[rule] === false) return;
    let elements = found.get(rule);
    if (!elements) found.set(rule, (elements = new Map()));
    if (elements.has(element)) return;
    elements.set(element, {
      selector: selectorOf(element),
      name: nameOf(element),
      text: excerpt(text),
      detail,
      ...(suggestion ? { suggestion: excerpt(suggestion) } : {}),
    });
  };

  let checked = 0;
  const context = document.createElement('canvas').getContext('2d');
  for (const root of roots) {
    const blocks = collectBlocks(root);
    checked += blocks.length;
    for (const block of blocks) {
      checkLanguage(block, root, report);
      checkWriting(block, report);
      checkStyle(block, root, report);
      if (context && !isForScreenReaders(block.element, root)) checkRoom(block, context, report);
      if (rules.font !== false) await checkFonts(block, root, report);
    }
  }

  const findings: Finding[] = [];
  for (const [rule, about] of Object.entries(RULES) as [RuleId, (typeof RULES)[RuleId]][]) {
    const elements = found.get(rule);
    if (elements) findings.push({ rule, ...about, elements: [...elements.values()] });
  }
  return { checked, findings };
}

type Report = (rule: RuleId, element: HTMLElement, text: string, detail: string, suggestion?: string) => void;

function checkLanguage(block: Block, root: Element, report: Report): void {
  for (const { element, text } of block.parts) {
    const holder = element.closest('[lang]');
    const lang = holder?.getAttribute('lang') ?? '';
    if (ARABIC_SCRIPT_LANGUAGES.test(lang)) continue;
    // An Arabic word in an English sentence is worth marking, a name in it is not: only whole texts count here.
    if (!isMainlyArabic(block.text)) continue;
    if (holder && root.contains(holder)) {
      report('language', holder as HTMLElement, text, lang ? `lang="${lang}"` : 'lang is empty');
    } else {
      const owner = outermost(element, root, (e) => !e.hasAttribute('lang') && isMainlyArabic(e.textContent ?? ''));
      report('language', owner, text, lang ? `no lang of its own, the page says lang="${lang}"` : 'no lang here or on the page');
    }
  }

  const { element, text } = block;
  const style = getComputedStyle(element);
  if (style.direction === 'ltr' && style.unicodeBidi !== 'plaintext' && isMainlyArabic(text)) {
    const isLtr = (e: HTMLElement): boolean => getComputedStyle(e).direction === 'ltr' && isMainlyArabic(e.textContent ?? '');
    const owner = outermost(element, root, isLtr);
    const set = owner.closest('[dir]');
    report('direction', owner, text, set && root.contains(set) ? `dir="${set.getAttribute('dir')}"` : 'direction: ltr, because no dir is set');
  }
}

const MARK_NAMES: Record<string, string> = { ',': 'comma', ';': 'semicolon', '?': 'question mark' };

function checkWriting({ element, text }: Block, report: Report): void {
  if (!isMainlyArabic(text)) return;
  const fixed = fixPunctuation(text);
  if (fixed) {
    const right = [...fixed];
    const wrong = new Set([...text].filter((c, i) => c !== right[i]).map((c) => MARK_NAMES[c]));
    report('punctuation', element, text, `Latin ${[...wrong].join(' and ')}`, fixed);
  }
  const digits = mixedDigits(text);
  if (digits) report('digits', element, text, `${digits[0]} and ${digits[1]}`);
}

function checkStyle(block: Block, root: Element, report: Report): void {
  for (const { element, text } of block.parts) {
    const style = getComputedStyle(element);
    const same = (property: 'letterSpacing' | 'fontStyle' | 'textTransform' | 'fontVariantCaps') =>
      outermost(element, root, (e) => getComputedStyle(e)[property] === style[property]);

    const spacing = Number.parseFloat(style.letterSpacing);
    if (spacing && hasJoinedLetters(text)) report('letter-spacing', same('letterSpacing'), text, `letter-spacing: ${px(spacing)}`);
    if (/^(?:italic|oblique)/.test(style.fontStyle)) report('italic', same('fontStyle'), text, `font-style: ${style.fontStyle}`);
    if (/uppercase|capitalize/.test(style.textTransform)) report('case', same('textTransform'), text, `text-transform: ${style.textTransform}`);
    else if (/caps/.test(style.fontVariantCaps)) report('case', same('fontVariantCaps'), text, `font-variant: ${style.fontVariantCaps}`);
  }
  if (getComputedStyle(block.element).textAlign === 'justify' && isMainlyArabic(block.text)) {
    const owner = outermost(block.element, root, (e) => getComputedStyle(e).textAlign === 'justify');
    report('justify', owner, block.text, 'text-align: justify');
  }
}

function checkRoom(block: Block, context: CanvasRenderingContext2D, report: Report): void {
  const { element, text } = block;
  const words = block.parts.flatMap((part) => wordsOf(part, context));
  if (!words.length) return;
  const style = getComputedStyle(element);
  const fontSize = Number.parseFloat(style.fontSize);

  const rows = clipOf(element, 'y');
  if (rows && rows.box.bottom - rows.box.top > 1) {
    const { box } = rows;
    const shown = words.filter((w) => w.bottom > box.top && w.top < box.bottom);
    const above = Math.max(0, ...shown.map((w) => box.top - w.top));
    const below = Math.max(0, ...shown.map((w) => w.bottom - box.bottom));
    const hidden = words.length - shown.length;
    const clamped = getComputedStyle(rows.element).webkitLineClamp;
    if (shown.length && (above > 1 || below > 1)) {
      const sides = [above > 1 && `${px(above)} at the top`, below > 1 && `${px(below)} at the bottom`].filter(Boolean).join(' and ');
      report('cut-text', element, text, `${sides} hidden by ${nameOf(rows.element)} (line-height: ${style.lineHeight})`);
    } else if (shown.length && hidden && (!clamped || clamped === 'none')) {
      report('cut-text', element, text, `${hidden} of ${words.length} words hidden by ${nameOf(rows.element)}, which is ${px(box.bottom - box.top)} high`);
    }
  }

  const columns = clipOf(element, 'x');
  if (columns && element.scrollWidth > element.clientWidth + 1 && style.textOverflow !== 'ellipsis') {
    const { box } = columns;
    const cut = Math.max(...words.map((w) => Math.max(box.left - w.left, w.right - box.right)));
    const visible = words.some((w) => w.right > box.left && w.left < box.right);
    if (visible && cut > 1) report('cut-text', element, text, `${px(cut)} of the line hidden by ${nameOf(columns.element)}, which is ${px(box.right - box.left)} wide`);
  }

  // Words of neighbouring lines whose ink overlaps by more than an eighth of the letter size.
  let deepest = 0;
  for (const [i, upper] of words.entries()) {
    for (const lower of words.slice(i + 1)) {
      const nextLine = lower.top - upper.top > fontSize * 0.5 && lower.bottom - upper.bottom > fontSize * 0.5;
      if (nextLine && upper.left < lower.right && lower.left < upper.right) deepest = Math.max(deepest, upper.bottom - lower.top);
    }
  }
  if (deepest > fontSize / 8) report('tight-lines', element, text, `line-height: ${style.lineHeight} for letters of ${style.fontSize}, lines overlap by ${px(deepest)}`);
}

async function checkFonts(block: Block, root: Element, report: Report): Promise<void> {
  for (const { element, text } of block.parts) {
    const style = getComputedStyle(element);
    const result = await checkFont(element.ownerDocument, style, text);
    if (!result) continue;
    const owner = outermost(element, root, (e) => getComputedStyle(e).fontFamily === style.fontFamily);
    const names = result.fonts.map((f) => (f.installed ? f.name : `${f.name} (not on this computer)`)).join(', ');
    report('font', owner, text, result.none ? names : `${names}: no ${result.missing.slice(0, 8).join(' ')}`);
  }
}
