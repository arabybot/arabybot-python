import React from 'react';

import { addMonths, hijri, monthStart, noon, occasionNames, occasions } from '../hijri';
import { fit, type Scene } from './scene';

/** The whole month in both calendars */
export function Month({ options, words, write, today, width, height, colors }: Scene) {
  const { year, month, day: current } = hijri(today, options.reckoning, options.shift);
  const following = addMonths({ year, month }, 1);
  const first = today - current + 1;
  const length = monthStart(following.year, following.month, options.reckoning, options.shift) - first;
  const before = (noon(first).getUTCDay() - options.weekStart + 7) % 7;
  const weeks = Math.ceil((before + length) / 7);
  const marked = new Map(
    occasionNames
      .filter((one) => occasions[one].month === month)
      .map((one) => [occasions[one].day as number, words.occasions[one]])
  );

  const column = width / 7;
  // On a narrow panel the two titles stand below each other.
  const narrow = options.gregorian && width < 360;
  const row = height / (weeks + 1.9 + (narrow ? 0.6 : 0) + (marked.size ? 0.6 : 0));
  const size = Math.min(row, column * 0.9);
  const title = `${words.months[month - 1]} ${write.number(year)} ${words.era}`;
  const span = write.months(noon(first), noon(first + length - 1));

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          height: row * (narrow ? 1.75 : 1.15),
          display: 'flex',
          flexDirection: narrow ? 'column' : 'row',
          alignItems: narrow ? undefined : 'baseline',
          justifyContent: 'space-between',
          gap: narrow ? 0 : 8,
          whiteSpace: 'nowrap',
          padding: `0 ${column * 0.12}px`,
        }}
      >
        <span style={{ fontSize: fit(title, size * 0.6, width * (narrow ? 0.94 : 0.55)), fontWeight: 600 }}>
          {title}
        </span>
        {options.gregorian && (
          <span
            style={{
              flex: 1,
              textAlign: narrow ? undefined : 'end',
              fontSize: fit(span, size * (narrow ? 0.42 : 0.36), width * (narrow ? 0.94 : 0.4)),
              color: colors.soft,
            }}
          >
            {span}
          </span>
        )}
      </div>
      <div
        role="table"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          gridTemplateRows: `${row * 0.7}px repeat(${weeks}, ${row}px)`,
          textAlign: 'center',
        }}
      >
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} style={{ fontSize: size * 0.3, color: colors.soft, alignSelf: 'center' }}>
            {write.weekday(noon(first - before + i), column > size * 1.5 ? 'short' : 'narrow')}
          </div>
        ))}
        {Array.from({ length }, (_, i) => {
          const day = i + 1;
          const now = day === current;
          const what = marked.get(day);
          return (
            <div
              key={day}
              title={what}
              aria-current={now ? 'date' : undefined}
              style={{
                gridColumnStart: i ? undefined : before + 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                margin: size * 0.04,
                borderRadius: size * 0.18,
                border: `1px solid ${what ? colors.accent : now ? 'transparent' : colors.line}`,
                background: now ? colors.accent : undefined,
                color: now ? colors.onAccent : undefined,
              }}
            >
              <span style={{ fontSize: size * (options.gregorian ? 0.38 : 0.46), lineHeight: 1.1, fontWeight: 600 }}>
                {write.number(day)}
              </span>
              {options.gregorian && (
                <span style={{ fontSize: size * 0.24, lineHeight: 1.1, color: now ? colors.onAccent : colors.soft }}>
                  {write.dayOfMonth(noon(first + i))}
                </span>
              )}
            </div>
          );
        })}
      </div>
      {marked.size > 0 && (
        <div
          style={{
            height: row * 0.6,
            display: 'flex',
            alignItems: 'center',
            gap: size * 0.5,
            fontSize: Math.min(size * 0.32, width / 34),
            color: colors.soft,
            whiteSpace: 'nowrap',
            padding: `0 ${column * 0.12}px`,
          }}
        >
          {[...marked].map(([day, name]) => (
            <span key={day}>
              <b style={{ color: colors.accent }}>{write.number(day)}</b> {name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
