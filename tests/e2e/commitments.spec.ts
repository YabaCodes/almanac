import { expect, test, type Locator, type Page } from '@playwright/test';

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

test('tapping a commitment opens Edit commitment: its text can be changed, and Delete has Undo', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  await capture(page, '!call mum');
  await page.keyboard.press('Enter');
  const row = page.getByTestId('commitment').filter({ hasText: 'call mum' });
  await expect(row).toBeVisible();

  await row.getByRole('button', { name: /^call mum/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Edit commitment' });
  await expect(sheet.getByLabel('Text')).toHaveValue('call mum');
  await sheet.getByLabel('Text').fill('call mum and dad');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toHaveCount(0);
  const edited = page.getByTestId('commitment').filter({ hasText: 'call mum and dad' });
  await expect(edited).toContainText('Due Today'); // still an open commitment due today
  await page.reload();
  await expect(edited).toContainText('Due Today');
  await expect(edited.getByRole('button', { name: 'Kept' })).toBeVisible();

  await edited.getByRole('button', { name: /^call mum and dad/ }).click();
  await page.getByRole('dialog', { name: 'Edit commitment' }).getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('status')).toContainText('Deleted');
  await expect(page.getByTestId('commitment')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(edited).toContainText('Due Today');
  await expect(edited.getByRole('button', { name: 'Kept' })).toBeVisible();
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

/** Dispatches one pointer event on `row` (Playwright's mouse is always a mouse pointer). */
async function pointer(row: Locator, type: 'pointerdown' | 'pointerup', pointerType: string, pointerId: number, x: number) {
  await row.evaluate((el, a) => {
    const box = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent(a.type, {
      bubbles: true, pointerId: a.pointerId, pointerType: a.pointerType, clientX: box.x + a.x, clientY: box.y + 20,
    }));
  }, { type, pointerType, pointerId, x });
}

/** A whole gesture by one pointer; `to` may differ in y. */
async function gesture(row: Locator, pointerType: string, from: [number, number], to: [number, number]) {
  await row.evaluate((el, a) => {
    const box = el.getBoundingClientRect();
    const fire = (type: string, x: number, y: number) =>
      el.dispatchEvent(new PointerEvent(type, {
        bubbles: true, pointerId: 7, pointerType: a.pointerType, clientX: box.x + x, clientY: box.y + y,
      }));
    fire('pointerdown', a.from[0], a.from[1]);
    fire('pointerup', a.to[0], a.to[1]);
  }, { pointerType, from, to });
}

async function addRow(page: Page, text: string) {
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  await capture(page, `!${text}`);
  await page.keyboard.press('Enter');
  const row = page.getByTestId('commitment').filter({ hasText: text });
  await expect(row).toBeVisible();
  return row;
}

test('swiping right with a finger keeps, swiping left opens Move', async ({ page }) => {
  const row = await addRow(page, 'water plants');
  await gesture(row, 'touch', [250, 20], [60, 20]);
  await expect(page.getByRole('dialog', { name: 'Move commitment' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await gesture(row, 'touch', [40, 20], [250, 20]);
  await expect(row).toHaveCount(0);
});

test('taps, vertical drags, short drags and mouse drags leave the commitment open', async ({ page }) => {
  const row = await addRow(page, 'sort mail');
  await gesture(row, 'touch', [100, 20], [100, 20]); // tap
  await gesture(row, 'touch', [100, 10], [190, 120]); // 90 px across but mostly vertical
  await gesture(row, 'touch', [100, 20], [170, 20]); // 70 px, under the threshold
  await gesture(row, 'touch', [200, 20], [130, 20]); // 70 px left
  await gesture(row, 'mouse', [40, 20], [160, 20]); // 120 px mouse drag
  await gesture(row, 'pen', [160, 20], [40, 20]);
  await expect(page.getByRole('dialog', { name: 'Move commitment' })).toHaveCount(0);
  await expect(row).toBeVisible();
  await expect(row).toContainText('Due Today');
  await expect(row.getByRole('button', { name: 'Kept' })).toBeVisible();
});

test('a second finger lifting does not count as the first finger swiping', async ({ page }) => {
  const row = await addRow(page, 'fold laundry');
  await pointer(row, 'pointerdown', 'touch', 1, 100);
  await pointer(row, 'pointerdown', 'touch', 2, 250);
  await pointer(row, 'pointerup', 'touch', 2, 250);
  await pointer(row, 'pointerup', 'touch', 1, 100);
  await expect(page.getByRole('dialog', { name: 'Move commitment' })).toHaveCount(0);
  await expect(row).toBeVisible();
  await expect(row.getByRole('button', { name: 'Kept' })).toBeVisible();
});
