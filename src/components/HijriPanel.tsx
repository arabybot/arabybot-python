import React from 'react';
import { type PanelProps } from '@grafana/data';
import { useTheme2 } from '@grafana/ui';

import { dayAt } from '../hijri';
import { defaults, type Options } from '../types';
import { isRtl, words, writer } from '../words';
import { Countdown } from './Countdown';
import { Month } from './Month';
import { Today } from './Today';
import { useNow } from './useNow';
import { type Scene } from './scene';

const zoneOf = (timeZone: string) =>
  timeZone === 'browser' || !timeZone ? undefined : timeZone === 'utc' ? 'UTC' : timeZone;

export function HijriPanel({ options, width, height, timeZone }: PanelProps<Options>) {
  const theme = useTheme2();
  const own = { ...defaults, ...options };
  const now = useNow(own.view === 'today' && own.time === '24s' ? 1000 : 60_000);
  const zone = zoneOf(timeZone);
  const accent = theme.visualization.getColorByName(own.accent);
  const scene: Scene = {
    options: own,
    words: words[own.language],
    write: writer(own.language, own.digits),
    now,
    zone,
    today: dayAt(now, zone),
    width,
    height,
    colors: {
      text: theme.colors.text.primary,
      soft: theme.colors.text.secondary,
      line: theme.colors.border.weak,
      accent,
      onAccent: theme.colors.getContrastText(accent),
      moon: theme.isDark ? '#f4efd9' : '#f2c94c',
      night: theme.isDark ? '#2f323b' : '#3d4459',
    },
  };
  const View = { today: Today, month: Month, countdown: Countdown }[own.view] ?? Today;

  return (
    <div
      lang={own.language}
      dir={isRtl(own.language) ? 'rtl' : 'ltr'}
      data-testid={`hijri-${own.view}`}
      style={{ width, height, overflow: 'hidden', color: scene.colors.text, lineHeight: 1.25 }}
    >
      <View {...scene} />
    </div>
  );
}
