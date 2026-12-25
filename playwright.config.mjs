import {defineConfig, devices} from '@playwright/test';

const viewport = {width: 1000, height: 640};

export default defineConfig({
	testDir: 'test',
	fullyParallel: true,
	timeout: 60000,
	expect: {timeout: 15000},
	reporter: process.env.CI ? [['list'], ['github']] : 'list',
	use: {baseURL: 'http://127.0.0.1:4173'},
	webServer: {command: 'python3 test/serve.py', port: 4173, reuseExistingServer: true},
	projects: [
		// MapLibre needs WebGL, and the machines that run these tests have no graphics card.
		{name: 'chromium', use: {...devices['Desktop Chrome'], viewport, launchOptions: {args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']}}},
		{name: 'firefox', use: {...devices['Desktop Firefox'], viewport, launchOptions: {firefoxUserPrefs: {'webgl.force-enabled': true}}}},
		{name: 'webkit', use: {...devices['Desktop Safari'], viewport}}
	]
});
