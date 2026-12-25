import {expect, test} from '@playwright/test';

const place = (url) => {
	const text = new URL(url).searchParams.get('text');
	const [lat, lng] = decodeURIComponent(text.match(/query=(\S+)/)[1]).split(',').map(Number);
	return {text, lat, lng};
};

for (const v of ['1', '2']) {
	for (const build of ['module', 'script']) {
		test.describe(`Leaflet ${v}, ${build}`, () => {
			const open = async (page, options = {}) => {
				await page.goto(`/test/page.html?v=${v}&build=${build}&options=${encodeURIComponent(JSON.stringify(options))}`);
				await page.waitForFunction(() => window.ready);
				expect(await page.evaluate(() => window.version)).toMatch(new RegExp(`^${v}\\.`));
			};

			test('the link holds the place under the tip of the pin', async ({page}) => {
				await open(page);
				const link = page.getByRole('link', {name: 'Send on WhatsApp'});
				await expect(link).toHaveAttribute('href', /^https:\/\/wa\.me\/201001234567\?text=/);
				const {text, lat, lng} = place(await link.getAttribute('href'));
				expect(text).toBe('This is the place: https://www.google.com/maps/search/?api=1&query=30.0444%2C31.2357');

				const box = await page.locator('.leaflet-whatsapp-location-pin').boundingBox();
				const tip = await page.evaluate(([x, y]) => window.map.containerPointToLatLng([x, y]), [box.x + box.width / 2, box.y + box.height]);
				expect(Math.abs(tip.lat - lat)).toBeLessThan(0.00003);
				expect(Math.abs(tip.lng - lng)).toBeLessThan(0.00003);
			});

			test('moving the map by hand and with the keyboard changes the place', async ({page}) => {
				await open(page);
				const link = page.getByRole('link', {name: 'Send on WhatsApp'});
				const first = place(await link.getAttribute('href'));
				await page.mouse.move(600, 200);
				await page.mouse.down();
				await page.mouse.move(500, 200, {steps: 6});
				await page.mouse.up();
				await expect.poll(async () => place(await link.getAttribute('href')).lng).toBeGreaterThan(first.lng);

				const second = place(await link.getAttribute('href'));
				await page.locator('#map').focus();
				await page.keyboard.press('ArrowUp');
				await expect.poll(async () => place(await link.getAttribute('href')).lat).toBeGreaterThan(second.lat);
			});

			test('nothing can be sent while the map is far away', async ({page}) => {
				await open(page);
				const link = page.getByRole('link', {name: 'Send on WhatsApp'});
				await page.evaluate(() => window.map.setZoom(8));
				await expect(link).toHaveAttribute('aria-disabled', 'true');
				await expect(link).not.toHaveAttribute('href', /./);
				await expect(page.getByRole('status')).toHaveText('Zoom in more, so that the place is exact');
				expect(await page.evaluate(() => window.control.getUrl())).toBeNull();
				await page.evaluate(() => window.map.setZoom(17));
				await expect(link).toHaveAttribute('href', /wa\.me/);
			});

			test('the site hears about the place that was sent', async ({page, context}) => {
				await context.route('https://wa.me/**', (route) => route.fulfill({contentType: 'text/html', body: 'chat'}));
				await open(page, {message: 'Order 1042, {lat} {lng}: {link}', placeLink: 'osm'});
				const popup = page.waitForEvent('popup');
				await page.getByRole('link', {name: 'Send on WhatsApp'}).click();
				expect((await popup).url()).toMatch(/^https:\/\/wa\.me\/201001234567/);
				const sent = await page.evaluate(() => window.sent);
				expect(sent).toHaveLength(1);
				expect(new URL(sent[0].url).searchParams.get('text')).toBe('Order 1042, 30.0444 31.2357: https://www.openstreetmap.org/?mlat=30.0444&mlon=31.2357#map=16/30.0444/31.2357');
			});

			test('Arabic: right to left, and the location button moves the pin', async ({page, context, browserName}) => {
				await context.grantPermissions(['geolocation']);
				await context.setGeolocation({latitude: 24.7136, longitude: 46.6753});
				await open(page, {language: 'ar'});
				await expect(page.locator('.leaflet-whatsapp-location')).toHaveAttribute('dir', 'rtl');
				await page.getByRole('button', {name: 'موقعي الآن'}).click();
				const link = page.getByRole('link', {name: 'أرسل على واتساب'});
				await expect.poll(async () => place(await link.getAttribute('href')).lat, {message: browserName}).toBeCloseTo(24.7136, 3);
				expect(place(await link.getAttribute('href')).text).toMatch(/^هذا هو المكان: https/);
			});

			test('it leaves nothing behind, and other controls keep their own settings', async ({page}) => {
				await open(page);
				await page.evaluate(() => window.control.remove());
				await expect(page.locator('.leaflet-whatsapp-location, .leaflet-whatsapp-location-pin')).toHaveCount(0);
				await page.evaluate(() => window.map.setZoom(5));
				await expect(page.locator('.leaflet-control-zoom')).toBeVisible();
				expect(await page.evaluate(() => window.map.zoomControl.options.phone)).toBeUndefined();
			});

			test('a number without its country code is refused with the reason', async ({page}) => {
				const errors = [];
				page.on('pageerror', (e) => errors.push(e.message));
				await page.goto(`/test/page.html?v=${v}&build=${build}&options=${encodeURIComponent('{"phone":"01001234567"}')}`);
				await expect.poll(() => errors.join()).toContain('Write it with the country code');
			});
		});
	}
}
