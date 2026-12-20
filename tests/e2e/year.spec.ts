import { test, expect } from '@playwright/test';
import { createHabitViaUi } from './helpers';

// A fixed clock: noon in Taipei on 12 May 2027, so the year and month never depend on the real date, time or zone.
test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2027-05-12T04:00:00Z')); });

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
  const picked = 'January'; // not May, the current month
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
  const month = '2027-05';
  await page.goto('/almanac/#/year');
  const other = /^January/;
  await page.getByRole('button', { name: other }).click();
  await expect(page).toHaveURL(/#\/year$/);
  await page.getByRole('link', { name: 'Open month' }).click();
  await expect(page).toHaveURL(/#\/month\/\d{4}-\d{2}$/);
  await page.goto('/almanac/#/year');
  await page.reload(); // a fresh Year starts on the current month
  await page.getByRole('button', { name: /selected$/ }).click();
  await expect(page).toHaveURL(new RegExp(`#/month/${month}$`));
});

test('the pixels title names the year, with stats and filter pills', async ({ page }) => {
  await page.goto('/almanac/#/year');
  await expect(page.getByRole('heading', { name: /^2027 in Pixels$/ })).toBeVisible();
  await expect(page.getByText(/days logged · \d+ moments/)).toBeVisible();
  for (const name of ['All', 'Moments', 'Travel']) await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
});

test('in December the pixels stay on the calendar year while the Focus Map and the tab plan next year', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-20T04:00:00Z'));
  await page.goto('/almanac/#/year');
  await expect(page.getByRole('heading', { name: /^2026 in Pixels$/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: '2027 Focus Map' })).toBeVisible();
  await expect(page.getByRole('link', { name: '2027', exact: true })).toHaveAttribute('aria-current', 'page');
});
