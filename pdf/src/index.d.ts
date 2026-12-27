export interface Word {
  text: string;
  /** 0 to 100 */
  sure: number;
  /** x, y, width and height as parts of the page: 0 to 1, from the top left */
  box: [number, number, number, number];
}
export interface PageResult {
  /** 1 is the first page */
  page: number;
  /** the page had text of its own and was left as it is */
  own: boolean;
  text: string;
  lines: { words: Word[]; gap: boolean; base?: [number, number, number, number] }[];
  /** how many words */
  words: number;
  /** the average of the words, 0 to 100; not there when the page had text of its own */
  sure?: number;
}
export interface Document {
  /** the file as it was opened; photos are already pages of a PDF here */
  bytes: Uint8Array;
  /** the document of pdf.js, for a preview of your own */
  view: any;
  pages: number;
  name: string;
  read: PageResult[];
}
export interface Options {
  /** the folder that `npx searchable-arabic-pdf-files <folder>` filled; ends with a slash */
  base: string;
}
export interface MakeOptions extends Options {
  /** pages read at the same time; by default 1 to 3, by the processor and memory of the device */
  lanes?: number;
  /** called while a page is read, `part` from 0 to 1 */
  page?: (page: number, part: number) => void;
  /** called when a page is finished */
  done?: (result: PageResult, finished: number, all: number) => void;
  /** return true to stop; the pages that are finished are written */
  stop?: () => boolean;
}
/** `code` of the errors that `open` and `make` give. */
export type Problem = 'one' | 'password' | 'broken';
/** One PDF, or photos of pages (JPG, PNG, WebP) as one document. */
export function open(files: Iterable<File> | ArrayLike<File>, options: Options): Promise<Document>;
/** Reads every page without text and gives the finished PDF. */
export function make(document: Document, options: MakeOptions): Promise<Blob>;
/** The text of all pages read so far. */
export function text(document: Document): string;
/** Draws a page of pdf.js, `longest` pixels on its longer side. */
export function draw(page: any, longest?: number): Promise<{ canvas: HTMLCanvasElement; viewport: any }>;
export function lanes(): number;
declare const SearchablePdf: { open: typeof open; make: typeof make; text: typeof text; draw: typeof draw; lanes: typeof lanes };
export default SearchablePdf;
