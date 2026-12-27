import React, { useId } from 'react';

const R = 48;

/**
 * The lit part of the moon in the night of a day of the lunar month, as an SVG path around 0,0.
 * The first and the last crescent are drawn a little wider than they are, or nobody would see them on a screen.
 */
export function litPath(day: number, r = R): string {
  const phase = Math.min(Math.max(day / 29.53, 0.065), 0.935);
  const bend = Math.cos(2 * Math.PI * phase);
  const waxing = phase < 0.5;
  const edge = waxing ? 1 : 0;
  const inner = waxing === bend > 0 ? 0 : 1;
  return `M0 ${-r}A${r} ${r} 0 0 ${edge} 0 ${r}A${(Math.abs(bend) * r).toFixed(2)} ${r} 0 0 ${inner} 0 ${-r}Z`;
}

const craters = [
  [-14, -20, 9],
  [16, -8, 12],
  [-22, 12, 7],
  [6, 24, 10],
  [26, 20, 5],
  [-4, 2, 5],
];

interface Props {
  day: number;
  size: number;
  dark: string;
  light: string;
}

export function Moon({ day, size, dark, light }: Props) {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="-50 -50 100 100"
      aria-hidden="true"
      data-testid="hijri-moon"
      style={{ flex: 'none' }}
    >
      <clipPath id={id}>
        <path d={litPath(day)} />
      </clipPath>
      <circle r={R} fill={dark} />
      <g clipPath={`url(#${id})`}>
        <circle r={R} fill={light} />
        {craters.map(([x, y, r]) => (
          <circle key={`${x} ${y}`} cx={x} cy={y} r={r} fill={dark} opacity={0.16} />
        ))}
      </g>
    </svg>
  );
}
