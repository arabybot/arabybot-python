import {
  App,
  Editor,
  EditorPosition,
  EditorSuggest,
  EditorSuggestContext,
  EditorSuggestTriggerInfo,
} from "obsidian";
import type FrancoPlugin from "./main";
import { insideBlock, spellings, wordBefore } from "./text.ts";
import type { Spelling } from "./text.ts";

/** Keys that end a word. Each one takes the marked spelling and is then written itself. */
const ENDS: Record<string, string> = {
  " ": " ",
  ".": ".",
  ":": ":",
  "!": "!",
  ",": "،",
  "?": "؟",
  ";": "؛",
};

export class FrancoSuggest extends EditorSuggest<Spelling> {
  private shown: { spelling: Spelling; el: HTMLElement }[] = [];

  constructor(app: App, private readonly plugin: FrancoPlugin) {
    super(app);
    for (const [key, mark] of Object.entries(ENDS)) {
      this.scope.register(null, key, (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
        const marked = this.shown.find(({ el }) => el.hasClass("is-selected")) ?? this.shown[0];
        if (!marked) return;
        this.write(marked.spelling, marked.spelling.latin ? key : mark);
        return false;
      });
    }
  }

  override onTrigger(cursor: EditorPosition, editor: Editor): EditorSuggestTriggerInfo | null {
    if (!this.plugin.settings.typing) return null;
    const line = editor.getLine(cursor.line).slice(0, cursor.ch);
    if (!/[A-Za-z0-9'$]$/.test(line)) return null;
    this.plugin.loadWords();
    const query = wordBefore(line);
    if (!query || insideBlock((n) => editor.getLine(n), cursor.line)) return null;
    return { start: { line: cursor.line, ch: cursor.ch - query.length }, end: cursor, query };
  }

  override getSuggestions(context: EditorSuggestContext): Spelling[] {
    this.shown = [];
    return spellings(context.query, this.plugin.settings.count);
  }

  override renderSuggestion(spelling: Spelling, el: HTMLElement): void {
    el.addClass("franco-spelling");
    el.createSpan({ text: spelling.text, attr: { dir: "auto" } });
    if (spelling.latin) el.createSpan({ text: this.plugin.t.keep, cls: "franco-keep", attr: { dir: "auto" } });
    this.shown.push({ spelling, el });
  }

  override selectSuggestion(spelling: Spelling): void {
    this.write(spelling, " ");
  }

  private write(spelling: Spelling, after: string): void {
    const { context } = this;
    if (!context) return;
    const { editor, start, end } = context;
    editor.replaceRange(spelling.text + after, start, end);
    editor.setCursor({ line: start.line, ch: start.ch + spelling.text.length + after.length });
    this.shown = [];
    this.close();
  }
}
