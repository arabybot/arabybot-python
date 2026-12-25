import {defineConfig, devices} from "@playwright/test";

const view = {width: 900, height: 720};
export default defineConfig({
  testDir: "test",
  testMatch: "*.spec.mjs",
  fullyParallel: true,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {baseURL: "http://127.0.0.1:4174", viewport: view},
  webServer: {command: "python3 -m http.server 4174 --bind 127.0.0.1", port: 4174, reuseExistingServer: true},
  projects: [
    {name: "chromium", use: {...devices["Desktop Chrome"], viewport: view}},
    {name: "firefox", use: {...devices["Desktop Firefox"], viewport: view}},
    {name: "webkit", use: {...devices["Desktop Safari"], viewport: view}},
  ],
});
