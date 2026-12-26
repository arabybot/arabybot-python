import { createRequire } from 'node:module';
const { chromium } = createRequire(process.cwd() + '/')('@playwright/test');
const A = 'storybook-addon-rtl-side-by-side';
const b = await chromium.launch();
for (let i = 0; i < 40; i++) {
  const page = await (await b.newContext()).newPage();
  const log = [];
  page.on('console', (m) => /DBG|Ignored/.test(m.text()) && log.push(m.text().slice(0, 700)));
  await page.addInitScript(() => {
    if (window.top !== window) return;
    window.addEventListener('message', (e) => {
      const frames = [...document.querySelectorAll('iframe')];
      const f = frames.find((x) => x.contentWindow === e.source);
      if (f?.hasAttribute('data-is-storybook') || f?.hasAttribute('data-is-storybook-thumbnail')) return;
      const text = typeof e.data === 'string' ? e.data : JSON.stringify(e.data);
      console.log('DBG', JSON.stringify({ t: Math.round(performance.now()), nul: e.source === null, self: e.source === window, origin: e.origin, type: typeof e.data, frames: frames.map((x) => x.outerHTML.slice(0, 260)), text: text?.slice(0, 160) }));
    }, true);
  });
  await page.goto(`http://localhost:6007/?path=/story/example-message--left-and-right&addonPanel=${A}/panel`);
  await page.frameLocator(`iframe[data-addon="${A}"]`).getByText('سلمى عادل').waitFor();
  await page.locator('[data-item-id="example-message--start-and-end"]').click();
  await page.frameLocator(`iframe[data-addon="${A}"]`).locator('.message.logical').waitFor();
  await page.waitForTimeout(300);
  if (log.length) console.log(i, log.join('\n   '));
  await page.close();
}
await b.close();
