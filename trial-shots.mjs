import { chromium } from '@playwright/test';
const out = process.argv[2], base = 'http://localhost:3000', b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2, timezoneId: 'Africa/Cairo' });
const shot = async (name, wait = 2500) => { await p.waitForTimeout(wait); await p.screenshot({ path: `${out}/${name}.png` }); };
try {
  await p.goto(`${base}/d/hijri-calendar?kiosk`); await p.getByTestId('hijri-month').waitFor({ timeout: 40000 }); await shot('dashboard');
  await p.setViewportSize({ width: 1440, height: 1010 }); await shot('dashboard-tall'); await p.setViewportSize({ width: 1440, height: 810 });
  await p.goto(`${base}/d/hijri-calendar-ar?kiosk`); await p.getByTestId('hijri-month').waitFor({ timeout: 40000 }); await shot('arabic');
  await p.goto(`${base}/d/hijri-calendar?kiosk&theme=light`); await p.getByTestId('hijri-month').waitFor({ timeout: 40000 }); await shot('dashboard-light');
  await p.goto(`${base}/d/hijri-calendar?editPanel=1`); await shot('options', 7000);
  await p.goto(`${base}/d/hijri-calendar?editPanel=3`); await shot('options-month', 7000);
  await p.setViewportSize({ width: 420, height: 900 }); await p.goto(`${base}/d/hijri-calendar?kiosk`); await p.getByTestId('hijri-month').waitFor({ timeout: 40000 }); await shot('phone');
} catch (e) { console.log(String(e).slice(0, 600)); await p.screenshot({ path: `${out}/stuck.png` }); }
await b.close();
