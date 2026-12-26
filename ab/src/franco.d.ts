/** One piece of a text: a word with its possible spellings, best first, or something that is not a word (options is null). */
export interface Piece {
  text: string;
  source?: string;
  known?: boolean;
  options: { text: string; score?: number; known?: boolean }[] | null;
}
export declare const franco: {
  /** Takes the word list: one word per line, the last letter is its weight. */
  load(words: string): void;
  parse(text: string): Piece[];
  convert(text: string): string;
  ready(): boolean;
};
