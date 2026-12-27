import React from 'react';

import { hijri, next, noon } from '../hijri';
import { Moon } from './Moon';
import { fit, type Scene } from './scene';

/** How many days are left until the next occasion, and on which day it falls */
export function Countdown({ options, words, write, today, width, height, colors }: Scene) {
  const { occasion, day } = next(options.occasion, today, options.reckoning, options.shift);
  const left = day - today;
  const date = hijri(day, options.reckoning, options.shift);
  const name = words.occasions[occasion];
  const title = left ? words.until(name) : name;
  const when = `${write.weekday(noon(day))} ${write.gregorian(noon(day))}`;
  const full = `${write.number(date.day)} ${words.months[date.month - 1]} ${write.number(date.year)} ${words.era}`;
  const wide = width > height * 1.35;
  const unit = Math.min(
    height / (9.2 + (options.gregorian ? 1.4 : 0) + (options.moon && !wide ? 6 : 0)),
    width / (options.moon && wide ? 21 : 14)
  );
  const moon = options.moon ? Math.min(unit * (wide ? 6.4 : 5.2), width * 0.34) : 0;
  const room = width - (wide && moon ? moon + unit * 1.6 : 0);
  const big = left ? write.number(left) : words.today;

  return (
    <div
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: wide ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: unit * (wide ? 1.6 : 0.7),
      }}
    >
      {moon > 24 && <Moon day={date.day} size={moon} dark={colors.night} light={colors.moon} />}
      <div style={{ minWidth: 0, whiteSpace: 'nowrap' }}>
        <div style={{ fontSize: fit(title, unit * 1.5, room), fontWeight: 600 }}>{title}</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: unit * 0.5 }}>
          <span
            style={{
              fontSize: fit(big, unit * 4.4, room * 0.75),
              lineHeight: 1.15,
              fontWeight: 600,
              color: colors.accent,
            }}
          >
            {big}
          </span>
          {left > 0 && <span style={{ fontSize: unit * 1.5, color: colors.soft }}>{write.days(left)}</span>}
        </div>
        <div style={{ fontSize: fit(full, unit * 1.1, room), color: colors.soft }}>{full}</div>
        {options.gregorian && <div style={{ fontSize: fit(when, unit * 1.1, room), color: colors.soft }}>{when}</div>}
      </div>
    </div>
  );
}
