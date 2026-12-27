import { expect, test } from '@grafana/plugin-e2e';

const type = 'arabyhost-domainexpiry-datasource';

test('the settings are saved and tested', async ({ createDataSourceConfigPage, page }) => {
  const config = await createDataSourceConfigPage({ type });
  await page.getByLabel('Names to watch').fill('arabyhost.com');
  await expect(config.saveAndTest()).toBeOK();
  await expect(config).toHaveAlert('success', { hasText: /arabyhost\.com ends on \d+ \w+ \d{4}/ });
});

test('a wrong name in the settings is reported', async ({ createDataSourceConfigPage, page }) => {
  const config = await createDataSourceConfigPage({ type });
  await page.getByLabel('Names to watch').fill('not a name');
  await expect(config.saveAndTest()).not.toBeOK();
  await expect(config).toHaveAlert('error', { hasText: 'is not a domain name' });
});

test('a table shows the domain and the certificate', async ({ panelEditPage, page }) => {
  await panelEditPage.datasource.set('Domain Expiry');
  await panelEditPage.setVisualization('Table');
  const names = page.getByPlaceholder(/the list in the settings/);
  await names.fill('www.arabyhost.com, example.com');
  await names.blur();
  await expect(panelEditPage.panel.fieldNames).toContainText(['Name', 'Check', 'Ends', 'Days left', 'State']);
  await expect(panelEditPage.panel.data).toContainText(['arabyhost.com', 'Domain', 'OK', 'Certificate', 'OK']);
});

test('the sample dashboard has no errors', async ({ gotoDashboardPage, readProvisionedDashboard, page }) => {
  const dashboard = await readProvisionedDashboard({ fileName: 'domains.json' });
  await gotoDashboardPage(dashboard);
  await expect(page.getByText('All dates')).toBeVisible();
  await expect(page.getByText('expired.x1.test-certs.letsencrypt.org').first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByLabel('Panel status error')).toHaveCount(0);
});
