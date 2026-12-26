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
    await page.setViewportSize({ width: 1500, height: 760 });
    await go('example-message--left-and-right', 'right', async (p) => { await p.keyboard.press('Alt+D'); await p.waitForTimeout(1200); });
  }
  await page.close();
}
await b.close();
