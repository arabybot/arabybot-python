import { type Occasion, type Reckoning } from './hijri';
import { type Digits, type Language } from './words';

export type View = 'today' | 'month' | 'countdown';

export interface Options {
  view: View;
  language: Language;
  digits: Digits;
  reckoning: Reckoning;
  shift: number;
  accent: string;
  moon: boolean;
  gregorian: boolean;
  time: 'none' | '24' | '24s' | '12';
  weekStart: 0 | 1 | 6;
  occasion: Occasion | 'any';
}

export const defaults: Options = {
  view: 'today',
  language: 'en',
  digits: 'auto',
  reckoning: 'islamic-umalqura',
  shift: 0,
  accent: 'green',
  moon: true,
  gregorian: true,
  time: 'none',
  weekStart: 0,
  occasion: 'any',
};
