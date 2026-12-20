import { expect, test, type Page } from '@playwright/test';

// Noon in Taipei on Thursday 17 December 2026.
const NOW = new Date('2026-12-17T04:00:00Z');

async function capture(page: Page, line: string) {
  await page.getByRole('button', { name: 'Add an entry' }).click();
  await page.getByLabel('What happened?').fill(line);
}

test('a ! line previews and saves as a commitment on Today', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  await capture(page, '!send trip photos to @Sam today');
  const preview = page.getByTestId('capture-preview');
  await expect(preview).toContainText('Commitment');
  await expect(preview).toContainText('Due Today');
  await expect(preview).toContainText('To Sam');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Saved: due Today')).toBeVisible();
  const row = page.getByTestId('commitment').filter({ hasText: 'send trip photos to @Sam' });
  await expect(row).toBeVisible();
  await expect(row).toContainText('Due Today');
});

test('Kept removes it and Undo brings it back', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  await capture(page, '!call mum');
  await page.keyboard.press('Enter');
  const row = page.getByTestId('commitment').filter({ hasText: 'call mum' });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Kept' }).click();
  await expect(page.getByRole('status')).toContainText('Kept');
  await expect(row).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(row).toBeVisible();
});

test('Move reschedules it to a later day', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  await capture(page, '!pay rent');
  await page.keyboard.press('Enter');
  const row = page.getByTestId('commitment').filter({ hasText: 'pay rent' });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Move' }).click();
  await page.getByLabel('New due day').fill('2026-12-19');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(row).toHaveCount(0);
  await page.goto('/almanac/#/day/2026-12-19');
  await expect(page.getByTestId('commitment').filter({ hasText: 'pay rent' })).toContainText('Due Sat 19 Dec');
});

test('an overdue commitment shows on Today as overdue', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  await capture(page, '!file taxes tomorrow');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Saved: due Tomorrow')).toBeVisible();
  // A day later it is due today; two days later it is overdue.
  await page.clock.setFixedTime(new Date('2026-12-19T04:00:00Z'));
  await page.reload();
  await expect(page.getByTestId('commitment').filter({ hasText: 'file taxes' })).toContainText('Overdue · Due Fri 18 Dec');
});

test('a lone ! cannot be saved', async ({ page }) => {
  await page.goto('/almanac/');
  await capture(page, '!');
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
});

test('swiping right keeps, swiping left opens Move', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  await capture(page, '!water plants');
  await page.keyboard.press('Enter');
  const row = page.getByTestId('commitment').filter({ hasText: 'water plants' });
  await expect(row).toBeVisible();
  const swipe = async (from: number, to: number) => {
    const box = (await row.boundingBox())!;
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + from, y);
    await page.mouse.down();
    await page.mouse.move(box.x + to, y, { steps: 5 });
    await page.mouse.up();
  };
  await swipe(250, 60);
  await expect(page.getByRole('dialog', { name: 'Move commitment' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await swipe(40, 250);
  await expect(row).toHaveCount(0);
});
