import { test, expect } from '@playwright/test';
import { createHabitViaUi } from './helpers';

// A fixed clock: noon in Taipei on Wednesday 12 May 2027, so the days below never depend on the real date, time or zone.
const TODAY = '2027-05-12';
test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date(`${TODAY}T04:00:00Z`)); });
const iso = (offset: number) => {
  const d = new Date(`${TODAY}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};
const monthTitle = (month: string) =>
  new Date(`${month}-15T12:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const shift = (month: string, by: number) => {
  const d = new Date(`${month}-15T12:00:00`);
  d.setMonth(d.getMonth() + by);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

test('Month view shows the title, weekday letters, and today with its tick', async ({ page }) => {
  await createHabitViaUi(page, 'Train');
  await page.goto('/almanac/#/today');
  await page.getByRole('button', { name: /^Train: not done/ }).click();
  await expect(page.getByRole('button', { name: /^Train: done/ })).toBeVisible();
  const month = iso(0).slice(0, 7);
  await page.goto(`/almanac/#/month/${month}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(monthTitle(month));
  await expect(page.locator('.mg-weekdays span')).toHaveText(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  const cell = page.locator(`[data-day="${iso(0)}"]`);
  await expect(cell).toHaveAttribute('data-step', '4');
  await expect(cell).toHaveAttribute('data-today', 'true');
  await expect(cell).toHaveAttribute('aria-label', /1 of 1 habits done$/);
});

test('a day cell opens that day, and the arrows change the month', async ({ page }) => {
  const month = iso(0).slice(0, 7);
  await page.goto(`/almanac/#/month/${month}`);
  await page.locator(`[data-day="${month}-01"]`).click();
  await expect(page).toHaveURL(new RegExp(`#/day/${month}-01$`));
  await page.goBack();
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(page).toHaveURL(new RegExp(`#/month/${shift(month, 1)}$`));
  await page.getByRole('button', { name: 'Previous month' }).click();
  await page.getByRole('button', { name: 'Previous month' }).click();
  await expect(page).toHaveURL(new RegExp(`#/month/${shift(month, -1)}$`));
  await page.getByRole('link', { name: 'Back to Year' }).click();
  await expect(page).toHaveURL(/#\/year$/);
});

test('the gear opens Settings from Month', async ({ page }) => {
  await page.goto(`/almanac/#/month/${iso(0).slice(0, 7)}`);
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/#\/settings$/);
});
