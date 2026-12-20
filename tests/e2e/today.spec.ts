import { test, expect, type Page } from '@playwright/test';
import { createHabitViaUi } from './helpers';

async function createCountHabit(page: Page, name: string, kind: 'Count' | 'Minutes', target: string, unit = ''): Promise<void> {
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByRole('radio', { name: kind }).check();
  await page.getByLabel('Target').fill(target);
  if (unit) await page.getByLabel('Unit').fill(unit);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: name })).toBeVisible();
}

test('a tick fills the ring and the tile, and survives a reload', async ({ page }) => {
  await createHabitViaUi(page, 'Train');
  await page.goto('/almanac/#/today');
  const ring = page.getByRole('button', { name: /^Train: not done/ });
  await ring.click();
  await expect(page.getByRole('button', { name: /^Train: done/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('today-tile')).toHaveAttribute('data-step', '4');
  await page.reload();
  await expect(page.getByRole('button', { name: /^Train: done/ })).toBeVisible();
});

test('tapping a done habit again clears it', async ({ page }) => {
  await createHabitViaUi(page, 'Train');
  await page.goto('/almanac/#/today');
  await page.getByRole('button', { name: /^Train: not done/ }).click();
  await page.getByRole('button', { name: /^Train: done/ }).click();
  await expect(page.getByRole('button', { name: /^Train: not done/ })).toBeVisible();
  await expect(page.getByTestId('today-tile')).toHaveAttribute('data-step', '0');
});

test('the day line asks "How was today?" from 18:00', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T09:59:00Z')); // 17:59 Taipei
  await page.goto('/almanac/#/today');
  await expect(page.getByLabel('One line about today')).toBeVisible();
  await page.clock.setFixedTime(new Date('2027-01-05T10:00:00Z'));
  await page.reload();
  await expect(page.getByLabel('How was today?')).toBeVisible();
});

test('the day line saves on Enter, updates in place, and clearing removes it', async ({ page }) => {
  await page.goto('/almanac/#/today');
  const line = page.getByLabel(/One line about today|How was today\?/);
  await line.fill('Good day');
  await line.press('Enter');
  await page.waitForTimeout(300); // let the IndexedDB write commit before reloading
  await page.reload();
  await expect(page.getByLabel(/One line about today|How was today\?/)).toHaveValue('Good day');
  await page.getByLabel(/One line about today|How was today\?/).fill('Better day');
  await page.getByLabel(/One line about today|How was today\?/).blur();
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.getByLabel(/One line about today|How was today\?/)).toHaveValue('Better day');
  await page.getByLabel(/One line about today|How was today\?/).fill('');
  await page.getByLabel(/One line about today|How was today\?/).blur();
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.getByLabel(/One line about today|How was today\?/)).toHaveValue('');
});

test('a count habit shows progress, taps to its target, and long-press sets a number', async ({ page }) => {
  await createCountHabit(page, 'Read', 'Count', '15', 'pages');
  await page.goto('/almanac/#/today');
  const ring = page.getByRole('button', { name: /^Read: not done/ });
  await expect(ring).toContainText('0 / 15 pages');
  const box = (await ring.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  await expect(page.getByRole('dialog', { name: 'Read' })).toBeVisible();
  await page.getByLabel('Pages').fill('6');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: /^Read: not done/ })).toContainText('6 / 15 pages');
  await expect(page.getByTestId('today-tile')).toHaveAttribute('data-step', '0');
  await page.getByRole('button', { name: /^Read: not done/ }).click(); // tap while partial -> target
  await expect(page.getByRole('button', { name: /^Read: done/ })).toContainText('15 / 15 pages');
});

test('a weekly habit shows its count this week', async ({ page }) => {
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill('Swim');
  await page.getByRole('radio', { name: 'Times a week' }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await page.goto('/almanac/#/today');
  await expect(page.getByRole('button', { name: /^Swim: not done/ })).toContainText('0 of 3 this week');
  await page.getByRole('button', { name: /^Swim: not done/ }).click();
  await expect(page.getByRole('button', { name: /^Swim: done/ })).toContainText('1 of 3 this week');
});

test('with no habits, a link invites adding some', async ({ page }) => {
  await page.goto('/almanac/#/today');
  await page.getByRole('link', { name: 'Add your first habits' }).click();
  await expect(page).toHaveURL(/#\/habits$/);
});

test('the header shows the date, weekday and day of year', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-09-14T06:00:00Z'));
  await page.goto('/almanac/#/today');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('14 September');
  await expect(page.getByText('Tuesday · Day 257 of 365')).toBeVisible();
});

test('the header count matches the tile: a weekly habit not done today is not counted', async ({ page }) => {
  await createHabitViaUi(page, 'Train');
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill('Swim');
  await page.getByRole('radio', { name: 'Times a week' }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await page.goto('/almanac/#/today');
  await expect(page.getByText('0 of 1 done')).toBeVisible();
  await page.getByRole('button', { name: /^Train: not done/ }).click();
  await expect(page.getByText('1 of 1 done')).toBeVisible();
  await expect(page.getByTestId('today-tile')).toHaveAttribute('data-step', '4');
});

test('every habit due today has a ring that can be ticked, seven or more', async ({ page }) => {
  const names = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
  for (const name of names) await createHabitViaUi(page, name);
  await page.goto('/almanac/#/today');
  await expect(page.locator('.ring-name')).toHaveText(names);
  await expect(page.getByText('0 of 7 done')).toBeVisible();
  for (const name of names) {
    await page.getByRole('button', { name: new RegExp(`^${name}: not done`) }).click();
    await expect(page.getByRole('button', { name: new RegExp(`^${name}: done`) })).toBeVisible();
  }
  await expect(page.getByText('7 of 7 done')).toBeVisible();
  await expect(page.getByTestId('today-tile')).toHaveAttribute('data-step', '4');
});

test('scheduled habits are listed before weekly ones', async ({ page }) => {
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill('Swim');
  await page.getByRole('radio', { name: 'Times a week' }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await createHabitViaUi(page, 'Train');
  await page.goto('/almanac/#/today');
  const names = page.locator('.ring-name');
  await expect(names).toHaveText(['Train', 'Swim']);
});
