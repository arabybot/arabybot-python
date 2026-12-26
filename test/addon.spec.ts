import { expect, test, type Page } from '@playwright/test';

const ADDON = 'storybook-addon-rtl-side-by-side';

const openStory = (page: Page, id: string, query = '') => page.goto(`/?path=/story/${id}&addonPanel=${ADDON}/panel${query}`);
const first = (page: Page) => page.frameLocator('#storybook-preview-iframe');
const second = (page: Page) => page.frameLocator(`iframe[data-addon="${ADDON}"]`);
const rows = async (page: Page, kind: string) => {
  await expect(page.locator('[data-kind]').or(page.getByText('Everything mirrors')).first()).toBeVisible();
  return (await page.locator(`[data-kind="${kind}"] li`).allInnerTexts()).map((text) => text.replace(/\s+/g, ' '));
};

test('both directions are shown, the second with the globals of the parameters', async ({ page }) => {
  await openStory(page, 'example-message--left-and-right');
  await expect(first(page).getByText('Salma Adel')).toBeVisible();
  await expect(second(page).getByText('سلمى عادل')).toBeVisible();
  await expect(first(page).locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(second(page).locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByText('Left to right', { exact: true })).toBeVisible();
  await expect(page.getByText('Right to left', { exact: true }).first()).toBeVisible();
});

test('the example made with left and right', async ({ page }) => {
  await openStory(page, 'example-message--left-and-right');
  const css = await rows(page, 'css');
  expect(css.join('\n')).toMatch(/margin-right: 14px; margin-inline-end: 14px; \.message\.physical \.avatar/);
  expect(css.join('\n')).toMatch(/border-left: 3px solid .*border-inline-start: 3px solid .* \.message\.physical blockquote/);
  expect(css.join('\n')).toMatch(/left: 12px; inset-inline-start: 12px; \.message\.physical \.unread/);
  expect(css.join('\n')).toMatch(/margin-left: auto; margin-inline-start: auto; \.message\.physical time/);
  expect(css).toHaveLength(7);
  const icons = await rows(page, 'icon');
  expect(icons).toHaveLength(2);
  expect(icons[0]).toContain('named “icon-reply”');
  expect(icons[1]).toContain('drawn as an arrow');
  expect(await rows(page, 'overflow')).toEqual([]);
  expect(await rows(page, 'position')).toEqual([]);
});

test('the example made with start and end mirrors, and its play function says the same', async ({ page }) => {
  await openStory(page, 'example-message--start-and-end');
  await expect(page.getByText('Everything mirrors')).toBeVisible();
  await expect(first(page).locator('.sb-errordisplay')).toBeHidden();
  await expect(first(page).locator('html')).toHaveAttribute('dir', 'ltr');
});

test('every kind of one-sided CSS is found, with what to write instead', async ({ page }) => {
  await openStory(page, 'checks--css');
  const css = (await rows(page, 'css')).join('\n');
  for (const line of [
    'margin-left: 0px; margin-right: 12px; margin-inline: 0px 12px; .t-margin',
    'padding-left: 24px; padding-inline-start: 24px; .t-padding',
    'border-left: 4px solid rgb(29, 79, 145); border-inline-start: 4px solid rgb(29, 79, 145); .t-border',
    'border-top-left-radius: 12px; border-start-start-radius: 12px; .t-radius',
    'border-bottom-left-radius: 12px; border-end-start-radius: 12px; .t-radius',
    'right: 8px; inset-inline-end: 8px; .t-place .chip',
    'text-align: right; text-align: end; .t-align',
    'float: right; float: inline-end; .t-float',
    'justify-content: left; justify-content: start; .t-justify',
    'margin-right: 6px; margin-inline-end: 6px; .t-before::before',
    'padding-left: 20px; padding-inline-start: 20px; .t-hover:hover',
    'margin-left: 7px; margin-inline-start: 7px; :is(.t-nested) .chip',
    'padding-right: 33px; padding-inline-end: 33px; .t-nested',
    'background-position-x: right 10px;',
    'margin-left: 0.5rem; class ms-2 .ml-2',
    'text-align: left; class md:text-start .md\\:text-left',
    'margin-left: 30px; margin-inline-start: 30px; style of div',
    ' in Checks.css',
  ]) {
    expect(css).toContain(line);
  }
  expect(css).not.toContain('99px');
  expect(await rows(page, 'css')).toHaveLength(17);
  expect(await rows(page, 'icon')).toEqual([]);
});

test('icons that point along the text', async ({ page }) => {
  await openStory(page, 'checks--icons');
  const icons = await rows(page, 'icon');
  expect(icons).toHaveLength(5);
  expect(icons.join('\n')).toContain('named “lucide lucide-arrow-left”');
  expect(icons.join('\n')).toContain('in a button named “Next page”');
  expect(icons.filter((i) => i.includes('drawn as an arrow'))).toHaveLength(2);
  expect(icons.join('\n')).toContain('the character → in its text');
});

test('content that is too wide', async ({ page }) => {
  await openStory(page, 'checks--overflow');
  const overflow = (await rows(page, 'overflow')).join('\n');
  expect(overflow).toMatch(/div\.box\.w-long its text is \d+px wider than its box/);
  expect(overflow).toMatch(/div\.w-wide the page scrolls sideways in both directions, by \d+px/);
  expect(overflow).toMatch(/span\.chip \d+px are lost past the right edge, right to left/);
  expect(overflow).not.toContain('w-badge its text');
});

test('what stays although no rule names a side', async ({ page }) => {
  await openStory(page, 'checks--position');
  const position = await rows(page, 'position');
  expect(position).toHaveLength(1);
  expect(position[0]).toMatch(/div\.chip\.p-shift .*moved.* by a transform/);
});

test('what mirrors is left alone', async ({ page }) => {
  await openStory(page, 'checks--nothing-wrong');
  for (const kind of ['css', 'icon', 'overflow', 'position']) expect(await rows(page, kind), kind).toEqual([]);
});

test('parameters switch the addon or one kind off', async ({ page }) => {
  await openStory(page, 'checks--switched-off');
  await expect(first(page).getByText('Padding')).toBeVisible();
  await expect(page.locator('iframe[data-addon]')).toHaveCount(0);
  await expect(page.getByRole('tab', { name: 'Right to left' })).toHaveCount(0);
  await openStory(page, 'checks--css-switched-off');
  await expect(page.locator('[data-kind]').or(page.getByText('Everything mirrors')).first()).toBeVisible();
  await expect(page.locator('[data-kind="css"]')).toHaveCount(0);
});

test('a row outlines its elements in both frames, and again removes the outline', async ({ page }) => {
  await openStory(page, 'example-message--left-and-right');
  await expect(second(page).getByText('سلمى عادل')).toBeVisible();
  const row = page.locator('[data-kind="css"] button').filter({ hasText: '.avatar' });
  await row.click();
  await expect(row).toHaveAttribute('aria-pressed', 'true');
  const outlines = [first, second].map((frame) => frame(page).locator('#storybook-highlights-root [data-highlight-dimensions]'));
  for (const outline of outlines) await expect(outline).toHaveCount(1);
  // Each outline lies on its element, also on the right-to-left page.
  for (const frame of [first(page), second(page)]) {
    const [avatar, outline] = await Promise.all([frame.locator('.avatar'), frame.locator('[data-highlight-dimensions]')].map((l) => l.boundingBox()));
    expect(Math.abs(avatar!.x - outline!.x)).toBeLessThan(2);
  }
  await row.click();
  for (const outline of outlines) await expect(outline).toHaveCount(0, { timeout: 8000 });
});

test('the toolbar button hides the second frame without loading the first again, and is remembered', async ({ page }) => {
  await openStory(page, 'example-message--left-and-right');
  await expect(second(page).getByText('سلمى عادل')).toBeVisible();
  await first(page).locator('html').evaluate((html) => html.setAttribute('data-still-here', ''));
  await page.getByRole('switch', { name: /side by side/ }).click();
  await expect(page.locator('iframe[data-addon]')).toHaveCount(0);
  await expect(first(page).locator('html')).toHaveAttribute('data-still-here', '');
  await page.reload();
  await expect(first(page).getByText('Salma Adel')).toBeVisible();
  await expect(page.locator('iframe[data-addon]')).toHaveCount(0);
});

test('controls, stories and the viewport tool reach both frames', async ({ page }) => {
  await openStory(page, 'example-message--left-and-right', '&args=css:logical');
  await expect(second(page).locator('.message.logical')).toBeVisible();
  await page.goto(`/?path=/story/example-message--left-and-right&addonPanel=${ADDON}/panel&globals=viewport.value:mobile1`);
  await expect(second(page).locator('.message')).toBeVisible();
  const widths = await page.locator('iframe').evaluateAll((frames) => frames.map((frame) => (frame as HTMLIFrameElement).clientWidth));
  expect(new Set(widths).size).toBe(1);
  expect(widths[0]).toBe(320);
});

test('when the first frame is right to left, the second is left to right', async ({ page }) => {
  await openStory(page, 'example-message--left-and-right', '&globals=direction:rtl');
  await expect(first(page).locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(second(page).locator('html')).toHaveAttribute('dir', 'ltr');
  expect(await rows(page, 'css')).toHaveLength(7);
});

test('nothing is written to the console, and the Back button is left alone', async ({ page }) => {
  const messages: string[] = [];
  // Storybook 11.1 itself uses a CSS value that Chrome has renamed.
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('position-visibility') && messages.push(m.text()));
  page.on('pageerror', (e) => messages.push(e.message));
  await openStory(page, 'example-message--left-and-right');
  await expect(second(page).getByText('سلمى عادل')).toBeVisible();
  const before = await page.evaluate(() => history.length);
  await page.locator('[data-item-id="example-message--start-and-end"]').click();
  await expect(second(page).locator('.message.logical')).toBeVisible();
  expect(await page.evaluate(() => history.length)).toBe(before + 1);
  expect(messages).toEqual([]);
});
