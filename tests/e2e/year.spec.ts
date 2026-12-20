import { test, expect } from '@playwright/test';
import { createHabitViaUi } from './helpers';

test('today on the Year grid reflects a tick on Today', async ({ page }) => {
  await createHabitViaUi(page, 'Train');
  await page.goto('/almanac/#/today');
  await page.getByRole('button', { name: /^Train: not done/ }).click();
  await page.getByRole('link', { name: '2027', exact: true }).click();
  await expect(page.locator('[data-today="true"]')).toHaveAttribute('data-step', '4');
});

test('chips colour the grid and a month column selects its summary', async ({ page }) => {
  await createHabitViaUi(page, 'Train');
  await page.goto('/almanac/#/today');
  await page.getByRole('button', { name: /^Train: not done/ }).click();
  await expect(page.getByRole('button', { name: /^Train: done/ })).toBeVisible();
  await page.goto('/almanac/#/year');
  await expect(page.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Moments', exact: true }).click();
  await expect(page.locator('[data-today="true"]')).toHaveAttribute('data-step', '0');
  await page.getByRole('button', { name: 'Train', exact: true }).click();
  await expect(page.locator('[data-today="true"]')).toHaveAttribute('data-step', '4');
  // Pick a month that is not the current one: a second tap on the current month opens Month view.
  const picked = new Date().getMonth() === 0 ? 'February' : 'January';
  await page.getByRole('button', { name: new RegExp(`^${picked}`) }).click();
  await expect(page.getByRole('button', { name: `${picked}, selected` })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Selected month' }).getByRole('heading', { name: picked })).toBeVisible();
});

test('the gear opens Settings', async ({ page }) => {
  await page.goto('/almanac/#/year');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/#\/settings$/);
});

test('tapping the selected month opens it; another month only selects', async ({ page }) => {
  const now = new Date();
  now.setHours(now.getHours() - 4);
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  await page.goto('/almanac/#/year');
  const other = now.getMonth() === 0 ? /^February/ : /^January/;
  await page.getByRole('button', { name: other }).click();
  await expect(page).toHaveURL(/#\/year$/);
  await page.getByRole('link', { name: 'Open month' }).click();
  await expect(page).toHaveURL(/#\/month\/\d{4}-\d{2}$/);
  await page.goto('/almanac/#/year');
  await page.reload(); // a fresh Year starts on the current month
  await page.getByRole('button', { name: /selected$/ }).click();
  await expect(page).toHaveURL(new RegExp(`#/month/${month}$`));
});
