export interface Word {
  text: string;
  /** 0 to 100. Below about 80 it is worth a look. */
  sure: number;
  /** x, y, width and height in the prepared picture; see `prepared` */
  box: [number, number, number, number];
}
export interface Line {
  words: Word[];
  /** a paragraph starts here */
  gap: boolean;
  base?: { x0: number; y0: number; x1: number; y1: number };
}
export interface Prepared {
  canvas: HTMLCanvasElement;
  /** prepared pixel = original pixel * scale + margin */
  scale: number;
  margin: number;
  /** light text on a dark background, turned over */
  dark: boolean;
}
export interface Options {
  /** the folder that holds the files `npx arabic-ocr-files <folder>` wrote; ends with a slash */
  base: string;
  /** Tesseract's page segmentation mode; 3 (the default) finds the layout, 6 is one block, 7 one line */
  layout?: number;
  /** pictures read at the same time each need a lane of their own: 0, 1, 2 ... */
  lane?: number;
  /** models of the first reading; default 'ara+Arabic' */
  langs?: string;
  /** false leaves out the second reading of Latin digits and words */
  latin?: boolean;
  /** false leaves out the second look at ink that no word covers */
  again?: boolean;
  /** a core file in `base`; without it tesseract.js picks one */
  core?: string;
  progress?: (part: number, stage: string) => void;
}
export interface Result {
  text: string;
  lines: Line[];
  /** the average of the words */
  sure: number;
  prepared: Prepared;
}
export function read(source: CanvasImageSource, width: number, height: number, options: Options): Promise<Result>;
export function prepare(source: CanvasImageSource, width: number, height: number, options?: { scale?: number; white?: number }): Prepared;
/** Puts right what the Arabic models get wrong the same way every time. */
export function repair(text: string): string;
export function isNumber(text: string): boolean;
/** Ends the readers and frees their memory. */
export function close(): Promise<void>;
declare const ArabicOcr: { read: typeof read; prepare: typeof prepare; repair: typeof repair; isNumber: typeof isNumber; close: typeof close };
export default ArabicOcr;
