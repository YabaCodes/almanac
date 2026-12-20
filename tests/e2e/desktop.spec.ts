import { test, expect, type Page } from '@playwright/test';

const noOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const lefts = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) => [...new Set(els.map((e) => Math.round(e.getBoundingClientRect().left)))]);

// A fixed clock (noon in Taipei, in the plan year 2027), so the tests never depend on the real date or time of day.
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.setFixedTime(new Date('2027-05-12T04:00:00Z'));
});

test('keys 1–4 switch tabs, K opens the add menu, Esc closes it', async ({ page }) => {
  await page.goto('/almanac/#/today');
  await expect(page.getByRole('heading', { name: 'Daily Rhythm' })).toBeVisible();
  await page.keyboard.press('2');
  await expect(page).toHaveURL(/#\/year$/);
  await page.keyboard.press('3');
  await expect(page).toHaveURL(/#\/atlas$/);
  await page.keyboard.press('4');
  await expect(page).toHaveURL(/#\/goals$/);
  await page.keyboard.press('1');
  await expect(page).toHaveURL(/#\/today$/);
  await page.keyboard.press('k');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('keys do nothing while typing in a field', async ({ page }) => {
  await page.goto('/almanac/#/today');
  const line = page.getByLabel('One line about today');
  await line.fill('');
  await line.click();
  await page.keyboard.type('k2');
  await expect(line).toHaveValue('k2');
  await expect(page).toHaveURL(/#\/today$/);
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('keys do nothing while a sheet is open', async ({ page }) => {
  await page.goto('/almanac/#/today');
  await expect(page.getByRole('heading', { name: 'Daily Rhythm' })).toBeVisible();
  await page.getByRole('button', { name: 'Obsidian daily note' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading', { name: 'Obsidian daily note' })).toBeVisible();
  await expect(sheet.getByLabel('Preview of 2027-05-12.md')).toContainText('date: 2027-05-12');
  await sheet.getByRole('button', { name: 'Close' }).focus(); // focus on a button, not a field
  await page.keyboard.press('2');
  await page.keyboard.press('k');
  await expect(page).toHaveURL(/#\/today$/);
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.keyboard.press('3');
  await expect(page).toHaveURL(/#\/atlas$/);
});

test('the rail opens today\'s Obsidian note from any tab', async ({ page }) => {
  await page.goto('/almanac/#/goals');
  await page.getByRole('button', { name: 'Obsidian daily note' }).click();
  await expect(page.getByRole('dialog').getByLabel('Preview of 2027-05-12.md')).toBeVisible();
});

test('2027 is wide: pixels beside the month summary, no horizontal overflow', async ({ page }) => {
  await page.goto('/almanac/#/year');
  await expect(page.getByRole('region', { name: 'Selected month' })).toBeVisible();
  expect((await lefts(page, '.year-page > .year-card, .year-page > .month-summary')).length).toBe(2);
  expect(await noOverflow(page)).toBe(true);
});

test('Atlas is wide: trip cards in three columns, no horizontal overflow', async ({ page }) => {
  await page.goto('/almanac/#/atlas');
  const year = 2027;
  for (const name of ['Alpha', 'Beta', 'Gamma']) {
    await page.getByRole('button', { name: 'Add trip' }).click();
    const sheet = page.getByRole('dialog');
    await sheet.getByLabel('Name').fill(name);
    await sheet.getByLabel('First day').fill(`${year}-03-01`);
    await sheet.getByLabel('Last day').fill(`${year}-03-04`);
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(sheet).toBeHidden();
  }
  await expect(page.getByTestId('trip-card')).toHaveCount(3);
  expect((await lefts(page, '[data-testid=trip-card]')).length).toBe(3);
  expect(await noOverflow(page)).toBe(true);
});

test('Goals is wide: cards in several columns, no horizontal overflow', async ({ page }) => {
  await page.goto('/almanac/#/goals');
  for (const title of ['One', 'Two']) {
    await page.getByRole('button', { name: 'Add goal' }).click();
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('button', { name: 'Progress', exact: true }).click();
    await sheet.getByLabel('Title').fill(title);
    await sheet.getByLabel('Area').fill('Craft');
    await sheet.getByLabel('Quarter').fill('Q1');
    await sheet.getByLabel('Percent done').fill('40');
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(sheet).toBeHidden();
  }
  await expect(page.locator('.goal-card')).toHaveCount(2);
  expect((await lefts(page, '.goal-card')).length).toBe(2);
  expect(await noOverflow(page)).toBe(true);
});

test('Today is a bento grid at 1440 px with no horizontal overflow', async ({ page }) => {
  await page.goto('/almanac/#/today');
  await expect(page.getByRole('heading', { name: 'Daily Rhythm' })).toBeVisible();
  expect((await lefts(page, '.t-grid > .card')).length).toBeGreaterThan(2);
  expect(await noOverflow(page)).toBe(true);
});
