import React from 'react';

import { hijri, noon } from '../hijri';
import { Moon } from './Moon';
import { fit, type Scene } from './scene';

/** The date of today, large enough for a screen on the wall, with the moon of tonight */
export function Today({ options, words, write, now, zone, today, width, height, colors }: Scene) {
  const date = hijri(today, options.reckoning, options.shift);
  const month = words.months[date.month - 1];
  const weekday = write.weekday(noon(today));
  const wide = width > height * 1.15;
  const lines =
    6.6 + (options.gregorian ? 1.5 : 0) + (options.time === 'none' ? 0 : 1.5) + (options.moon && !wide ? 6.4 : 0);
  const unit = Math.min(height / lines, width / (options.moon && wide ? 19 : 12.5));
  const moon = options.moon ? Math.min(unit * (wide ? 6.4 : 5.6), width * 0.34) : 0;
  const room = width - (wide && moon ? moon + unit * 1.6 : 0);
  const number = unit * 4.6;
  const beside = room - number * 1.25 - unit * 0.7;
  const third = `${write.number(date.year)} ${words.era}`;

  return (
    <div
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: wide ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: unit * (wide ? 1.6 : 0.8),
      }}
    >
      {moon > 24 && <Moon day={date.day} size={moon} dark={colors.night} light={colors.moon} />}
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: fit(weekday, unit * 1.15, room), color: colors.soft }}>{weekday}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: unit * 0.7, margin: `${unit * 0.15}px 0` }}>
          <span style={{ fontSize: number, lineHeight: 1, fontWeight: 600, color: colors.accent }}>
            {write.number(date.day)}
          </span>
          <span style={{ whiteSpace: 'nowrap' }}>
            <span style={{ display: 'block', fontSize: fit(month, unit * 2, beside), fontWeight: 600 }}>{month}</span>
            <span style={{ display: 'block', fontSize: unit * 1.25, color: colors.soft }}>{third}</span>
          </span>
        </div>
        {options.gregorian && (
          <div style={{ fontSize: fit(write.gregorian(noon(today)), unit * 1.15, room), color: colors.soft }}>
            {write.gregorian(noon(today))}
          </div>
        )}
        {options.time !== 'none' && (
          <div data-testid="hijri-time" style={{ fontSize: unit * 1.15, fontVariantNumeric: 'tabular-nums' }}>
            {write.time(now, zone, options.time === '24s', options.time === '12')}
          </div>
        )}
      </div>
    </div>
  );
}
