import { Editor, getLanguage, Notice, Plugin } from "obsidian";
import { texts } from "./i18n";
import { repairNote, repairText, worthALook } from "./note.ts";
import type { Repair } from "./note.ts";
import { SearchModal } from "./search";
import { DEFAULTS, RepairSettingTab } from "./settings";
import type { RepairSettings } from "./settings";

export default class ArabicTextRepair extends Plugin {
  override settings: RepairSettings = { ...DEFAULTS };
  readonly t = texts(getLanguage());

  override async onload(): Promise<void> {
    this.settings = { ...DEFAULTS, ...((await this.loadData()) as Partial<RepairSettings> | null) };

    this.addCommand({
      id: "selection",
      name: this.t.selection,
      icon: "wand-2",
      editorCallback: (editor) => this.repairSelection(editor),
    });
    this.addCommand({
      id: "note",
      name: this.t.note,
      icon: "file-check",
      editorCallback: (editor) => this.repairWhole(editor),
    });
    this.addCommand({
      id: "find",
      name: this.t.find,
      icon: "search-check",
      callback: () => this.openSearch(),
    });
    this.registerEvent(
      this.app.workspace.on("editor-menu", (menu, editor) => {
        const selection = editor.getSelection();
        if (!worthALook(selection) || !repairText(selection).lines) return;
        menu.addItem((item) =>
          item
            .setTitle(this.t.menu)
            .setIcon("wand-2")
            .onClick(() => this.repairSelection(editor)),
        );
      }),
    );
    this.registerEvent(this.app.workspace.on("editor-paste", (event, editor) => this.paste(event, editor)));
    this.addSettingTab(new RepairSettingTab(this.app, this));
  }

  openSearch(): void {
    new SearchModal(this.app, this.t).open();
  }

  private paste(event: ClipboardEvent, editor: Editor): void {
    if (!this.settings.paste || event.defaultPrevented) return;
    const data = event.clipboardData;
    if (!data || data.files.length) return;
    const repair = repairText(data.getData("text/plain"));
    if (!repair.lines) return;
    event.preventDefault();
    editor.replaceSelection(repair.text);
    this.tell(this.t.pasted, repair);
  }

  private repairSelection(editor: Editor): void {
    const selection = editor.getSelection();
    const line = editor.getCursor().line;
    const repair = selection ? repairText(selection) : repairNote(editor.getLine(line), true);
    if (!repair.lines) return this.nothing(repair);
    if (selection) editor.replaceSelection(repair.text);
    else editor.setLine(line, repair.text);
    this.tell(this.t.repaired(repair.lines), repair);
  }

  private repairWhole(editor: Editor): void {
    const repair = repairNote(editor.getValue());
    if (!repair.lines) return this.nothing(repair);
    // Line by line, so that the cursor and the folds stay where they are.
    const after = repair.text.split("\n");
    const changes = after.flatMap((text, line) => {
      const before = editor.getLine(line);
      return before === text ? [] : [{ from: { line, ch: 0 }, to: { line, ch: before.length }, text }];
    });
    editor.transaction({ changes });
    this.tell(this.t.repaired(repair.lines), repair);
  }

  private nothing(repair: Repair): void {
    new Notice(repair.lost ? this.t.only(repair.lost) : this.t.fine);
  }

  private tell(first: string, repair: Repair): void {
    const lines = [first, ...[...repair.causes].map((cause) => this.t.cause[cause])];
    if (repair.guessed) lines.push(this.t.guessed(repair.guessed));
    if (repair.lost) lines.push(this.t.lost(repair.lost));
    new Notice(lines.join("\n"), 8000);
  }
}
