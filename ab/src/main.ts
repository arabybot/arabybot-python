import { Editor, getLanguage, Notice, Plugin } from "obsidian";
import { franco } from "./franco.js";
import { texts } from "./i18n";
import { DEFAULTS, FrancoSettingTab } from "./settings";
import type { FrancoSettings } from "./settings";
import { FrancoSuggest } from "./suggest";
import { convertMarkdown } from "./text.ts";
import words from "./words.txt";

export default class FrancoPlugin extends Plugin {
  settings: FrancoSettings = { ...DEFAULTS };
  readonly t = texts(getLanguage());
  private status: HTMLElement | null = null;

  override async onload(): Promise<void> {
    this.settings = { ...DEFAULTS, ...((await this.loadData()) as Partial<FrancoSettings> | null) };

    this.addCommand({
      id: "convert",
      name: this.t.convert,
      icon: "languages",
      editorCallback: (editor) => this.convert(editor),
    });
    this.addCommand({
      id: "toggle-suggestions",
      name: this.t.toggle,
      icon: "languages",
      callback: () => this.setTyping(!this.settings.typing, true),
    });
    this.addRibbonIcon("languages", this.t.ribbon, () => this.setTyping(!this.settings.typing, true));
    this.registerEditorSuggest(new FrancoSuggest(this.app, this));
    this.registerEvent(
      this.app.workspace.on("editor-menu", (menu, editor) => {
        if (!/[A-Za-z]/.test(editor.getSelection())) return;
        menu.addItem((item) =>
          item
            .setTitle(this.t.menu)
            .setIcon("languages")
            .onClick(() => this.convert(editor)),
        );
      }),
    );
    this.addSettingTab(new FrancoSettingTab(this.app, this));
    this.status = this.addStatusBarItem();
    this.showStatus();
  }

  /** The word list is read when the first word needs it, so that Obsidian starts as fast as before. */
  loadWords(): void {
    if (!franco.ready()) franco.load(words);
  }

  convert(editor: Editor): void {
    this.loadWords();
    const selection = editor.getSelection();
    const line = editor.getCursor().line;
    const before = selection || editor.getLine(line);
    const after = convertMarkdown(before, this.settings);
    if (after === before) {
      new Notice(this.t.nothing);
      return;
    }
    if (selection) {
      editor.replaceSelection(after);
    } else {
      editor.setLine(line, after);
      editor.setCursor({ line, ch: after.length });
    }
  }

  async setTyping(on: boolean, tell = false): Promise<void> {
    this.settings.typing = on;
    this.showStatus();
    if (tell) new Notice(on ? this.t.on : this.t.off);
    await this.saveSettings();
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  private showStatus(): void {
    this.status?.setText(this.settings.typing ? "Franco ← ع" : "");
    this.status?.toggle(this.settings.typing);
  }
}
