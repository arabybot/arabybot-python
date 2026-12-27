import { type Options } from '../types';
import { type words, type Writer, type Language } from '../words';

/** Everything a view needs to draw itself */
export interface Scene {
  options: Options;
  words: (typeof words)[Language];
  write: Writer;
  now: Date;
  zone: string | undefined;
  /** The day it is, counted since 1970 */
  today: number;
  width: number;
  height: number;
  colors: Record<'text' | 'soft' | 'line' | 'accent' | 'onAccent' | 'moon' | 'night', string>;
}

/** The font size at which a text stays within a width. Letters are about 0.56 of their size wide. */
export const fit = (text: string, size: number, width: number) =>
  Math.min(size, width / (Math.max([...text].length, 1) * 0.56));
