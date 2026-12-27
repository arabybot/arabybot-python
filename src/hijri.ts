/**
 * Hijri dates from the tables that every browser carries (ICU). Days are counted as whole numbers since 1 January 1970,
 * so that time zones matter in one place only: when "now" becomes a day.
 */
export type Reckoning = 'islamic-umalqura' | 'islamic-civil';

export interface HijriDate {
  year: number;
  month: number;
  day: number;
}

const DAY = 86_400_000;
const readers = new Map<Reckoning, Intl.DateTimeFormat>();

/** Noon of a day, in UTC */
export const noon = (day: number) => new Date(day * DAY + DAY / 2);

/** The day it is at a moment in a time zone; an unknown zone counts as the browser's own */
export function dayAt(moment: Date, timeZone?: string): number {
  let parts: Intl.DateTimeFormatPart[];
  const style = { year: 'numeric', month: 'numeric', day: 'numeric' } as const;
  try {
    parts = new Intl.DateTimeFormat('en-u-ca-gregory-nu-latn', { ...style, timeZone }).formatToParts(moment);
  } catch {
    parts = new Intl.DateTimeFormat('en-u-ca-gregory-nu-latn', style).formatToParts(moment);
  }
  const part = (type: string) => Number(parts.find((one) => one.type === type)?.value);
  return Math.round(Date.UTC(part('year'), part('month') - 1, part('day')) / DAY);
}

/** The Hijri date of a day. A shift of 1 says that the month began one day earlier than in the table. */
export function hijri(day: number, reckoning: Reckoning = 'islamic-umalqura', shift = 0): HijriDate {
  let reader = readers.get(reckoning);
  if (!reader) {
    reader = new Intl.DateTimeFormat(`en-u-ca-${reckoning}-nu-latn`, {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      timeZone: 'UTC',
    });
    readers.set(reckoning, reader);
  }
  const parts = reader.formatToParts(noon(day + shift));
  const part = (type: string) => parseInt(parts.find((one) => one.type === type)?.value ?? '', 10);
  return { year: part('year'), month: part('month'), day: part('day') };
}

/** The day on which a Hijri month begins */
export function monthStart(year: number, month: number, reckoning: Reckoning = 'islamic-umalqura', shift = 0): number {
  // The mean length of a month, counted from 1 Muharram 1 (16 July 622), comes within a few days of it.
  const months = (year - 1) * 12 + month - 1;
  let day = Math.round(-492_148 + months * 29.530588853);
  for (let tries = 0; tries < 6; tries++) {
    const at = hijri(day, reckoning, shift);
    const off = (year - at.year) * 12 + (month - at.month);
    if (off === 0) {
      return day - at.day + 1;
    }
    day += off * 29 + (off > 0 ? 1 : 0);
  }
  return NaN;
}

export function addMonths({ year, month }: Pick<HijriDate, 'year' | 'month'>, count: number) {
  const months = year * 12 + month - 1 + count;
  return { year: Math.floor(months / 12), month: (months % 12) + 1 };
}

export const occasions = {
  newYear: { month: 1, day: 1 },
  ashura: { month: 1, day: 10 },
  mawlid: { month: 3, day: 12 },
  ramadan: { month: 9, day: 1 },
  fitr: { month: 10, day: 1 },
  arafah: { month: 12, day: 9 },
  adha: { month: 12, day: 10 },
} as const;
export type Occasion = keyof typeof occasions;
export const occasionNames = Object.keys(occasions) as Occasion[];

/** The next time a Hijri day of the year comes round, today included */
export function next(
  what: Occasion | 'any',
  today: number,
  reckoning: Reckoning = 'islamic-umalqura',
  shift = 0
): { occasion: Occasion; day: number; year: number } {
  const { year } = hijri(today, reckoning, shift);
  const found = (what === 'any' ? occasionNames : [what]).flatMap((occasion) =>
    [year, year + 1].map((inYear) => {
      const { month, day } = occasions[occasion];
      return { occasion, year: inYear, day: monthStart(inYear, month, reckoning, shift) + day - 1 };
    })
  );
  return found.filter((one) => one.day >= today).sort((a, b) => a.day - b.day)[0];
}
