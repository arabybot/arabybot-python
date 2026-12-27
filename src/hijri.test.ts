import { addMonths, dayAt, hijri, monthStart, next, noon, type Reckoning } from './hijri';

const iso = (day: number) => noon(day).toISOString().slice(0, 10);
const day = (text: string) => dayAt(new Date(`${text}T12:00:00Z`), 'UTC');

describe('hijri', () => {
  it.each([
    ['2026-02-18', 1447, 9, 1],
    ['2026-06-16', 1448, 1, 1],
    ['2026-12-27', 1448, 7, 18],
    ['2027-02-08', 1448, 9, 1],
    ['2027-06-06', 1449, 1, 1],
  ])('%s is %i-%i-%i', (text, year, month, date) => {
    expect(hijri(day(text))).toEqual({ year, month, day: date });
  });

  it('is moved by the correction', () => {
    expect(hijri(day('2026-12-27'), 'islamic-umalqura', 1).day).toBe(19);
    expect(hijri(day('2026-12-27'), 'islamic-umalqura', -1).day).toBe(17);
  });

  it.each<Reckoning>(['islamic-umalqura', 'islamic-civil'])(
    'finds the start of every month again (%s)',
    (reckoning) => {
      for (let at = day('2020-01-01'); at < day('2040-01-01'); at += 13) {
        const date = hijri(at, reckoning);
        expect(monthStart(date.year, date.month, reckoning) + date.day - 1).toBe(at);
      }
    }
  );
});

describe('dayAt', () => {
  const moment = new Date('2026-12-27T22:30:00Z');

  it('knows that it is tomorrow already further east', () => {
    expect(iso(dayAt(moment, 'UTC'))).toBe('2026-12-27');
    expect(iso(dayAt(moment, 'Africa/Cairo'))).toBe('2026-12-28');
    expect(iso(dayAt(moment, 'America/New_York'))).toBe('2026-12-27');
  });

  it('takes the zone of the browser for an unknown one', () => {
    expect(dayAt(moment, 'Nowhere/City')).toBe(dayAt(moment));
  });
});

describe('next', () => {
  it('finds occasions of this year and of the next', () => {
    const today = day('2026-12-27');
    expect(iso(next('ramadan', today).day)).toBe('2027-02-08');
    expect(iso(next('newYear', today).day)).toBe('2027-06-06');
    expect(next('any', today).occasion).toBe('ramadan');
    expect(next('any', day('2027-02-09')).occasion).toBe('fitr');
  });

  it('counts today', () => {
    expect(next('ramadan', day('2027-02-08')).day).toBe(day('2027-02-08'));
  });
});

it('adds months over the end of the year', () => {
  expect(addMonths({ year: 1448, month: 12 }, 1)).toEqual({ year: 1449, month: 1 });
  expect(addMonths({ year: 1448, month: 1 }, -1)).toEqual({ year: 1447, month: 12 });
});
