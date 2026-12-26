import { App, PluginSettingTab, Setting } from "obsidian";
import type FrancoPlugin from "./main";

export interface FrancoSettings {
  typing: boolean;
  keepCapitals: boolean;
  count: number;
}

export const DEFAULTS: FrancoSettings = { typing: false, keepCapitals: true, count: 5 };

export class FrancoSettingTab extends PluginSettingTab {
  constructor(app: App, private readonly plugin: FrancoPlugin) {
    super(app, plugin);
  }

  override display(): void {
    const { containerEl, plugin } = this;
    const t = plugin.t;
    containerEl.empty();

    new Setting(containerEl)
      .setName(t.typing)
      .setDesc(t.typingText)
      .addToggle((toggle) => toggle.setValue(plugin.settings.typing).onChange((on) => plugin.setTyping(on)));

    new Setting(containerEl)
      .setName(t.count)
      .setDesc(t.countText)
      .addSlider((slider) =>
        slider
          .setLimits(1, 5, 1)
          .setValue(plugin.settings.count)
          .onChange(async (count) => {
            plugin.settings.count = count;
            await plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName(t.capitals)
      .setDesc(t.capitalsText)
      .addToggle((toggle) =>
        toggle.setValue(plugin.settings.keepCapitals).onChange(async (on) => {
          plugin.settings.keepCapitals = on;
          await plugin.saveSettings();
        }),
      );
  }
}
