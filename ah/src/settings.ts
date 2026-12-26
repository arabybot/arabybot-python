import { App, PluginSettingTab, Setting } from "obsidian";
import type { SettingDefinitionItem } from "obsidian";
import type ArabicTextRepair from "./main";

export interface RepairSettings {
  paste: boolean;
}

export const DEFAULTS: RepairSettings = { paste: true };

export class RepairSettingTab extends PluginSettingTab {
  constructor(app: App, private readonly repair: ArabicTextRepair) {
    super(app, repair);
  }

  /** The settings page of Obsidian 1.13 and later, which also puts them in the settings search. */
  override getSettingDefinitions(): SettingDefinitionItem[] {
    const { t } = this.repair;
    return [
      { name: t.paste, desc: t.pasteText, aliases: ["PDF", "mojibake"], control: { type: "toggle", key: "paste" } },
      { name: t.find, desc: t.findText, action: () => this.repair.openSearch() },
    ];
  }

  /** The same page for older versions. */
  override display(): void {
    const { containerEl, repair } = this;
    const { t } = repair;
    containerEl.empty();
    new Setting(containerEl)
      .setName(t.paste)
      .setDesc(t.pasteText)
      .addToggle((toggle) =>
        toggle.setValue(repair.settings.paste).onChange(async (on) => {
          repair.settings.paste = on;
          await repair.saveData(repair.settings);
        }),
      );
    new Setting(containerEl)
      .setName(t.find)
      .setDesc(t.findText)
      .addButton((button) => button.setButtonText(t.search).onClick(() => repair.openSearch()));
  }
}
