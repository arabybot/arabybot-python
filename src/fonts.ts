import { PROBE_FONT, PROBE_WIDTH } from './probe-font.ts';
import { arabicLetters } from './text.ts';

const PROBE = 'arabic-text-probe';
const SIZE = 100;

const GENERIC =
  /^(?:serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-[a-z-]+|math|emoji|fangsong|-apple-system|blinkmacsystemfont|-webkit-body)$/i;

/**
 * Fonts that come with Windows or macOS and have Arabic letters there. This machine may lack them, or put a font
 * without Arabic in their place (Linux does so for Arial), and neither says anything about the reader's device.
 */
const SYSTEM_FONTS_WITH_ARABIC =
  /^(?:arial|arial unicode ms|tahoma|segoe ui|times new roman|courier new|microsoft sans serif|calibri|dubai|sakkal majalla|traditional arabic|simplified arabic|arabic typesetting|aldhabi|andalus|urdu typesetting|geeza pro|al nile|al bayan|baghdad|damascus|farah|sf arabic|sf pro|noto (?:sans|naskh|kufi|nastaliq).*(?:arabic|urdu))$/i;

export interface FontReport {
  /** The named fonts of the list. `false` means that the font is not on this machine. */
  fonts: { name: string; installed: boolean }[];
  /** Letters that none of them has. */
  missing: string[];
  /** True when they have no Arabic at all. */
  none: boolean;
}

/** The names of a computed `font-family`, without quotes. */
export function parseFamilies(list: string): string[] {
  return (list.match(/(?:"[^"]*"|'[^']*'|[^,])+/g) ?? []).map((name) => name.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
}

let probe: Promise<CanvasRenderingContext2D | null> | undefined;

function loadProbe(document: Document): Promise<CanvasRenderingContext2D | null> {
  probe ??= (async () => {
    const face = new FontFace(PROBE, `url(data:font/ttf;base64,${PROBE_FONT})`);
    await face.load();
    document.fonts.add(face);
    return document.createElement('canvas').getContext('2d');
    // A Storybook whose security policy allows no fonts in data: addresses does without this rule.
  })().catch(() => null);
  return probe;
}

const known = new Map<string, boolean>();

/** Fonts may have arrived since the last check. */
export const forgetFonts = (): void => known.clear();

function hasCharacter(context: CanvasRenderingContext2D, font: string, family: string, character: string): boolean {
  const key = `${font}|${family}|${character}`;
  let answer = known.get(key);
  if (answer === undefined) {
    context.font = `${font} ${SIZE}px "${family}", "${PROBE}"`;
    // Some systems round the width of a letter to whole pixels.
    answer = Math.abs(context.measureText(character).width - PROBE_WIDTH * SIZE) > 1;
    known.set(key, answer);
  }
  return answer;
}

/** Looks for the letters of an Arabic text in the fonts that its style names. Returns null when there is nothing to report. */
export async function checkFont(document: Document, style: CSSStyleDeclaration, text: string): Promise<FontReport | null> {
  const families = parseFamilies(style.fontFamily);
  const named = families.filter((name) => !GENERIC.test(name));
  // A list that starts with the system's own font leaves the choice to the device on purpose.
  if (!named.length || GENERIC.test(families[0]!)) return null;
  if (named.some((name) => SYSTEM_FONTS_WITH_ARABIC.test(name))) return null;

  const context = await loadProbe(document);
  if (!context) return null;
  const font = `${style.fontStyle.startsWith('italic') ? 'italic' : 'normal'} ${style.fontWeight}`;
  const letters = arabicLetters(text);
  await Promise.all(
    // A web font may be cut into parts by script; this brings the part with the letters asked for.
    named.map((name) => document.fonts.load(`${font} 16px "${name}"`, `A${letters.join('')}`).catch(() => [])),
  );
  const missing = letters.filter((letter) => !named.some((name) => hasCharacter(context, font, name, letter)));
  if (!missing.length) return null;
  return {
    fonts: named.map((name) => ({ name, installed: hasCharacter(context, font, name, 'A') || hasCharacter(context, font, name, 'ا') })),
    missing,
    none: missing.length === letters.length,
  };
}
