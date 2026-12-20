import { expect, test } from '@playwright/test';
import { createHabitViaUi } from './helpers';

test('export downloads a dated backup', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T04:00:00Z'));
  await page.goto('/almanac/#/settings');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  expect((await download).suggestedFilename()).toBe('almanac-backup-2027-01-05.json');
});

test('day-ends-at defaults to 04:00 and is saved', async ({ page }) => {
  await page.goto('/almanac/#/settings');
  const select = page.getByLabel('Day ends at');
  await expect(select).toHaveValue('4');
  await select.selectOption('2');
  await page.reload();
  await expect(page.getByLabel('Day ends at')).toHaveValue('2');
});

test('settings shows account placeholder, habits link and version', async ({ page }) => {
  await page.goto('/almanac/#/settings');
  await expect(page.getByText('Sync arrives in this version soon.')).toBeVisible();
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
  await expect(page.getByText('Replace everything on this device with this backup?')).toBeVisible();
  await page.getByRole('button', { name: 'Replace' }).click();
  await expect(page.getByText('Restored 0 items')).toBeVisible();
  await page.goto('/almanac/#/habits');
  await expect(page.getByText('No habits yet.')).toBeVisible();
});
