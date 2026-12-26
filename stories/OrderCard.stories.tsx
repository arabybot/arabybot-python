import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { checkArabicText } from '../dist/index.js';
import { OrderCard } from './OrderCard.tsx';

const meta = { title: 'Example/Order card', component: OrderCard } satisfies Meta<typeof OrderCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const TranslatedOnly: Story = { args: { variant: 'translated' } };

export const MadeForArabic: Story = {
  args: { variant: 'arabic' },
  play: async ({ canvasElement }) => {
    await expect(await checkArabicText(canvasElement)).toEqual([]);
  },
};
