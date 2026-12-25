import {defineConfig, devices} from '@playwright/test';

export default defineConfig({
	testDir: 'test',
	fullyParallel: true,
	reporter: 'list',
	use: {baseURL: 'http://127.0.0.1:4173', viewport: {width: 1000, height: 640}},
	webServer: {command: 'python3 -m http.server 4173 --bind 127.0.0.1', port: 4173, reuseExistingServer: true},
	projects: [
		{name: 'chromium', use: {...devices['Desktop Chrome'], viewport: {width: 1000, height: 640}}},
		{name: 'firefox', use: {...devices['Desktop Firefox'], viewport: {width: 1000, height: 640}}},
		{name: 'webkit', use: {...devices['Desktop Safari'], viewport: {width: 1000, height: 640}}}
	]
});
