import React from 'react';
import { type PanelProps } from '@grafana/data';
import { act, render, screen } from '@testing-library/react';

import { type Options } from '../types';
import { isRtl, type Language, words } from '../words';
import { HijriPanel } from './HijriPanel';
import { litPath } from './Moon';

const show = (options: Partial<Options>, size = { width: 600, height: 300 }) =>
  render(<HijriPanel {...({ options, timeZone: 'Africa/Cairo', ...size } as unknown as PanelProps<Options>)} />);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-27T21:59:58Z') });
});
afterEach(() => jest.useRealTimers());

it('shows today, and tomorrow after midnight', () => {
  show({ time: '24s' });
  expect(screen.getByTestId('hijri-today')).toHaveTextContent('Sunday18Rajab1448 AH27 December 202623:59:58');
  act(() => void jest.advanceTimersByTime(3000));
  expect(screen.getByTestId('hijri-today')).toHaveTextContent('Monday19Rajab1448 AH28 December 202600:00');
});

it('shows the month in both calendars', () => {
  show({ view: 'month' });
  const month = screen.getByTestId('hijri-month');
  expect(month).toHaveTextContent('Rajab 1448 AH');
  expect(screen.getByText('18', { selector: '[aria-current] span:first-child' })).toBeInTheDocument();
  expect(month.querySelectorAll('[role=table] > div')).toHaveLength(7 + 30);
});

it('counts the days until Ramadan', () => {
  show({ view: 'countdown', occasion: 'ramadan' });
  expect(screen.getByTestId('hijri-countdown')).toHaveTextContent(
    'Until Ramadan43days1 Ramadan 1448 AHMonday 8 February 2027'
  );
});

it('says so on the day itself', () => {
  jest.setSystemTime(new Date('2027-02-08T09:00:00Z'));
  show({ view: 'countdown', occasion: 'ramadan' });
  expect(screen.getByTestId('hijri-countdown')).toHaveTextContent('RamadanToday1 Ramadan 1448 AH');
});

it('writes Arabic from right to left with its own digits', () => {
  show({ language: 'ar', moon: false });
  const panel = screen.getByTestId('hijri-today');
  expect(panel).toHaveAttribute('dir', 'rtl');
  expect(panel).toHaveTextContent('الأحد١٨رجب١٤٤٨ هـ٢٧ ديسمبر ٢٠٢٦');
  expect(screen.queryByTestId('hijri-moon')).not.toBeInTheDocument();
});

it('lets the digits be chosen', () => {
  show({ language: 'ar', digits: 'latn' });
  expect(screen.getByTestId('hijri-today')).toHaveTextContent('18رجب1448 هـ');
});

it.each(Object.keys(words) as Language[])('has all words in %s and draws every size', (language) => {
  expect(words[language].months).toHaveLength(12);
  for (const view of ['today', 'month', 'countdown'] as const) {
    for (const size of [
      { width: 60, height: 40 },
      { width: 300, height: 900 },
      { width: 1800, height: 1000 },
    ]) {
      const { unmount, container } = show({ view, language }, size);
      expect(container.innerHTML).not.toMatch(/NaN|undefined|null/);
      expect(container.firstElementChild).toHaveAttribute('dir', isRtl(language) ? 'rtl' : 'ltr');
      unmount();
    }
  }
});

it('draws a thin moon on the first night and a full one on the fifteenth', () => {
  const [first, half, full, last] = [1, 7, 15, 29].map(
    (day) => litPath(day).match(/^M0 -48A48 48 0 0 ([01]) 0 48A([\d.]+) 48 0 0 ([01]) 0 -48Z$/)!
  );
  // Which side is lit, and whether the inner edge bends towards it or away from it
  expect([first[1], first[3]]).toEqual(['1', '0']);
  expect([full[1], full[3]]).toEqual(['0', '0']);
  expect([last[1], last[3]]).toEqual(['0', '1']);
  expect(Number(first[2])).toBeGreaterThan(40);
  expect(Number(half[2])).toBeLessThan(8);
  expect(Number(full[2])).toBeGreaterThan(47);
});
