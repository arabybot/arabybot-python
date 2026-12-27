import { chromium } from '@playwright/test';
const out = process.argv[2], base = 'http://localhost:3000', b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 910 }, deviceScaleFactor: 2, timezoneId: 'Africa/Cairo' });
const shot = async (name, wait = 2500, height) => { await p.waitForTimeout(wait); await p.screenshot({ path: `${out}/${name}.png`, ...(height ? { clip: { x: 0, y: 0, width: p.viewportSize().width, height } } : {}) }); };
const month = () => p.getByTestId('hijri-month').first().waitFor({ timeout: 40000 });
try {
  await p.goto(`${base}/d/hijri-calendar?kiosk`); await month(); await shot('dashboard', 2500, 858);
  await p.goto(`${base}/d/hijri-calendar-ar?kiosk`); await month(); await shot('arabic', 2500, 632);
  await p.goto(`${base}/d/hijri-calendar?kiosk&theme=light`); await month(); await shot('dashboard-light', 2500, 858);
  await p.setViewportSize({ width: 1440, height: 810 });
  await p.goto(`${base}/d/hijri-calendar?editPanel=1`); await shot('options', 7000);
  await p.goto(`${base}/d/hijri-calendar?editPanel=3`); await shot('options-month', 7000);
  await p.setViewportSize({ width: 360, height: 1700 }); await p.goto(`${base}/d/hijri-calendar?kiosk`); await month(); await shot('phone');
} catch (e) { console.log(String(e).slice(0, 600)); await p.screenshot({ path: `${out}/stuck.png` }); }
await b.close();
