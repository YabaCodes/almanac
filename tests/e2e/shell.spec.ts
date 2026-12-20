import { test, expect } from '@playwright/test';

// A fixed clock: noon in Taipei on 12 May 2027 (the plan year), so the year labels never depend on the real date.
test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2027-05-12T04:00:00Z')); });

test('opens on Today with the tab bar', async ({ page }) => {
  await page.goto('/almanac/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.getByRole('link', { name: 'Today' })).toHaveAttribute('aria-current', 'page');
  await expect(nav.getByRole('link', { name: '2027', exact: true })).toBeVisible();
  await expect(nav.getByRole('button', { name: 'Add', exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Atlas' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Goals' })).toBeVisible();
});

test('2027 tab routes to #/year', async ({ page }) => {
  await page.goto('/almanac/');
  await page.getByRole('link', { name: '2027', exact: true }).click();
  await expect(page).toHaveURL(/#\/year$/);
});

test('Atlas and Goals are tabs with their own screens', async ({ page }) => {
  await page.goto('/almanac/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('link', { name: 'Atlas' }).click();
  await expect(page).toHaveURL(/#\/atlas$/);
  await expect(nav.getByRole('link', { name: 'Atlas' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { level: 1, name: 'Journeys & Homecoming' })).toBeVisible();
  await nav.getByRole('link', { name: 'Goals' }).click();
  await expect(page).toHaveURL(/#\/goals$/);
  await expect(nav.getByRole('link', { name: 'Goals' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { level: 1, name: 'Goals' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Atlas' })).not.toHaveAttribute('aria-current', 'page');
});

test('an unknown hash shows Today', async ({ page }) => {
  await page.goto('/almanac/#/nope');
  await expect(page.getByTestId('day-card')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Today' })).toHaveAttribute('aria-current', 'page');
});

test('deep-loading #/habits shows the Habits screen', async ({ page }) => {
  await page.goto('/almanac/#/habits');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Habits');
});

test('aria-current moves to 2027 after clicking it', async ({ page }) => {
  await page.goto('/almanac/');
  await page.getByRole('link', { name: '2027', exact: true }).click();
  await expect(page.getByRole('link', { name: '2027', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('link', { name: 'Today' })).not.toHaveAttribute('aria-current', 'page');
});

for (const screen of ['today', 'year', 'habits'] as const) {
  test(`the gear on ${screen} opens Settings`, async ({ page }) => {
    await page.goto(`/almanac/#/${screen}`);
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page).toHaveURL(/#\/settings$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  });
}

test.describe('wide screen', () => {
  test.use({ viewport: { width: 1440, height: 900 }, hasTouch: false, isMobile: false });

  test('shows the rail and hides the bottom bar', async ({ page }) => {
    await page.goto('/almanac/');
    await expect(page.getByRole('navigation', { name: 'Sections' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden();
    await expect(page.getByRole('link', { name: 'Today' })).toHaveAttribute('aria-current', 'page');
    await page.getByRole('link', { name: '2027', exact: true }).click();
    await expect(page).toHaveURL(/#\/year$/);
    await expect(page.getByRole('link', { name: '2027', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('button', { name: 'Add', exact: true })).toBeVisible();
  });
});

test('the phone shows the bottom bar, not the rail', async ({ page }) => {
  await page.goto('/almanac/');
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Sections' })).toBeHidden();
});

test('the day view and a month view are children of their tabs', async ({ page }) => {
  await page.goto('/almanac/#/month/2027-01');
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: '2027', exact: true })).toHaveAttribute('data-active', 'true');
});
