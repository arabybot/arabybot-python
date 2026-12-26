import type { Meta, StoryObj } from '@storybook/react-vite';
import React, { type ReactNode } from 'react';

import './checks.css';

const meta = { title: 'Checks' } satisfies Meta;
export default meta;
type Story = StoryObj;

const Icon = ({ d, name, filled }: { d: string; name?: string; filled?: boolean }) => (
  <svg className={name} viewBox="0 0 24 24" width="24" height="24" {...(filled ? { fill: 'currentColor' } : { fill: 'none', stroke: 'currentColor', strokeWidth: 2 })}>
    <path d={d} />
  </svg>
);

const Box = ({ className = '', children }: { className?: string; children?: ReactNode }) => <div className={`box ${className}`}>{children}</div>;
const Chip = ({ className = '' }: { className?: string }) => <span className={`chip ${className}`} />;

export const Css: Story = {
  render: () => (
    <>
      <Box>
        <Chip className="t-margin" />
        Margin
      </Box>
      <Box className="t-padding">Padding</Box>
      <Box className="t-border">Border</Box>
      <Box className="t-radius">Corners</Box>
      <Box className="t-place">
        <Chip />
        Place
      </Box>
      <Box className="t-align">Alignment</Box>
      <Box>
        <Chip className="t-float" />
        Float
      </Box>
      <Box className="t-justify">
        <Chip />
      </Box>
      <Box className="t-before">Before</Box>
      <Box className="t-hover">Hover</Box>
      {/* Here and not in the file, because the build would flatten it. */}
      <style>{`.t-nested { & .chip { margin-left: 7px; } @media (min-width: 1px) { padding-right: 33px; } @media (min-width: 9999px) { padding-left: 99px; } }`}</style>
      <Box className="t-nested">
        <Chip />
        Nested
      </Box>
      <Box className="t-select">Background</Box>
      <Box>
        <Chip className="ml-2" />
        Tailwind
      </Box>
      <Box className="md:text-left">Tailwind at a width</Box>
      <div style={{ marginLeft: 30 }}>Style attribute</div>
    </>
  ),
};

export const Icons: Story = {
  render: () => (
    <Box>
      <Icon name="lucide lucide-arrow-left" d="m12 19-7-7 7-7M19 12H5" />
      <Icon d="m9 18 6-6-6-6" />
      <button type="button" aria-label="Next page">
        <Icon d="M4 4h16v16H4z" />
      </button>
      <Icon name="solid" filled d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z" />
      <a href="#more">Read more →</a>
    </Box>
  ),
};

export const Overflow: Story = {
  render: () => (
    <>
      <Box className="w-badge">
        <Chip />
        Badge
      </Box>
      <Box className="w-long">A line that does not wrap in a narrow box</Box>
      <div className="w-wide" />
    </>
  ),
};

export const Position: Story = {
  render: () => (
    <Box>
      <div className="chip p-shift" style={{ display: 'block' }} />
    </Box>
  ),
};

/** Styles that look one-sided and mirror well. Nothing may be reported here. */
export const NothingWrong: Story = {
  render: () => (
    <>
      <Box className="ok-logical">
        Start and end <Chip /> between words
      </Box>
      <Box className="ok-both-sides">The same on both sides</Box>
      <Box className="ok-centre">
        <Chip />
        Centred
      </Box>
      <Box className="ok-stretch">
        <Chip />
      </Box>
      <Box className="ok-override">
        <Chip />
        Has a rule of its own for right to left
      </Box>
      <Box className="ok-moving">Transition</Box>
      <pre className="box ok-code" dir="ltr">
        npm install
      </pre>
      <Box>
        <Icon name="ok-turned chevron-right" d="m9 18 6-6-6-6" />
        <Icon name="absolute left-3 text-left" d="M4 4h16v16H4z" />
        <Icon name="play" filled d="M8 5v14l11-7z" />
        <Icon filled d="M8 5v14l11-7z" />
        <Icon d="m18 15-6-6-6 6" />
        <Icon d="M20 6 9 17l-5-5" />
        <Icon d="M5 12h14M12 5v14" />
        <Icon name="refresh" d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      </Box>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8, maxWidth: 380 }}>
        <Box>One</Box>
        <Box>Two ‹ ›</Box>
      </div>
      <div style={{ overflowX: 'auto', maxWidth: 380 }}>
        <div style={{ width: 900 }}>Scrolls inside its own box</div>
      </div>
    </>
  ),
};

export const SwitchedOff: Story = { ...Css, parameters: { rtlSideBySide: { disable: true } } };

export const CssSwitchedOff: Story = { ...Css, parameters: { rtlSideBySide: { rules: { css: false } } } };
