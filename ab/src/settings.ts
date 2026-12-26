import { App, PluginSettingTab, Setting } from "obsidian";
import type { SettingDefinitionItem } from "obsidian";
import type FrancoPlugin from "./main";

export interface FrancoSettings {
  typing: boolean;
  keepCapitals: boolean;
  count: number;
}

export const DEFAULTS: FrancoSettings = { typing: false, keepCapitals: true, count: 5 };

export class FrancoSettingTab extends PluginSettingTab {
  constructor(app: App, private readonly franco: FrancoPlugin) {
    super(app, franco);
  }

  /** The settings page of Obsidian 1.13 and later, which also puts them in the settings search. */
  override getSettingDefinitions(): SettingDefinitionItem[] {
    const { t } = this.franco;
    return [
      { name: t.typing, desc: t.typingText, aliases: ["Arabizi"], control: { type: "toggle", key: "typing" } },
      { name: t.count, desc: t.countText, control: { type: "slider", key: "count", min: 1, max: 5, step: 1 } },
      { name: t.capitals, desc: t.capitalsText, control: { type: "toggle", key: "keepCapitals" } },
    ];
  }

  override getControlValue(key: string): unknown {
    return this.franco.settings[key as keyof FrancoSettings];
  }

  override async setControlValue(key: string, value: unknown): Promise<void> {
    await this.franco.change({ [key]: value });
  }

  /** The same page for older versions. */
  override display(): void {
    const { containerEl, franco } = this;
    const { t, settings } = franco;
    containerEl.empty();
    new Setting(containerEl)
      .setName(t.typing)
      .setDesc(t.typingText)
      .addToggle((toggle) => toggle.setValue(settings.typing).onChange((typing) => franco.change({ typing })));
    new Setting(containerEl)
      .setName(t.count)
      .setDesc(t.countText)
      .addSlider((slider) => slider.setLimits(1, 5, 1).setValue(settings.count).onChange((count) => franco.change({ count })));
    new Setting(containerEl)
      .setName(t.capitals)
      .setDesc(t.capitalsText)
      .addToggle((toggle) => toggle.setValue(settings.keepCapitals).onChange((keepCapitals) => franco.change({ keepCapitals })));
  }
}
