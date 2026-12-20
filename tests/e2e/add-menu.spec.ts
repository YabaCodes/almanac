import { test, expect } from '@playwright/test';
import { openAddMenu } from './helpers';

// A fixed clock: noon in Taipei on 12 May 2027 (the plan year), so dates never depend on the real day.
test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2027-05-12T04:00:00Z')); });

const choose = async (page: import('@playwright/test').Page, label: string) => {
  const menu = await openAddMenu(page);
  await menu.getByRole('button', { name: new RegExp(`^${label}`) }).click();
  await expect(menu).toBeHidden();
};

test('+ shows the six options in order', async ({ page }) => {
  await page.goto('/almanac/#/today');
  const menu = await openAddMenu(page);
  await expect(menu.locator('.add-row')).toHaveText([
    /^Habit\s*Something to do each day$/,
    /^Commitment\s*Monthly or every 2 months$/,
    /^Goal\s*Money or progress$/,
    /^Trip\s*Plan a journey$/,
    /^Focus pillar\s*One of your year's big areas$/,
    /^Note\s*Jot something down$/,
  ]);
});

test('Habit opens the new-habit form on Habits', async ({ page }) => {
  await page.goto('/almanac/#/today');
  await choose(page, 'Habit');
  await expect(page).toHaveURL(/#\/habits$/);
  await expect(page.getByRole('dialog', { name: 'New habit' })).toBeVisible();
});

test('Commitment offers only Monthly and Every 2 months, and the saved one shows on Goals', async ({ page }) => {
  await page.goto('/almanac/#/today');
  await choose(page, 'Commitment');
  await expect(page).toHaveURL(/#\/goals$/);
  const sheet = page.getByRole('dialog', { name: 'Add commitment' });
  await expect(sheet.getByRole('button', { name: /^(Money|Progress|Monthly|Every 2 months)$/ })).toHaveText(['Monthly', 'Every 2 months']);
  await sheet.getByRole('button', { name: 'Monthly', exact: true }).click();
  const form = page.getByRole('dialog');
  await expect(form.getByRole('heading', { name: 'Add monthly commitment' })).toBeVisible();
  await form.getByLabel('Title').fill('Call home');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toBeHidden();
  await expect(page.getByTestId('goal-obligation').filter({ hasText: 'Call home' })).toBeVisible();
});

test('Goal offers only Money and Progress', async ({ page }) => {
  await page.goto('/almanac/#/today');
  await choose(page, 'Goal');
  await expect(page).toHaveURL(/#\/goals$/);
  const sheet = page.getByRole('dialog', { name: 'Add goal' });
  await expect(sheet.getByRole('button', { name: /^(Money|Progress|Monthly|Every 2 months)$/ })).toHaveText(['Money', 'Progress']);
});

test('Trip opens the new-trip sheet on Atlas', async ({ page }) => {
  await page.goto('/almanac/#/today');
  await choose(page, 'Trip');
  await expect(page).toHaveURL(/#\/atlas$/);
  await expect(page.getByRole('dialog', { name: 'Add trip' })).toBeVisible();
});

test('Focus pillar opens the new-pillar form on the year tab', async ({ page }) => {
  await page.goto('/almanac/#/today');
  await choose(page, 'Focus pillar');
  await expect(page).toHaveURL(/#\/year$/);
  await expect(page.getByRole('dialog', { name: 'Add pillar' })).toBeVisible();
});

test('Focus pillar is disabled when six pillars exist', async ({ page }) => {
  await page.goto('/almanac/#/year');
  for (let i = 1; i <= 6; i++) {
    await page.getByRole('button', { name: /^Add (your first )?pillar$/ }).first().click();
    const sheet = page.getByRole('dialog');
    await sheet.getByLabel('Title', { exact: true }).fill(`Area ${i}`);
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(sheet).toBeHidden();
  }
  const menu = await openAddMenu(page);
  const row = menu.getByRole('button', { name: /^Focus pillar/ });
  await expect(row).toBeDisabled();
  await expect(row).toContainText('Six pillars already');
});

test('Note opens the capture sheet', async ({ page }) => {
  await page.goto('/almanac/#/habits');
  await choose(page, 'Note');
  await expect(page).toHaveURL(/#\/habits$/);
  await expect(page.getByRole('dialog', { name: 'New entry' })).toBeVisible();
});

test('Escape closes the menu', async ({ page }) => {
  await page.goto('/almanac/#/today');
  const menu = await openAddMenu(page);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL(/#\/today$/);
});

test('the form is not reopened when you come back to the tab', async ({ page }) => {
  await page.goto('/almanac/#/today');
  await choose(page, 'Habit');
  const form = page.getByRole('dialog', { name: 'New habit' });
  await expect(form).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(form).toBeHidden();
  await page.goto('/almanac/#/atlas');
  await page.goto('/almanac/#/habits');
  await expect(page.getByRole('heading', { name: 'Habits' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test.describe('wide screen', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('K and the rail + open the menu', async ({ page }) => {
    await page.goto('/almanac/#/today');
    await expect(page.getByRole('heading', { name: 'Daily Rhythm' })).toBeVisible();
    await page.keyboard.press('k');
    const menu = page.getByRole('dialog', { name: 'Add', exact: true });
    await expect(menu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await openAddMenu(page);
  });
});
