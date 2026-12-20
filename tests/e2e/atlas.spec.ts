import { test, expect, type Page } from '@playwright/test';

// A fixed clock: noon in Taipei on a day in 2027 (the plan year), so the tests never depend on the real date.
const year = 2027;
test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2027-05-12T04:00:00Z')); });

async function addTrip(page: Page, name: string, start: string, end: string, kind: 'Work' | 'Home' | 'Trip', note = '') {
  await page.getByRole('button', { name: 'Add trip' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Name').fill(name);
  await sheet.getByLabel('First day').fill(start);
  await sheet.getByLabel('Last day').fill(end);
  await sheet.getByText(kind, { exact: true }).click();
  if (note) await sheet.getByLabel('Note').fill(note);
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toBeHidden();
}

test('with no trips the Atlas invites the first journey', async ({ page }) => {
  await page.goto('/almanac/#/atlas');
  await expect(page.getByText('2027 ATLAS')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Journeys & Homecoming/ })).toBeVisible();
  await expect(page.getByText('No trips yet. Add your first journey.')).toBeVisible();
  await expect(page.getByTestId('trip-card')).toHaveCount(0);
});

test('trips become cards and timeline segments with totals, kinds and notes', async ({ page }) => {
  await page.goto('/almanac/#/atlas');
  await addTrip(page, 'Alpha', `${year}-01-10`, `${year}-01-12`, 'Work', 'Plan the sprint');
  await expect(page.getByText('1 Trip · 3 Days')).toBeVisible();
  await addTrip(page, 'Beta', `${year}-03-05`, `${year}-03-05`, 'Home');
  await addTrip(page, 'Gamma', `${year}-06-01`, `${year}-06-02`, 'Trip');
  await expect(page.getByText('3 Trips · 6 Days')).toBeVisible();

  const cards = page.getByTestId('trip-card');
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toContainText('WORK · PLANNING');
  await expect(cards.nth(0)).toContainText('3d');
  await expect(cards.nth(0)).toContainText('Alpha');
  await expect(cards.nth(0)).toContainText('Jan 10 – Jan 12');
  await expect(cards.nth(0)).toContainText('Plan the sprint');
  await expect(cards.nth(0)).toContainText('No prep yet');
  await expect(cards.nth(0)).toContainText('Open dossier →');
  await expect(cards.nth(1)).toContainText('HOME · NORTH STAR');
  await expect(cards.nth(1)).toContainText('1d');
  await expect(cards.nth(2)).toContainText('TRIP');
  await expect(page.locator('.atlas-seg')).toHaveCount(3);
  // a timeline of twelve month ticks
  await expect(page.locator('.atlas-timeline text')).toHaveCount(12);
});

test('the dossier keeps a prep checklist: add, tick, remove with Undo; edit changes kind and dates', async ({ page }) => {
  await page.goto('/almanac/#/atlas');
  await addTrip(page, 'Alpha', `${year}-02-01`, `${year}-02-03`, 'Trip', 'Pack light');
  await page.getByTestId('trip-card').click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading', { name: 'Alpha' })).toBeVisible();
  await expect(sheet.getByText('Pack light')).toBeVisible();
  await expect(sheet.getByText('0/0')).toBeVisible();

  for (const item of ['Passport', 'Charger']) {
    await sheet.getByLabel('New prep item').fill(item);
    await sheet.getByRole('button', { name: 'Add item' }).click();
    await expect(sheet.getByText(item, { exact: true })).toBeVisible();
  }
  await sheet.getByRole('checkbox').first().check();
  await expect(sheet.getByText('1/2')).toBeVisible();

  await sheet.getByRole('button', { name: 'Remove Charger' }).click();
  await expect(page.getByText('Prep item removed')).toBeVisible();
  await expect(sheet.getByText('Charger', { exact: true })).toHaveCount(0);
  // A change made after the remove survives its Undo.
  await sheet.getByRole('checkbox').first().uncheck();
  await expect(sheet.getByText('0/1')).toBeVisible();
  await sheet.getByRole('button', { name: 'Undo' }).click();
  await expect(sheet.getByText('Charger', { exact: true })).toBeVisible();
  await expect(sheet.getByText('0/2')).toBeVisible();
  await expect(sheet.getByRole('checkbox')).toHaveCount(2);
  await sheet.getByRole('checkbox').first().check();
  await expect(sheet.getByText('1/2')).toBeVisible();

  await sheet.getByRole('button', { name: 'Edit trip' }).click();
  const edit = page.getByRole('dialog');
  await expect(edit.getByRole('heading', { name: 'Edit trip' })).toBeVisible();
  await edit.getByText('Work', { exact: true }).click();
  await edit.getByLabel('Last day').fill(`${year}-02-05`);
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(edit).toBeHidden();

  const card = page.getByTestId('trip-card');
  await expect(card).toContainText('WORK · PLANNING');
  await expect(card).toContainText('5d');
  await expect(card).toContainText('Prep 1/2'); // the checklist survived the edit
  await expect(page.getByText('1 Trip · 5 Days')).toBeVisible();
});

test('in December the Atlas plans next year: a next-year trip stays listed and counted', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-20T04:00:00Z')); // noon in Taipei, 20 December 2026
  await page.goto('/almanac/#/atlas');
  await expect(page.getByText('2027 ATLAS')).toBeVisible();
  await addTrip(page, 'Delta', '2027-02-10', '2027-02-12', 'Trip');
  const cards = page.getByTestId('trip-card');
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Delta');
  await expect(cards).toContainText('Feb 10 – Feb 12');
  await expect(page.getByText('1 Trip · 3 Days')).toBeVisible();
  await expect(page.locator('.atlas-seg')).toHaveCount(1);
  await expect(page.getByText('No trips yet. Add your first journey.')).toHaveCount(0);

  // A trip under way this December is listed too, with its year, but it is not part of 2027's totals.
  await addTrip(page, 'Echo', '2026-12-19', '2026-12-22', 'Work');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('Dec 19, 2026 – Dec 22, 2026');
  await expect(page.getByText('1 Trip · 3 Days')).toBeVisible();
  await expect(page.locator('.atlas-seg')).toHaveCount(1);
  await page.reload();
  await expect(cards).toHaveCount(2);
});

test('on a phone the timeline month labels are at least 11 px as drawn', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/almanac/#/atlas');
  await addTrip(page, 'Alpha', `${year}-01-10`, `${year}-01-12`, 'Trip');
  const sizes = await page.locator('.atlas-timeline').evaluate((svg) => {
    const scale = svg.getBoundingClientRect().width / 640;
    return [...svg.querySelectorAll('text')].map((t) => parseFloat(getComputedStyle(t).fontSize) * scale);
  });
  expect(sizes).toHaveLength(12);
  for (const px of sizes) expect(px).toBeGreaterThanOrEqual(11);
});
