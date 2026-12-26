import { App, ButtonComponent, Modal, Notice, normalizePath, TFile } from "obsidian";
import type { Texts } from "./i18n";
import { repairName, repairNote } from "./note.ts";
import type { Repair } from "./note.ts";

interface Found {
  file: TFile;
  repair: Repair;
  /** The repaired name of the file, when the name is damaged too. */
  name: string | null;
  button?: ButtonComponent;
  fixed?: boolean;
}

/** Lists the notes that hold damaged Arabic, shows a line of each, and repairs the ones the writer chooses. */
export class SearchModal extends Modal {
  private readonly found: Found[] = [];
  private closed = false;

  constructor(app: App, private readonly t: Texts) {
    super(app);
  }

  override onOpen(): void {
    this.modalEl.addClass("arabic-repair");
    this.titleEl.setText(this.t.title);
    void this.read();
  }

  override onClose(): void {
    this.closed = true;
    this.contentEl.empty();
  }

  private async read(): Promise<void> {
    const { contentEl, t } = this;
    const state = contentEl.createEl("p", { cls: "arabic-repair-state", attr: { "aria-live": "polite" } });
    const tools = contentEl.createDiv({ cls: "arabic-repair-tools" });
    const list = contentEl.createDiv({ cls: "arabic-repair-list" });
    const files = this.app.vault.getFiles();
    for (const [n, file] of files.entries()) {
      if (this.closed) return;
      if (n % 25 === 0) {
        state.setText(t.reading(n + 1, files.length));
        // Lets the window draw and answer between two groups of notes.
        await new Promise((next) => window.setTimeout(next, 0));
      }
      const name = repairName(file.basename);
      const repair = repairNote(file.extension === "md" ? await this.app.vault.cachedRead(file) : "");
      if (!name && !repair.lines) continue;
      const one: Found = { file, repair, name };
      this.found.push(one);
      this.show(list, one);
    }
    state.setText(t.result(this.found.length));
    if (this.found.length) contentEl.insertBefore(createEl("p", { text: t.backup, cls: "arabic-repair-hint" }), tools);
    if (this.found.length > 1) this.showAll(tools);
  }

  private show(list: HTMLElement, one: Found): void {
    const { t } = this;
    const row = list.createDiv({ cls: "arabic-repair-row" });
    const about = row.createDiv({ cls: "arabic-repair-about" });
    const path = one.file.extension === "md" ? one.file.path.slice(0, -3) : one.file.path;
    const link = about.createEl("a", { text: path, href: "#", attr: { dir: "auto" } });
    link.addEventListener("click", (event) => {
      event.preventDefault();
      void this.app.workspace.getLeaf("tab").openFile(one.file);
      this.close();
    });
    const { sample } = one.repair;
    if (sample) this.compare(about, sample.before, sample.after, t.lines(one.repair.lines));
    if (one.name) this.compare(about, one.file.basename, one.name, t.name);
    if (one.repair.guessed) about.createDiv({ text: t.guessed(one.repair.guessed), cls: "arabic-repair-hint" });
    if (one.repair.lost) about.createDiv({ text: t.lost(one.repair.lost), cls: "arabic-repair-hint" });
    one.button = new ButtonComponent(row).setButtonText(t.repair).onClick(() => this.apply(one));
  }

  private compare(parent: HTMLElement, before: string, after: string, label: string): void {
    const short = (text: string) => (text.length > 90 ? `${text.slice(0, 90)}…` : text);
    const box = parent.createDiv({ cls: "arabic-repair-sample" });
    box.createSpan({ text: label, cls: "arabic-repair-label", attr: { dir: "auto" } });
    box.createEl("del", { text: short(before), attr: { dir: "auto" } });
    box.createEl("ins", { text: short(after), attr: { dir: "auto" } });
  }

  private showAll(tools: HTMLElement): void {
    const { t } = this;
    const left = () => this.found.filter((one) => !one.fixed);
    let asked = false;
    const button = new ButtonComponent(tools).setButtonText(t.all(this.found.length)).onClick(async () => {
      if (!asked) {
        asked = true;
        button.setButtonText(t.sure(left().length)).setCta();
        return;
      }
      button.setDisabled(true);
      for (const one of left()) await this.apply(one);
      button.setButtonText(t.done);
    });
  }

  private async apply(one: Found): Promise<void> {
    one.button?.setDisabled(true);
    try {
      if (one.repair.lines) await this.app.vault.process(one.file, (text) => repairNote(text).text);
      if (one.name) {
        const folder = one.file.parent?.path ?? "";
        const path = normalizePath(`${folder}/${one.name}.${one.file.extension}`);
        // Links to the note change with its name.
        if (!this.app.vault.getAbstractFileByPath(path)) await this.app.fileManager.renameFile(one.file, path);
      }
      one.fixed = true;
      one.button?.setButtonText(this.t.done);
    } catch {
      one.button?.setButtonText(this.t.failed);
      new Notice(`${this.t.failed}: ${one.file.path}`);
    }
  }
}
