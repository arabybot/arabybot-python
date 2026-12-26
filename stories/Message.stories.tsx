import type { Meta, StoryObj } from '@storybook/react-vite';
import React from 'react';
import { expect } from 'storybook/test';

import { compareDirections } from '../dist/index.js';
import { Message, type Locale } from './Message.tsx';

const meta = {
  title: 'Example/Message',
  component: Message,
  render: (args, { globals }) => <Message {...args} locale={globals.locale as Locale} />,
} satisfies Meta<typeof Message>;
export default meta;
type Story = StoryObj<typeof meta>;

export const LeftAndRight: Story = { args: { css: 'physical' } };

export const StartAndEnd: Story = {
  args: { css: 'logical' },
  play: async ({ canvasElement }) => {
    const { css, icon, overflow, position } = compareDirections(canvasElement);
    await expect([...css, ...icon, ...overflow, ...position]).toEqual([]);
  },
};
