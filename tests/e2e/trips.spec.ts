import { test, expect } from '@playwright/test';

// A fixed clock: noon in Taipei on 12 May 2027, so the trip's year never depends on the real date.
const year = 2027;
test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2027-05-12T04:00:00Z')); });
const start = `${year}-03-30`;
const middle = `${year}-03-31`;
const end = `${year}-04-01`;

test('a trip across a month boundary: banner on each day, Travel chip tint, bad edit refused, delete with Undo', async ({ page }) => {
  await page.goto(`/almanac/#/day/${start}`);
  await page.getByRole('button', { name: 'Add trip' }).click();
  await expect(page.getByLabel('First day')).toHaveValue(start);
  await expect(page.getByLabel('Last day')).toHaveValue(start);
  await page.getByLabel('Name').fill('Hillford');
  await page.getByLabel('Last day').fill(end);
  await page.getByRole('button', { name: 'Save' }).click();
  const banner = (text: string) => page.getByRole('button', { name: text });
  await expect(banner('Hillford · day 1 of 3')).toBeVisible();

  await page.goto(`/almanac/#/day/${middle}`);
  await expect(banner('Hillford · day 2 of 3')).toBeVisible();
  await page.goto(`/almanac/#/day/${end}`);
  await expect(banner('Hillford · day 3 of 3')).toBeVisible();
  await page.goto(`/almanac/#/day/${year}-04-02`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Hillford/ })).toHaveCount(0);

  await page.goto('/almanac/#/year');
  await page.getByRole('button', { name: 'Travel', exact: true }).click();
  await expect(page.locator('[data-state="travel"]')).toHaveCount(3);
  for (const day of [start, middle, end]) await expect(page.locator(`[data-day="${day}"]`)).toHaveAttribute('data-state', 'travel');
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(page.locator('[data-trip="true"]')).toHaveCount(3);

  await page.goto(`/almanac/#/day/${end}`);
  await banner('Hillford · day 3 of 3').click();
  await page.getByLabel('Last day').fill(`${year}-03-29`);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('The trip has to end on or after its first day.')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(banner('Hillford · day 3 of 3')).toBeVisible();

  await banner('Hillford · day 3 of 3').click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Trip deleted')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Hillford/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(banner('Hillford · day 3 of 3')).toBeVisible();
});
