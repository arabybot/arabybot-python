import { chromium } from '@playwright/test';
const out = process.argv[2], base = 'http://localhost:3000', b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const shot = async (name, wait = 2500) => { await p.waitForTimeout(wait); await p.screenshot({ path: `${out}/${name}.png` }); };
try {
  await p.goto(`${base}/d/domains-and-certificates?kiosk`); await p.waitForTimeout(30000);
  await p.goto(`${base}/d/domains-and-certificates?kiosk`); await p.getByText('expired.x1.test-certs.letsencrypt.org').first().waitFor({ timeout: 40000 }); await shot('dashboard');
  await p.goto(`${base}/d/domains-and-certificates?kiosk&theme=light`); await p.getByText('expired.x1.test-certs.letsencrypt.org').first().waitFor({ timeout: 40000 }); await shot('dashboard-light');
  await p.goto(`${base}/d/domains-and-certificates?editPanel=3`); await shot('query', 7000);
  await p.goto(`${base}/connections/datasources/edit/domain-expiry`); await shot('settings', 4000);
  await p.getByRole('button', { name: /Save & test|Test/ }).first().click().catch(() => {}); await shot('settings-tested', 5000);
  await p.goto(`${base}/connections/datasources/edit/domain-expiry/dashboards`); await shot('dashboards-tab', 4000);
  await p.goto(`${base}/alerting/list`); await shot('alerts', 6000);
  await p.goto(`${base}/plugins/arabyhost-domainexpiry-datasource`); await shot('plugin', 5000);
} catch (e) { console.log(String(e).slice(0, 600)); await p.screenshot({ path: `${out}/stuck.png` }); }
await b.close();
