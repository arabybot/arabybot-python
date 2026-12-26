import { expect, test, type Page } from '@playwright/test';

const PANEL = 'storybook-addon-arabic-text/panel';

const openStory = (page: Page, id: string, query = '') => page.goto(`/?path=/story/${id}&addonPanel=${PANEL}${query}`);
const rules = (page: Page) => page.locator('[data-rule]').evaluateAll((rows) => rows.map((row) => row.getAttribute('data-rule')));
const story = (page: Page) => page.frameLocator('#storybook-preview-iframe');
const outlines = (page: Page) => story(page).locator('#storybook-highlights-root [data-highlight-dimensions]');

const EXPECTED: Record<string, { rules: string[]; elements: number; outlines?: number; says?: string[] }> = {
  'rules--direction': { rules: ['direction'], elements: 1, says: ['dir="ltr"'] },
  'rules--font': { rules: ['font'], elements: 1, says: ['h3', 'Inter'] },
  'rules--cut-text': { rules: ['cut-text'], elements: 3, says: ['at the bottom', '180px wide', 'words hidden'] },
  'rules--tight-lines': { rules: ['tight-lines'], elements: 1 },
  'rules--letter-spacing': { rules: ['letter-spacing'], elements: 1, says: ['h3', 'letter-spacing: 2.5px'] },
  'rules--language': { rules: ['language'], elements: 1 },
  'rules--punctuation': { rules: ['punctuation'], elements: 2, says: ['هل وصل طلب رقم 1520؟', 'أهلًا يا سارة، طلبك جاهز؛ يمكنك استلامه الآن'] },
  'rules--digits': { rules: ['digits'], elements: 1, says: ['٣٥٠ and 500'] },
  'rules--italic': { rules: ['italic'], elements: 1, says: ['em'] },
  'rules--case': { rules: ['case'], elements: 1, says: ['button'] },
  'rules--justify': { rules: ['justify'], elements: 1 },
  // Storybook 11.1 outlines nothing that a story puts in the body.
  'rules--dialog': { rules: ['punctuation'], elements: 1, outlines: 0, says: ['هل تريد إلغاء الطلب؟'] },
};

for (const [id, expected] of Object.entries(EXPECTED)) {
  test(`${id} reports ${expected.rules.join(', ')} and nothing else`, async ({ page }) => {
    await openStory(page, id);
    const panel = page.locator('[data-rule]').first();
    await expect(panel).toBeVisible();
    expect(await rules(page)).toEqual(expected.rules);
    await expect(panel.locator('li')).toHaveCount(expected.elements);
    await expect(outlines(page)).toHaveCount(expected.outlines ?? expected.elements);
    for (const text of expected.says ?? []) await expect(panel).toContainText(text);
  });
}

test('texts that only look like problems are left alone', async ({ page }) => {
  await openStory(page, 'rules--nothing-wrong');
  await expect(page.locator('[data-rule]').or(page.getByText('Nothing wrong found')).first()).toBeVisible();
  expect(await page.locator('[data-rule]').allInnerTexts()).toEqual([]);
  await expect(outlines(page)).toHaveCount(0);
});

test('a story without Arabic says so', async ({ page }) => {
  await openStory(page, 'rules--no-arabic');
  await expect(page.getByText('No Arabic text in this story')).toBeVisible();
});

test('parameters switch the check or one rule off', async ({ page }) => {
  await openStory(page, 'rules--switched-off');
  await expect(page.getByRole('tab', { name: 'Controls' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Arabic text' })).toHaveCount(0);
  await expect(outlines(page)).toHaveCount(0);
  await openStory(page, 'rules--rule-switched-off');
  await expect(page.getByText('Nothing wrong found')).toBeVisible();
});

test('the card with replaced words has many problems, the card made for Arabic has none', async ({ page }) => {
  await openStory(page, 'example-order-card--translated-only');
  await expect(page.locator('[data-rule]').first()).toBeVisible();
  expect(await rules(page)).toEqual(['direction', 'font', 'cut-text', 'letter-spacing', 'language', 'punctuation', 'digits', 'case', 'justify']);
  await expect(page.getByRole('tab', { name: /Arabic text/ })).toContainText('9');

  // The play function of this story calls checkArabicText itself.
  await openStory(page, 'example-order-card--made-for-arabic');
  await expect(page.getByText('Nothing wrong found')).toBeVisible();
  await expect(story(page).locator('.sb-errordisplay')).toBeHidden();
});

test('a control that changes the story runs the check again', async ({ page }) => {
  await openStory(page, 'example-order-card--made-for-arabic', '&args=variant:translated');
  await expect(page.locator('[data-rule="direction"]')).toBeVisible();
});

test('rows open and close, outlines go away and come back, and an outline leads to its row', async ({ page }) => {
  await openStory(page, 'example-order-card--translated-only');
  const digits = page.locator('[data-rule="digits"]');
  const head = digits.getByRole('button', { expanded: false });
  await expect(digits.locator('li')).toHaveCount(0);
  await head.click();
  await expect(digits.locator('li')).toHaveCount(1);
  await digits.getByRole('button', { name: 'Show in the story' }).click();

  const toggle = page.getByRole('switch', { name: 'Highlight' });
  await expect(outlines(page).first()).toBeVisible();
  await toggle.click();
  // The element that was shown keeps blinking for some seconds.
  await expect(outlines(page)).toHaveCount(0, { timeout: 8000 });
  await toggle.click();
  await expect(outlines(page).first()).toBeVisible();

  await story(page).locator('#storybook-root button').click({ force: true });
  // The card behind the button is outlined too, so the menu asks which of them is meant.
  const menu = story(page).locator('#storybook-highlights-menu');
  await menu.getByText(/^<button/).click();
  await menu.getByText('Latin punctuation').click();
  await expect(page.locator('[data-rule="punctuation"] li').first()).toBeVisible();
});

test('on a right-to-left page the outline lies on its element', async ({ page }) => {
  await openStory(page, 'rules--whole-page');
  await expect(outlines(page)).toHaveCount(1);
  expect(await rules(page)).toEqual(['punctuation']);
  const [text, outline] = await Promise.all([story(page).locator('#storybook-root p').boundingBox(), outlines(page).boundingBox()]);
  expect(Math.abs(text!.x - outline!.x)).toBeLessThan(2);
});

test('"Check again" sees what changed since the story rendered', async ({ page }) => {
  await openStory(page, 'rules--italic');
  await expect(page.locator('[data-rule="italic"]')).toBeVisible();
  await story(page).locator('em').evaluate((em) => (em.style.fontStyle = 'normal'));
  await page.getByRole('button', { name: 'Check again' }).click();
  await expect(page.getByText('Nothing wrong found')).toBeVisible();
});

test('the panel writes nothing to the console', async ({ page }) => {
  const messages: string[] = [];
  // Storybook 11.1 itself uses a CSS value that Chrome has renamed.
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('position-visibility') && messages.push(m.text()));
  page.on('pageerror', (e) => messages.push(e.message));
  await openStory(page, 'example-order-card--translated-only');
  await expect(page.locator('[data-rule]').first()).toBeVisible();
  expect(messages).toEqual([]);
});
