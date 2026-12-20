import { expect, test } from '@playwright/test';
import { createHabitViaUi } from './helpers';

test('export downloads a dated backup without file sharing', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => false });
  });
  await page.clock.setFixedTime(new Date('2027-01-05T04:00:00Z'));
  await page.goto('/almanac/#/settings');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  expect((await download).suggestedFilename()).toBe('almanac-backup-2027-01-05.json');
});

/** A share sheet that can take files, answering every share with `outcome` (a DOMException name). */
async function fakeShare(page: import('@playwright/test').Page, outcome: 'NotAllowedError' | 'AbortError' | 'DataError') {
  await page.addInitScript((name) => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', {
      configurable: true, value: () => Promise.reject(new DOMException('share failed', name)),
    });
  }, outcome);
}

test.describe('export when the share sheet fails', () => {
  for (const outcome of ['NotAllowedError', 'DataError'] as const) {
    test(`${outcome} falls back to a download`, async ({ page }) => {
      await page.clock.setFixedTime(new Date('2027-01-05T04:00:00Z'));
      await fakeShare(page, outcome);
      await page.goto('/almanac/#/settings');
      const download = page.waitForEvent('download', { timeout: 5000 });
      await page.getByRole('button', { name: 'Export backup' }).click();
      expect((await download).suggestedFilename()).toBe('almanac-backup-2027-01-05.json');
      await expect(page.getByRole('alert')).toHaveCount(0);
    });
  }

  test('closing the share sheet does nothing', async ({ page }) => {
    await fakeShare(page, 'AbortError');
    await page.goto('/almanac/#/settings');
    let downloads = 0;
    page.on('download', () => { downloads++; });
    await page.getByRole('button', { name: 'Export backup' }).click();
    await page.waitForTimeout(500);
    expect(downloads).toBe(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
});

test('an export that fails says so', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { File: unknown }).File = function File() { throw new Error('no files here'); };
  });
  await page.goto('/almanac/#/settings');
  await page.getByRole('button', { name: 'Export backup' }).click();
  await expect(page.getByRole('alert')).toHaveText("Couldn't export the backup.");
});

test('day-ends-at defaults to 04:00 and is saved', async ({ page }) => {
  await page.goto('/almanac/#/settings');
  const select = page.getByLabel('Day ends at');
  await expect(select).toHaveValue('4');
  await select.selectOption('2');
  // Reload only once the write has committed; a reload aborts IndexedDB transactions still in flight.
  await expect.poll(() => page.evaluate(() => new Promise((resolve) => {
    const open = indexedDB.open('almanac');
    open.onerror = () => resolve(null);
    open.onsuccess = () => {
      const get = open.result.transaction('meta').objectStore('meta').get('rolloverHour');
      get.onsuccess = () => { resolve(get.result?.value ?? null); open.result.close(); };
      get.onerror = () => { resolve(null); open.result.close(); };
    };
  }))).toBe(2);
  await page.reload();
  await expect(page.getByLabel('Day ends at')).toHaveValue('2');
  await expect(page.getByRole('region', { name: 'Day' })).toContainText('This applies on this device only.');
});

test('settings shows the account sign-in, habits link and version', async ({ page }) => {
  await page.goto('/almanac/#/settings');
  await expect(page.getByRole('region', { name: 'Account' }).getByLabel('Email')).toBeVisible();
  await expect(page.getByText(/^Almanac v\d+\.\d+\.\d+/)).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Habits' }).click();
  await expect(page).toHaveURL(/#\/habits$/);
});

test('restore replaces data after confirmation; a bad file changes nothing', async ({ page }) => {
  await createHabitViaUi(page, 'Train');
  await page.goto('/almanac/#/settings');
  const good = JSON.stringify({ app: 'almanac', format: 1, tables: { entries: [], habits: [], habitSchedules: [] } });
  await page.getByLabel('Restore from file').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'wealth-os', format: 1 })) });
  await page.getByRole('button', { name: 'Replace' }).click();
  await expect(page.getByText("That file is from another app.")).toBeVisible();
  await page.goto('/almanac/#/habits');
  await expect(page.getByRole('listitem').filter({ hasText: 'Train' })).toBeVisible();

  await page.goto('/almanac/#/settings');
  await page.getByLabel('Restore from file').setInputFiles({ name: 'ok.json', mimeType: 'application/json', buffer: Buffer.from(good) });
  await expect(page.getByRole('alertdialog').locator('p')).toHaveText('Replace everything on this device with this backup?'); // signed out: no sync note
  await page.getByRole('button', { name: 'Replace' }).click();
  await expect(page.getByText('Restored 0 items')).toBeVisible();
  await page.goto('/almanac/#/habits');
  await expect(page.getByText('No habits yet.')).toBeVisible();
});

test('Theme switches among the three palettes and survives a reload', async ({ page }) => {
  await page.goto('/almanac/#/settings');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'horizon-light');
  for (const [label, value] of [['Obsidian Dark', 'obsidian-dark'], ['Solarized', 'solarized']] as const) {
    await page.getByRole('radio', { name: label }).check();
    await expect(html).toHaveAttribute('data-theme', value);
  }
  // Reload only once the setting has committed to the database.
  await expect.poll(() => page.evaluate(() => new Promise((resolve) => {
    const open = indexedDB.open('almanac');
    open.onerror = () => resolve(null);
    open.onsuccess = () => {
      const get = open.result.transaction('meta').objectStore('meta').get('theme');
      get.onsuccess = () => { resolve(get.result?.value ?? null); open.result.close(); };
      get.onerror = () => { resolve(null); open.result.close(); };
    };
  }))).toBe('solarized');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'solarized');
  await expect(page.getByRole('radio', { name: 'Solarized' })).toBeChecked();
});

test('the stored theme is on <html> before the app renders', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('almanac-theme', 'obsidian-dark'));
  await page.goto('/almanac/#/settings');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'obsidian-dark');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(10, 11, 16)');
});
