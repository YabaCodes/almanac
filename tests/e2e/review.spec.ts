import { expect, test, type Page } from '@playwright/test';

// Taipei: Sunday 20 December noon (seeding), Sunday 27 December 10:00, and 02:00 that day (still Saturday).
const SEED = new Date('2026-12-20T04:00:00Z');
const SUNDAY = new Date('2026-12-27T02:00:00Z');
const SUNDAY_2AM = new Date('2026-12-26T18:00:00Z');
const MONDAY = new Date('2026-12-28T02:00:00Z');
const TUESDAY = new Date('2026-12-29T02:00:00Z');

async function capture(page: Page, line: string) {
  await page.getByRole('button', { name: 'Add an entry' }).click();
  await page.getByLabel('What happened?').fill(line);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Add an entry' })).toBeVisible();
}

async function seed(page: Page) {
  await page.clock.setFixedTime(SEED);
  await page.goto('/almanac/');
  await capture(page, 'swam at the lake');
  await expect(page.getByText('swam at the lake')).toBeVisible();
  await capture(page, '!call mum');
  await expect(page.getByTestId('commitment').filter({ hasText: 'call mum' })).toBeVisible();
}

async function at(page: Page, when: Date) {
  await page.clock.setFixedTime(when);
  await page.goto('/almanac/#/today');
  await page.reload();
}

test('Sunday shows the Weekly review card; saving closes the sheet and the card stays gone', async ({ page }) => {
  await seed(page);
  await at(page, SUNDAY);
  const card = page.getByRole('button', { name: /Weekly review/ });
  await expect(card).toBeVisible();
  await card.click();
  const sheet = page.getByRole('dialog', { name: 'Weekly review' });
  for (const d of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) await expect(sheet.getByText(d, { exact: true })).toBeVisible();
  await expect(sheet.getByLabel('What went well?')).toBeVisible();
  await expect(sheet.getByLabel('What did I learn?')).toBeVisible();
  await expect(sheet.getByLabel('One thing for next week')).toBeVisible();
  await expect(sheet.getByText('call mum')).toBeVisible();
  await expect(sheet.getByRole('radio', { name: 'Carry forward' })).toBeChecked();
  await sheet.getByLabel('What went well?').fill('Shipped it');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(card).toHaveCount(0);
  // the carried commitment now sits on Monday, so it is no longer on Sunday's list
  await expect(page.getByTestId('commitment')).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Today', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Weekly review/ })).toHaveCount(0);
  await expect(page.getByText('Shipped it')).toHaveCount(0); // reviews are never listed
});

