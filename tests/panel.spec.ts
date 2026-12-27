import { expect, test } from '@grafana/plugin-e2e';

test('the panel draws itself without a data source', async ({ panelEditPage, page }) => {
  await panelEditPage.setVisualization('Hijri Calendar');
  await expect(page.getByTestId('hijri-today')).toContainText(/\d{4} AH/);
});

test('the options change the panel', async ({ gotoPanelEditPage, readProvisionedDashboard, page }) => {
  const dashboard = await readProvisionedDashboard({ fileName: 'hijri.json' });
  const edit = await gotoPanelEditPage({ dashboard, id: '1' });
  const options = edit.getCustomOptions('Hijri Calendar');
  await options.getRadioGroup('Show').check('Month');
  await expect(page.getByTestId('hijri-month')).toBeVisible();
  await options.getSelect('Language').selectOption('العربية');
  await expect(page.getByTestId('hijri-month')).toHaveAttribute('dir', 'rtl');
});

test('both sample dashboards are drawn', async ({ gotoDashboardPage, readProvisionedDashboard, page }) => {
  await gotoDashboardPage(await readProvisionedDashboard({ fileName: 'hijri-ar.json' }));
  await expect(page.getByTestId('hijri-countdown')).toContainText('رمضان');
  await gotoDashboardPage(await readProvisionedDashboard({ fileName: 'hijri.json' }));
  await expect(page.getByTestId('hijri-countdown').first()).toContainText('Ramadan');
});
