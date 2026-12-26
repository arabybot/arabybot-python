import { App, PluginSettingTab, Setting } from "obsidian";
import type ArabicTextRepair from "./main";

export interface RepairSettings {
  paste: boolean;
}

export const DEFAULTS: RepairSettings = { paste: true };

export class RepairSettingTab extends PluginSettingTab {
  constructor(app: App, private readonly plugin: ArabicTextRepair) {
    super(app, plugin);
  }

  override display(): void {
    const { containerEl, plugin } = this;
    containerEl.empty();
    new Setting(containerEl)
      .setName(plugin.t.paste)
      .setDesc(plugin.t.pasteText)
      .addToggle((toggle) =>
        toggle.setValue(plugin.settings.paste).onChange(async (on) => {
          plugin.settings.paste = on;
          await plugin.saveData(plugin.settings);
        }),
      );
    new Setting(containerEl)
      .setName(plugin.t.find)
      .addButton((button) => button.setButtonText(plugin.t.find).onClick(() => plugin.openSearch()));
  }
}
