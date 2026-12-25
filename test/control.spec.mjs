import {expect, test} from '@playwright/test';

const place = url => {
	const text = new URL(url).searchParams.get('text');
	const [lat, lng] = decodeURIComponent(text.match(/query=(\S+)/)[1]).split(',').map(Number);
	return {text, lat, lng};
};
/** Where the tip of the pin stands on the map. */
const tip = async page => {
	const box = await page.locator('.whatsapp-location-pin').boundingBox();
	return page.evaluate(([x, y]) => window.map.unproject([x, y]).wrap(), [box.x + box.width / 2, box.y + box.height]);
};
const isAt = (a, b) => {
	expect(Math.abs(a.lat - b.lat)).toBeLessThan(0.00003);
	expect(Math.abs(a.lng - b.lng)).toBeLessThan(0.00003);
};

for (const v of ['5', '6']) {
	test.describe(`MapLibre GL JS ${v}`, () => {
		const open = async (page, options = {}) => {
			await page.goto(`/test/page.html?v=${v}&options=${encodeURIComponent(JSON.stringify(options))}`);
			await page.waitForFunction(() => window.ready);
			expect(await page.evaluate(() => window.version)).toMatch(new RegExp(`^${v}\\.`));
		};
		const button = page => page.getByRole('link', {name: 'Send on WhatsApp'});
		const now = async page => place(await button(page).getAttribute('href'));

		test('the link holds the place under the tip of the pin', async ({page}) => {
			await open(page);
			await expect(button(page)).toHaveAttribute('href', /^https:\/\/wa\.me\/201001234567\?text=/);
			expect((await now(page)).text).toBe('This is the place: https://www.google.com/maps/search/?api=1&query=30.0444%2C31.2357');
			isAt(await tip(page), await now(page));
		});

		test('it stays exact when the map is turned, tilted, padded or made smaller', async ({page}) => {
			await open(page);
			await page.evaluate(() => window.map.jumpTo({center: [46.6753, 24.7136], bearing: 40, pitch: 45, padding: {left: 300, top: 80}}));
			await expect.poll(async () => (await now(page)).lat).toBeCloseTo(24.7136, 4);
			isAt(await tip(page), await now(page));
			await page.setViewportSize({width: 700, height: 500});
			await expect.poll(async () => page.evaluate(() => window.map.getContainer().clientWidth)).toBe(700);
			await expect.poll(async () => Math.abs((await tip(page)).lng - (await now(page)).lng)).toBeLessThan(0.00003);
		});

		test('moving the map by hand and with the keyboard changes the place', async ({page}) => {
			await open(page);
			const first = await now(page);
			await page.mouse.move(600, 200);
			await page.mouse.down();
			await page.mouse.move(500, 200, {steps: 6});
			await page.waitForTimeout(250);
			await page.mouse.up();
			await expect.poll(async () => (await now(page)).lng).toBeGreaterThan(first.lng);

			const second = await now(page);
			await page.locator('.maplibregl-canvas').focus();
			await page.keyboard.press('ArrowUp');
			await expect.poll(async () => (await now(page)).lat).toBeGreaterThan(second.lat);
		});

		test('nothing can be sent while the map is far away', async ({page}) => {
			await open(page);
			await page.evaluate(() => window.map.setZoom(8));
			await expect(button(page)).toHaveAttribute('aria-disabled', 'true');
			await expect(button(page)).not.toHaveAttribute('href', /./);
			await expect(page.getByRole('status')).toHaveText('Zoom in more, so that the place is exact');
			expect(await page.evaluate(() => window.control.getUrl())).toBeNull();
			await page.evaluate(() => window.map.setZoom(16));
			await expect(button(page)).toHaveAttribute('href', /wa\.me/);
		});

		test('the site hears about the place that was sent', async ({page, context}) => {
			await context.route('https://wa.me/**', route => route.fulfill({contentType: 'text/html', body: 'chat'}));
			await open(page, {message: 'Order 1042, {lat} {lng}: {link}', placeLink: 'osm'});
			const popup = page.waitForEvent('popup');
			await button(page).click();
			expect((await popup).url()).toMatch(/^https:\/\/wa\.me\/201001234567/);
			const sent = await page.evaluate(() => window.sent);
			expect(sent).toHaveLength(1);
			// MapLibre's zoom 15 is zoom 16 on openstreetmap.org.
			expect(new URL(sent[0].url).searchParams.get('text')).toBe('Order 1042, 30.0444 31.2357: https://www.openstreetmap.org/?mlat=30.0444&mlon=31.2357#map=16/30.0444/31.2357');
		});

		test('a map dragged around the world still gives a real longitude', async ({page}) => {
			await open(page);
			await page.evaluate(() => window.map.setRenderWorldCopies(true).jumpTo({center: [391.2357, 30.0444]}));
			await expect.poll(async () => (await now(page)).lng).toBeCloseTo(31.2357, 4);
		});

		test('Arabic: right to left, and the location button moves the map', async ({page, context, browserName}) => {
			await context.grantPermissions(['geolocation']);
			await context.setGeolocation({latitude: 24.7136, longitude: 46.6753});
			await open(page, {language: 'ar'});
			await expect(page.locator('.whatsapp-location')).toHaveAttribute('dir', 'rtl');
			await page.getByRole('button', {name: 'موقعي الآن'}).click();
			const link = page.getByRole('link', {name: 'أرسل على واتساب'});
			await expect.poll(async () => place(await link.getAttribute('href')).lat, {message: browserName}).toBeCloseTo(24.7136, 3);
			expect(place(await link.getAttribute('href')).text).toMatch(/^هذا هو المكان: https/);
		});

		test('the names on the map turn Arabic, and road numbers stay', async ({page}) => {
			await open(page);
			const fields = await page.evaluate(() => {
				window.setLabelLanguage(window.map, 'ar');
				return ['towns', 'old', 'shields'].map(id => window.map.getLayoutProperty(id, 'text-field'));
			});
			const arabic = ['coalesce', ['get', 'name:ar'], ['get', 'name_ar'], ['get', 'name']];
			expect(fields).toEqual([arabic, arabic, ['get', 'ref']]);
		});

		test('the names turn Arabic at every moment of loading', async ({page}) => {
			await open(page);
			const seen = await page.evaluate(async () => {
				const Map = window.map.constructor;
				const style = {
					version: 8,
					glyphs: `${location.origin}/none/{fontstack}/{range}.pbf`,
					sources: {slow: {type: 'vector', tiles: [`${location.origin}/slow/{z}/{x}/{y}.pbf`], maxzoom: 14}},
					layers: [{id: 'names', type: 'symbol', source: 'slow', 'source-layer': 'place', layout: {'text-field': ['get', 'name'], 'text-font': ['none']}}]
				};
				const results = {};
				for (const moment of ['before', 'inside', 'after']) {
					const box = document.body.appendChild(Object.assign(document.createElement('div'), {style: 'width:300px;height:200px'}));
					const map = new Map({container: box, style, center: [31.2357, 30.0444], zoom: 12});
					map.on('error', () => {});
					if (moment === 'before') { window.setLabelLanguage(map, 'ar'); }
					await new Promise(done => map.once('style.load', () => {
						if (moment === 'inside') { window.setLabelLanguage(map, 'ar'); }
						done();
					}));
					if (moment === 'after') { window.setLabelLanguage(map, 'ar'); }
					await new Promise(done => setTimeout(done, 50));
					results[moment] = JSON.stringify(map.getLayoutProperty('names', 'text-field')).includes('name:ar');
					map.remove();
					box.remove();
				}
				return results;
			});
			expect(seen).toEqual({before: true, inside: true, after: true});
		});

		test('it leaves nothing behind', async ({page}) => {
			await open(page);
			await page.evaluate(() => window.map.removeControl(window.control));
			await expect(page.locator('.whatsapp-location, .whatsapp-location-pin')).toHaveCount(0);
			await page.evaluate(() => window.map.jumpTo({center: [0, 0], zoom: 3}));
			await page.evaluate(() => window.map.addControl(window.control, 'top-right'));
			await expect(page.locator('.maplibregl-ctrl-top-right .whatsapp-location')).toBeVisible();
		});

		test('a number without its country code is refused with the reason', async ({page}) => {
			const errors = [];
			page.on('pageerror', e => errors.push(e.message));
			await page.goto(`/test/page.html?v=${v}&options=${encodeURIComponent('{"phone":"01001234567"}')}`);
			await expect.poll(() => errors.join()).toContain('Write it with the country code');
		});
	});
}
