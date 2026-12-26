import { createRequire } from 'node:module';
const { chromium, firefox, webkit } = createRequire(process.cwd() + '/')('@playwright/test');
const require0 = await import('node:fs');
const out = process.argv[2];
const base = 'http://localhost:6007';
const b = await chromium.launch();
for (const theme of ['light', 'dark']) {
  const page = await b.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1.5 });
  const go = async (id, name, act, q = '') => {
    await page.goto(`${base}/?theme=${theme}&path=/story/${id}&addonPanel=storybook-addon-arabic-text/panel${q}`);
    await page.waitForTimeout(2500);
    if (act) await act(page);
    await page.screenshot({ path: `${out}/${name}-${theme}.png` });
  };
  await go('example-order-card--translated-only', 'card', null);
  await go('example-order-card--translated-only', 'card-open', async (p) => {
    for (const r of ['direction', 'punctuation']) await p.locator(`[data-rule="${r}"] button`).first().click();
    await p.locator('[data-rule="punctuation"]').scrollIntoViewIfNeeded();
    await p.waitForTimeout(400);
  });
  await go('example-order-card--made-for-arabic', 'good', null);
  await go('rules--cut-text', 'cut', null);
  if (theme === 'light') {
    await go('example-order-card--translated-only', 'menu', async (p) => {
      await p.frameLocator('#storybook-preview-iframe').locator('h3').click({ force: true });
      await p.waitForTimeout(500);
      await p.screenshot({ path: `${out}/menu0-light.png` });
      await p.frameLocator('#storybook-preview-iframe').locator('#storybook-highlights-menu').getByText(/^<h3/).click({ timeout: 4000 }).catch((e) => console.log(String(e).slice(0, 200)));
      await p.waitForTimeout(500);
      require0.writeFileSync(`${out}/menu.html`, await p.frameLocator('#storybook-preview-iframe').locator('#storybook-highlights-menu').innerHTML());
    });
    await go('rules--nothing-wrong', 'nothing', null);
    await go('rules--whole-page', 'page', null);
  }
  await page.setViewportSize({ width: 1440, height: 720 });
  await page.goto(`${base}/?theme=${theme}&path=/story/example-order-card--translated-only&addonPanel=storybook-addon-arabic-text/panel`);
  await page.waitForTimeout(1500);
  await page.keyboard.press('Alt+D');
  for (const r of ['direction', 'punctuation']) await page.locator(`[data-rule="${r}"] button`).first().click();
  await page.mouse.move(700, 600);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/right-${theme}.png` });
  await page.close();
}
await b.close();

// What each browser does with letter-spacing on joined letters.
const html = `<style>@font-face{font-family:P;src:url(${base}/x)}p{font:40px 'Noto Sans Arabic','DejaVu Sans',sans-serif;margin:8px;display:table}</style><p id=a>المنتجات</p><p id=b style="letter-spacing:6px">المنتجات</p><p id=c>Products</p><p id=d style="letter-spacing:6px">Products</p>`;
for (const [name, type] of Object.entries({ chromium, firefox, webkit })) {
  try {
    const b = await type.launch();
    const p = await b.newPage({ viewport: { width: 500, height: 320 }, deviceScaleFactor: 2 });
    await p.setContent(html);
    const w = await p.evaluate(() => ['a', 'b', 'c', 'd'].map((i) => Math.round(document.getElementById(i).getBoundingClientRect().width)));
    console.log(name, b.version(), 'Arabic', w[0], '->', w[1], 'Latin', w[2], '->', w[3]);
    await p.screenshot({ path: `${out}/spacing-${name}.png` });
    await b.close();
  } catch (e) {
    console.log(name, String(e).slice(0, 300));
  }
}
