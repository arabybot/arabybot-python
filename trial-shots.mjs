import { createRequire } from 'node:module';
const { chromium } = createRequire(process.cwd() + '/')('@playwright/test');
const out = process.argv[2];
const b = await chromium.launch();
for (const theme of ['light', 'dark']) {
  const page = await b.newPage({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 1.5 });
  const go = async (id, name, act, q = '') => {
    await page.goto(`http://localhost:6007/?theme=${theme}&path=/story/${id}&addonPanel=storybook-addon-rtl-side-by-side/panel${q}`);
    await page.waitForTimeout(3000);
    if (act) await act(page).catch((e) => console.log(name, String(e).slice(0, 300)));
    await page.screenshot({ path: `${out}/${name}-${theme}.png` });
  };
  await go('example-message--left-and-right', 'message', null);
  await go('example-message--left-and-right', 'message-row', async (p) => {
    await p.locator('[data-kind="css"] button').filter({ hasText: 'blockquote' }).first().click();
    await p.waitForTimeout(400);
  });
  if (theme === 'light') {
    await go('example-message--start-and-end', 'good', null);
    await go('checks--css', 'css', null);
    await go('checks--icons', 'icons', null);
    await go('checks--overflow', 'overflow', null);
    await go('checks--nothing-wrong', 'nothing', null);
    await go('example-message--left-and-right', 'mobile', null, '&globals=viewport.value:mobile1');
  }
  await page.setViewportSize({ width: 1440, height: 860 });
  await go('example-message--left-and-right', 'panel', async (p) => {
    // A lower preview and a higher panel, for the readme.
    const bar = p.getByRole('separator').last();
    const box = await bar.boundingBox().catch(() => null);
    console.log('separator', JSON.stringify(box));
    if (box) { await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.mouse.move(box.x + box.width / 2, 330, { steps: 8 }); await p.mouse.up(); }
    await p.locator('[data-kind="css"] button').filter({ hasText: '.unread' }).first().click();
    await p.mouse.move(700, 250);
    await p.waitForTimeout(5000);
  });
  await page.close();
}
await b.close();
