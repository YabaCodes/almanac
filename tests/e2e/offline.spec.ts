import { expect, test } from '@playwright/test';

test('@sw opens and logs offline after the first visit', async ({ page, context }) => {
  await page.goto('/almanac/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await page.getByRole('button', { name: 'Add an entry' }).click();
  await page.getByLabel('What happened?').fill('offline note');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toContainText('offline note');
});
