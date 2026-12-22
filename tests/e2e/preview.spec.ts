import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });
test('Today preview changes stay off the device and out of the sync queue', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-21T04:00:00Z'));
  await page.goto('/almanac/');
  await page.getByRole('link', { name: 'Preview 2027' }).click();
  await expect(page.locator('.welcome')).toContainText('1 January 2027');
  await page.getByLabel('Add a task').fill('Temporary task');
  await page.getByRole('button', { name: 'Save task' }).click();
  await page.getByRole('button', { name: 'Temporary task', exact: true }).click();
  await page.locator('#dayline-input').fill('Temporary thought');
  await page.getByRole('button', { name: 'Next preview day' }).click();
  await expect(page.locator('.welcome')).toContainText('2 January 2027');
  await expect(page.locator('#dayline-input')).toHaveValue('');
  await page.getByRole('link', { name: 'Exit preview' }).click();
  await expect(page.locator('.welcome')).toContainText('December 2026');
  const counts = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('almanac');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const tx = db.transaction(['entries', 'outbox']);
    const rows = ['entries', 'outbox'].map(t => tx.objectStore(t).count());
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    db.close();
    return rows.map(r => r.result);
  });
  expect(counts).toEqual([0, 0]);
});
