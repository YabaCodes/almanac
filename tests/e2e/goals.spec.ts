import { test, expect, type Page } from '@playwright/test';

// A fixed clock: noon in Taipei on 12 May 2027 (the plan year), so the year labels never depend on the real date.
test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2027-05-12T04:00:00Z')); });

async function openForm(page: Page, type: 'Money' | 'Progress' | 'Monthly' | 'Every 2 months') {
  await page.getByRole('button', { name: 'Add goal' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: type, exact: true }).click();
  return sheet;
}

test('no goals shows the empty state and the four goal types', async ({ page }) => {
  await page.goto('/almanac/#/goals');
  await expect(page.getByText('NORTH STAR & LEDGER')).toBeVisible();
  await expect(page.getByText('No goals yet. Add one.')).toBeVisible();
  await page.getByRole('button', { name: 'Add goal' }).click();
  const sheet = page.getByRole('dialog');
  for (const t of ['Money', 'Progress', 'Monthly', 'Every 2 months']) await expect(sheet.getByRole('button', { name: t, exact: true })).toBeVisible();
});

test('a money goal: serif amounts, quarter marks, + and − by its step with Undo, never below 0', async ({ page }) => {
  await page.goto('/almanac/#/goals');
  const sheet = await openForm(page, 'Money');
  await sheet.getByLabel('Title').fill('Rainy day');
  await sheet.getByLabel('Target').fill('1000');
  await sheet.getByLabel('Step').fill('250');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toBeHidden();

  const card = page.getByTestId('goal-money');
  await expect(card.getByRole('heading', { name: 'Rainy day' })).toBeVisible();
  await expect(card).toContainText('0 / 1,000 NTD');
  for (const m of ['Q1', 'Q2', 'Q3', 'Q4']) await expect(card).toContainText(m);
  await expect(card.locator('.goal-mark-v')).toHaveText(['250', '500', '750', '1k']);
  await expect(card.getByRole('button', { name: '−250' })).toBeDisabled();

  await card.getByRole('button', { name: '+250' }).click();
  await expect(card).toContainText('250 / 1,000 NTD');
  await expect(page.getByText('Added 250 NTD')).toBeVisible();
  await expect(card.locator('.goal-mark[data-hit="true"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(card).toContainText('0 / 1,000 NTD');

  await card.getByRole('button', { name: '+250' }).click();
  await card.getByRole('button', { name: '+250' }).click();
  await expect(card).toContainText('500 / 1,000 NTD');
  await card.getByRole('button', { name: '−250' }).click();
  await card.getByRole('button', { name: '−250' }).click();
  await expect(card).toContainText('0 / 1,000 NTD');
  await expect(card.getByRole('button', { name: '−250' })).toBeDisabled();
  await expect(card.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
});

test('a progress goal: area · quarter, note, and a 0–100 slider that sticks', async ({ page }) => {
  await page.goto('/almanac/#/goals');
  const sheet = await openForm(page, 'Progress');
  await sheet.getByLabel('Title').fill('Finish the course');
  await sheet.getByLabel('Area').fill('Craft');
  await sheet.getByLabel('Quarter').fill('Q1');
  await sheet.getByLabel('Note').fill('Two modules left');
  await sheet.getByLabel('Percent done').fill('40');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toBeHidden();

  const card = page.getByTestId('goal-progress');
  await expect(card).toContainText('Craft · Q1');
  await expect(card).toContainText('Two modules left');
  await expect(card).toContainText('40%');
  await card.getByRole('slider').fill('75');
  await expect(card).toContainText('75%');
  // wait for the save to land before reloading (the 75% above is the slider's own state)
  await expect.poll(() => page.evaluate(() => new Promise<number | null>((resolve) => {
    const open = indexedDB.open('almanac');
    open.onsuccess = () => {
      const get = open.result.transaction('plans').objectStore('plans').getAll();
      get.onsuccess = () => {
        const row = (get.result as { kind: string; data: { percent?: number } }[]).find((r) => r.kind === 'progress');
        open.result.close();
        resolve(row?.data.percent ?? null);
      };
    };
  }))).toBe(75);
  await page.reload();
  await expect(page.getByTestId('goal-progress')).toContainText('75%');
  await expect(page.getByTestId('goal-progress').getByRole('slider')).toHaveAttribute('max', '100');
});

test('a bad percent is refused with a message', async ({ page }) => {
  await page.goto('/almanac/#/goals');
  const sheet = await openForm(page, 'Progress');
  await sheet.getByLabel('Title').fill('Overshoot');
  await sheet.getByLabel('Percent done').fill('140');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet.getByRole('alert')).toHaveText('Enter a number from 0 to 100.');
  await expect(sheet.getByLabel('Percent done')).toHaveAttribute('aria-invalid', 'true');
  await sheet.getByLabel('Title').fill('');
  await sheet.getByLabel('Percent done').fill('50');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet.getByRole('alert')).toHaveText('Give the goal a title.');
  await expect(sheet.getByText(/Plan data/)).toHaveCount(0);
});

test('a monthly obligation has twelve chips and an n/12 count; every 2 months has six pairs and n/6', async ({ page }) => {
  await page.goto('/almanac/#/goals');
  let sheet = await openForm(page, 'Monthly');
  await sheet.getByLabel('Title').fill('Call home');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toBeHidden();
  sheet = await openForm(page, 'Every 2 months');
  await sheet.getByLabel('Title').fill('Pay dues');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toBeHidden();

  const monthly = page.getByTestId('goal-obligation').filter({ hasText: 'Call home' });
  await expect(monthly.locator('.goal-chip')).toHaveCount(12);
  await expect(monthly.locator('.goal-chip')).toHaveText(['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']);
  await expect(monthly).toContainText('0/12');
  await monthly.getByRole('button', { name: 'March' }).click();
  await monthly.getByRole('button', { name: 'January' }).click();
  await expect(monthly).toContainText('2/12');
  await expect(monthly.getByRole('button', { name: 'March' })).toHaveAttribute('aria-pressed', 'true');
  await monthly.getByRole('button', { name: 'March' }).click();
  await expect(monthly).toContainText('1/12');

  const pairs = page.getByTestId('goal-obligation').filter({ hasText: 'Pay dues' });
  await expect(pairs.locator('.goal-chip')).toHaveCount(6);
  await expect(pairs).toContainText('0/6');
  await pairs.getByRole('button', { name: 'March to April' }).click();
  await expect(pairs).toContainText('1/6');
  await expect(pairs).toContainText('Every 2 months');
});

test('archiving asks first, then offers Undo', async ({ page }) => {
  await page.goto('/almanac/#/goals');
  const sheet = await openForm(page, 'Monthly');
  await sheet.getByLabel('Title').fill('Stretch');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toBeHidden();
  await page.getByRole('button', { name: 'Edit Stretch' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive' }).click();
  await page.getByRole('alertdialog').or(page.locator('dialog.confirm')).getByRole('button', { name: 'Archive' }).click();
  await expect(page.getByText('Goal archived')).toBeVisible();
  await expect(page.getByTestId('goal-obligation')).toHaveCount(0);
  await expect(page.getByText('No goals yet. Add one.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByTestId('goal-obligation')).toHaveCount(1);
});

test('in December Goals plans next year: the title and the obligation months are 2027', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-20T04:00:00Z'));
  await page.goto('/almanac/#/goals');
  await expect(page.getByRole('heading', { level: 1, name: '2027 Goals & Commitments' })).toBeVisible();
  const sheet = await openForm(page, 'Monthly');
  await sheet.getByLabel('Title').fill('Call home');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toBeHidden();
  const card = page.getByTestId('goal-obligation');
  await card.getByRole('button', { name: 'January' }).click();
  await expect(card).toContainText('1/12');
  // In January 2027 the same chip is still ticked: it was 2027's January all along.
  await page.clock.setFixedTime(new Date('2027-01-15T04:00:00Z'));
  await page.reload();
  await expect(page.getByTestId('goal-obligation')).toContainText('1/12');
  await expect(page.getByTestId('goal-obligation').getByRole('button', { name: 'January' })).toHaveAttribute('aria-pressed', 'true');
});
