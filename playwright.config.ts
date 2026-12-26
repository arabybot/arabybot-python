import { defineConfig } from '@playwright/test';

const url = process.env.STORYBOOK_URL ?? 'http://localhost:6007';

export default defineConfig({
  testDir: 'test',
  testMatch: '*.spec.ts',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: url, viewport: { width: 1280, height: 860 } },
  webServer: {
    command: 'npx vite preview --outDir storybook-static --port 6007 --strictPort',
    url,
    reuseExistingServer: true,
  },
});
