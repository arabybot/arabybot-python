import { defineMain } from '@storybook/react-vite/node';

export default defineMain({
  framework: '@storybook/react-vite',
  stories: ['../stories/*.stories.tsx'],
  // In your own Storybook this is just 'storybook-addon-arabic-text'.
  addons: ['@storybook/addon-docs', import.meta.resolve('./local-preset.ts')],
});
