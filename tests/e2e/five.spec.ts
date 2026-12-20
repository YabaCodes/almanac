import { test, expect } from '@playwright/test';
import { createHabitViaUi } from './helpers';

test('Classic local history and pending edits survive switching to five pages and back', async ({ page }) => {
  await createHabitViaUi(page, 'Existing routine');
  const snapshot = () =>
    page.evaluate(async () => {
      const database = await new Promise<IDBDatabase>((ok, fail) => {
        const r = indexedDB.open('almanac');
        r.onsuccess = () => ok(r.result);
        r.onerror = () => fail(r.error);
      });
      const data = await Promise.all(
        [...database.objectStoreNames].map(
          (t) =>
            new Promise((ok, fail) => {
              const r = database.transaction(t).objectStore(t).getAll();
              r.onsuccess = () => ok(r.result);
              r.onerror = () => fail(r.error);
            }),
        ),
      );
      database.close();
      return data;
    });
  await page.goto('/almanac/#/settings');
  await expect(page.getByRole('button', { name: 'Switch to five pages' })).toBeVisible();
  const first = await snapshot();
  await page.getByRole('button', { name: 'Switch to five pages' }).click();
  await expect(page.getByRole('button', { name: 'Switch to Classic' })).toBeVisible();
  await page.goto('/almanac/#/habits');
  await expect(page.locator('.tracker')).toContainText('Existing routine');
  await page.goto('/almanac/#/settings');
  await page.getByRole('button', { name: 'Switch to Classic' }).click();
  await expect(page.getByRole('button', { name: 'Switch to five pages' })).toBeVisible();
  expect(await snapshot()).toEqual(first);
});

test.describe('Production layout', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test('All five pages save real dated records without sample rows', async ({ page }) => {
    test.setTimeout(50000);
    await page.clock.setFixedTime(new Date('2026-12-20T02:12:00Z'));
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const nav = (name: string) => page.getByRole('link', { name, exact: true }).click();
    const press = (name: string) => page.getByRole('button', { name, exact: true }).click({ timeout: 5000 });
    const field = (name: string) => page.getByLabel(name, { exact: true });
    const fill = (name: string, s: string) => field(name).fill(s, { timeout: 5000 });
    await page.goto('/almanac/');
    await expect(page.locator('.welcome')).toContainText('Good morning');
    await expect(page.locator('.welcome')).toContainText('2026');
    await expect(page.locator('body')).not.toContainText('Sample data');
    await fill('Add a task', 'Buy coffee');
    await press('Save task');
    await press('Edit Buy coffee');
    await page.locator('dialog[open] select').selectOption('monthly');
    await press('Save');
    await press('Buy coffee');
    await expect(page.getByText('Upcoming · 1')).toBeVisible();
    await nav('Habits');
    await press('New habit');
    await fill('Name', 'Walk outside');
    await press('Save');
    await expect(page.locator('.tracker')).toContainText('Walk outside');
    await nav('Today');
    await press('Walk outside');
    await nav('Goals');
    await press('New goal');
    await press('Progress goal');
    await fill('Title', 'Hiking');
    await press('Save');
    await press('Link habit');
    await press('Walk outside');
    await press('+5%');
    await expect(page.locator('.statRing')).toContainText('5%');
    await press('Money');
    await press('Expense');
    await fill('Name', 'Gym');
    await fill('Amount in TWD', '800');
    await page.locator('dialog[open] select').first().selectOption('Subscription');
    await press('Save expense');
    await expect(page.locator('.ledgerRow')).toContainText('Gym');
    await press('Next month');
    await expect(page.locator('.monthChoice')).toContainText('Jan 2027');
    await expect(page.locator('.ledgerRow')).toContainText('Gym');
    await nav('Atlas');
    await press('Plan trip');
    await fill('Name', 'Taipei');
    await press('Save');
    await expect(page.locator('.travelCard')).toContainText('Taipei');
    await page.getByLabel('Place a trip on the map').selectOption({ label: 'Taipei' });
    await page.locator('.placeMap').click();
    await expect(page.locator('.mapDot')).toContainText('Taipei');
    await press('Memories');
    await press('Add memory');
    await fill('Place', 'Mountain');
    await fill('Memory', 'Fog');
    await page.locator('dialog[open] input[type=file]').setInputFiles('tests/fixtures/photo.jpg');
    await expect(page.locator('.memoryPhoto')).toBeVisible();
    await press('Save memory');
    await expect(page.locator('.travelCard img')).toBeVisible();
    await press('Wishlist');
    await fill('Destination', 'Osaka');
    await press('Save place');
    await expect(page.locator('.wishes')).toContainText('Osaka');
    await nav('2027');
    await press('Pillar');
    await fill('Title', 'Health');
    await press('Save');
    await expect(page.locator('.planet')).toContainText('Health');
    await page.locator('.motto').click();
    await fill('Your intention', 'Breathe');
    await press('Save');
    await expect(page.locator('.motto')).toContainText('Breathe');
    await press('Calendar');
    await expect(page.locator('.monthTile [aria-current=date]')).toHaveCount(1);
    await press('Next year');
    await expect(page.locator('.monthChoice')).toContainText('2027');
    await expect(page.locator('.monthTile div a')).toHaveCount(365);
    await press('Review');
    await fill('What went well?', 'Fresh air');
    await press('Save reflection');
    await expect(page.getByText('Reflection saved')).toBeVisible();
    await page.reload();
    await expect(field('What went well?')).toHaveValue('Fresh air');
    for (const name of ['Today', 'Habits', 'Goals', 'Atlas', '2027']) {
      await nav(name);
      await page.locator('.studio,.horizon').first().waitFor();
      for (const width of [320, 393, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          name + ' ' + width,
        ).toBe(true);
      }
    }
    expect(errors).toEqual([]);
  });
  test('offline reload opens the five pages with the local task intact @sw', async ({ page, context }) => {
    await page.goto('/almanac/');
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.getByLabel('Add a task').fill('Read');
    await page.getByLabel('Save task').click();
    await expect(page.getByLabel('Edit Read')).toBeVisible();
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByLabel('Edit Read')).toBeVisible();
    await page.getByRole('link', { name: 'Atlas', exact: true }).click();
    await expect(page.locator('.mapArea')).toBeVisible();
  });
});
