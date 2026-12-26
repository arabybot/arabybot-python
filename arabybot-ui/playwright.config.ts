import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  fullyParallel: true,
  reporter: "list",
  use: { baseURL: "http://localhost:4173" },
  webServer: {
    command: "node scripts/serve.mjs",
    url: "http://localhost:4173/ui/",
    reuseExistingServer: true,
  },
})
