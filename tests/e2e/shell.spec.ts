import { test, expect } from '@playwright/test';

test('opens on Today with the tab bar', async ({ page }) => {
  await page.goto('/almanac/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.getByRole('link', { name: 'Today' })).toHaveAttribute('aria-current', 'page');
  await expect(nav.getByRole('link', { name: 'Year' })).toBeVisible();
  await expect(nav.getByRole('button', { name: 'Add an entry' })).toBeVisible();
  await expect(nav.getByRole('button', { name: 'Atlas' })).toHaveAttribute('aria-disabled', 'true');
});

test('Year tab routes to #/year', async ({ page }) => {
  await page.goto('/almanac/');
  await page.getByRole('link', { name: 'Year' }).click();
  await expect(page).toHaveURL(/#\/year$/);
});

test('an unknown hash shows Today', async ({ page }) => {
  await page.goto('/almanac/#/nope');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Today');
  await expect(page.getByRole('link', { name: 'Today' })).toHaveAttribute('aria-current', 'page');
});

test('deep-loading #/habits shows the Habits screen', async ({ page }) => {
  await page.goto('/almanac/#/habits');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Habits');
});

test('aria-current moves to Year after clicking it', async ({ page }) => {
  await page.goto('/almanac/');
  await page.getByRole('link', { name: 'Year' }).click();
  await expect(page.getByRole('link', { name: 'Year' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('link', { name: 'Today' })).not.toHaveAttribute('aria-current', 'page');
});
