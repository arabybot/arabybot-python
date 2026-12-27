import { PanelPlugin } from '@grafana/data';

import { HijriPanel } from './components/HijriPanel';
import { defaults, type Options } from './types';

export const plugin = new PanelPlugin<Options>(HijriPanel).setPanelOptions((builder) =>
  builder
    .addRadio({
      path: 'view',
      name: 'Show',
      defaultValue: defaults.view,
      settings: {
        options: [
          { value: 'today', label: 'Today' },
          { value: 'month', label: 'Month' },
          { value: 'countdown', label: 'Countdown' },
        ],
      },
    })
    .addSelect({
      path: 'occasion',
      name: 'Count down to',
      defaultValue: defaults.occasion,
      settings: {
        options: [
          { value: 'any', label: 'Whatever comes next' },
          { value: 'ramadan', label: 'Ramadan' },
          { value: 'fitr', label: 'Eid al-Fitr' },
          { value: 'arafah', label: 'Day of Arafah' },
          { value: 'adha', label: 'Eid al-Adha' },
          { value: 'newYear', label: 'Hijri New Year' },
          { value: 'ashura', label: 'Ashura' },
          { value: 'mawlid', label: 'Mawlid' },
        ],
      },
      showIf: (options) => options.view === 'countdown',
    })
    .addSelect({
      path: 'language',
      name: 'Language',
      defaultValue: defaults.language,
      settings: {
        options: [
          { value: 'ar', label: 'العربية' },
          { value: 'en', label: 'English' },
          { value: 'fr', label: 'Français' },
          { value: 'id', label: 'Bahasa Indonesia' },
          { value: 'tr', label: 'Türkçe' },
          { value: 'ur', label: 'اردو' },
        ],
      },
    })
    .addRadio({
      path: 'digits',
      name: 'Digits',
      defaultValue: defaults.digits,
      settings: {
        options: [
          { value: 'auto', label: 'As usual' },
          { value: 'latn', label: '0123' },
          { value: 'arab', label: '٠١٢٣' },
        ],
      },
    })
    .addSelect({
      path: 'reckoning',
      name: 'Calendar',
      description:
        'Umm al-Qura is the official calendar of Saudi Arabia. The tabular one follows a fixed rule of 30 years.',
      defaultValue: defaults.reckoning,
      settings: {
        options: [
          { value: 'islamic-umalqura', label: 'Umm al-Qura' },
          { value: 'islamic-civil', label: 'Tabular' },
        ],
      },
    })
    .addSelect({
      path: 'shift',
      name: 'Correction',
      description: 'For countries where the month began on another day, after the sighting of the moon.',
      defaultValue: defaults.shift,
      settings: {
        options: [
          { value: -2, label: '2 days back' },
          { value: -1, label: '1 day back' },
          { value: 0, label: 'None' },
          { value: 1, label: '1 day ahead' },
          { value: 2, label: '2 days ahead' },
        ],
      },
    })
    .addBooleanSwitch({ path: 'gregorian', name: 'Gregorian date', defaultValue: defaults.gregorian })
    .addBooleanSwitch({
      path: 'moon',
      name: 'Moon',
      description: 'The shape of the moon in that night, seen from the northern half of the earth',
      defaultValue: defaults.moon,
      showIf: (options) => options.view !== 'month',
    })
    .addSelect({
      path: 'time',
      name: 'Time',
      description: 'In the time zone of the dashboard',
      defaultValue: defaults.time,
      settings: {
        options: [
          { value: 'none', label: 'None' },
          { value: '24', label: '18:05' },
          { value: '24s', label: '18:05:09' },
          { value: '12', label: '6:05 PM' },
        ],
      },
      showIf: (options) => options.view === 'today',
    })
    .addRadio({
      path: 'weekStart',
      name: 'The week begins on',
      defaultValue: defaults.weekStart,
      settings: {
        options: [
          { value: 6, label: 'Saturday' },
          { value: 0, label: 'Sunday' },
          { value: 1, label: 'Monday' },
        ],
      },
      showIf: (options) => options.view === 'month',
    })
    .addColorPicker({ path: 'accent', name: 'Color', defaultValue: defaults.accent })
);
