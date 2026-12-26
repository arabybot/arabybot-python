import { defineConfig, type Options } from 'tsup';

const common: Options = {
  format: 'esm',
  platform: 'browser',
  target: 'esnext',
  treeshake: true,
  dts: true,
  // Storybook brings these itself, so they are neither bundled nor dependencies.
  external: ['react', 'react-dom', '@storybook/icons', /^storybook\//],
};

export default defineConfig([
  { ...common, entry: ['src/index.ts', 'src/preview.ts'] },
  { ...common, entry: ['src/manager.tsx'], dts: false },
]);