test("the review shows the week's moments with photos between the tiles and the prompts; tapping one opens it", async ({ page }) => {
  // Tuesday 22 December, noon: a moment with a photo, filed on that day.
  await page.clock.setFixedTime(new Date('2026-12-22T04:00:00Z'));
  await page.goto('/almanac/');
  await page.getByRole('button', { name: 'Add an entry' }).click();
  await page.getByLabel('What happened?').fill('harbour lights');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Add photo' }).click();
  await (await chooser).setFiles('tests/fixtures/photo.jpg');
  await expect(page.getByRole('button', { name: 'Remove photo' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved to Today')).toBeVisible();

  await at(page, SUNDAY);
  await page.getByRole('button', { name: /Weekly review/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Weekly review' });
  const highlights = sheet.getByRole('list', { name: 'Moments with photos' });
  await expect(highlights.getByRole('button')).toHaveCount(1);
  const thumb = highlights.getByRole('button', { name: 'Open photo from Tue 22 Dec' });
  await expect(thumb.locator('img')).toBeVisible();
  // Measured together: the sheet may still be sliding up.
  const tops = await sheet.evaluate((el) => ['[aria-label="The week"]', '[aria-label="Moments with photos"]', '#review-wentWell']
    .map((sel) => el.querySelector(sel)!.getBoundingClientRect().top));
  expect(tops[0]).toBeLessThan(tops[1]);
  expect(tops[1]).toBeLessThan(tops[2]);

  await thumb.click();
  const viewer = page.getByRole('dialog', { name: 'Photo' });
  await expect(viewer.locator('img')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(viewer).toHaveCount(0);
  await expect(sheet).toBeVisible();
});

test('a review saved on its own Sunday leaves the commitments due that Sunday on Today', async ({ page }) => {
  await seed(page);
  await at(page, SUNDAY);
  await capture(page, '!water plants');
  const row = page.getByTestId('commitment').filter({ hasText: 'water plants' });
  await expect(row).toContainText('Due Today');
  await page.getByRole('button', { name: /Weekly review/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Weekly review' });
  await expect(sheet.getByText('call mum')).toBeVisible(); // overdue since last Sunday: asked about
  await expect(sheet.getByText('water plants')).toHaveCount(0); // due today: not overdue yet
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Weekly review/ })).toHaveCount(0);
  await expect(row).toContainText('Due Today');
  await expect(page.getByTestId('commitment')).toHaveCount(1); // call mum went to Monday
});

test('Release closes the commitment; Cancel saves nothing', async ({ page }) => {
  await seed(page);
  await at(page, SUNDAY);
  await page.getByRole('button', { name: /Weekly review/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Weekly review' });
  await sheet.getByLabel('What went well?').fill('x');
  await sheet.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Weekly review/ })).toBeVisible();
  await page.getByRole('button', { name: /Weekly review/ }).click();
  await expect(page.getByLabel('What went well?')).toHaveValue('');
  await page.getByRole('radio', { name: 'Release' }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('commitment')).toHaveCount(0);
  await at(page, MONDAY);
  await expect(page.getByTestId('commitment')).toHaveCount(0);
});

test('closing the review with an answer typed asks before discarding it; with none it closes at once', async ({ page }) => {
  await at(page, SUNDAY);
  const card = page.getByRole('button', { name: /Weekly review/ });
  await card.click();
  const sheet = page.getByRole('dialog', { name: 'Weekly review' });
  await sheet.getByLabel('What did I learn?').fill('Rest matters');
  await page.keyboard.press('Escape');
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText('Discard your answers?');
  await confirm.getByRole('button', { name: 'Keep editing' }).click();
  await expect(confirm).toHaveCount(0);
  await expect(sheet.getByLabel('What did I learn?')).toHaveValue('Rest matters');

  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(confirm).toContainText('Discard your answers?');
  await confirm.getByRole('button', { name: 'Discard' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(card).toBeVisible(); // nothing was saved

  await card.click();
  await expect(sheet.getByLabel('What did I learn?')).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(confirm).toHaveCount(0);
});

test('at 02:00 on Sunday it is still Saturday: no card; Monday shows it; Tuesday does not', async ({ page }) => {
  await seed(page);
  await at(page, SUNDAY_2AM);
  await expect(page.getByRole('heading', { name: '26 December' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Weekly review/ })).toHaveCount(0);
  await at(page, MONDAY);
  await expect(page.getByRole('button', { name: /Weekly review/ })).toBeVisible();
  await at(page, TUESDAY);
  await expect(page.getByRole('heading', { name: '29 December' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Weekly review/ })).toHaveCount(0);
});

test('Today shows a moment from 7 days ago as "A week ago" and tapping opens that day', async ({ page }) => {
  await page.clock.setFixedTime(SEED);
  await page.goto('/almanac/');
  await page.getByRole('button', { name: 'Add an entry' }).click();
  await page.getByLabel('What happened?').fill('swam at the lake #moment');
  await page.keyboard.press('Enter');
  await expect(page.getByText('swam at the lake')).toBeVisible();
  await at(page, SUNDAY);
  const card = page.getByRole('link', { name: /A week ago/ });
  await expect(card).toContainText('swam at the lake');
  await card.click();
  await expect(page).toHaveURL(/#\/day\/2026-12-20$/);
});
