import { test, expect, type Page } from '@playwright/test';
import { createHabitViaUi } from './helpers';

interface Row { id: string; day: string; text: string; deletedAt: string | null; extra: Record<string, unknown> }

/** Rows of one IndexedDB store of the app's database, read directly (no app code involved). */
function readStore<T>(page: Page, store: 'entries' | 'outbox'): Promise<T[]> {
  return page.evaluate((name) => new Promise<T[]>((resolve) => {
    const open = indexedDB.open('almanac');
    open.onerror = () => resolve([]);
    open.onsuccess = () => {
      const req = open.result.transaction(name).objectStore(name).getAll();
      req.onsuccess = () => { resolve(req.result as T[]); open.result.close(); };
      req.onerror = () => { resolve([]); open.result.close(); };
    };
  }), store);
}
const dayLines = async (page: Page) =>
  (await readStore<Row>(page, 'entries')).filter((e) => e.extra.dayLine === true);
const DAY_LINE = /One line about today|How was today\?/;

async function createCountHabit(page: Page, name: string, kind: 'Count' | 'Minutes', target: string, unit = ''): Promise<void> {
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByRole('radio', { name: kind }).check();
  await page.getByLabel('Target').fill(target);
  if (unit) await page.getByLabel('Unit').fill(unit);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: name })).toBeVisible();
}

test('a tick fills the ring and the tile, and survives a reload', async ({ page }) => {
  await createHabitViaUi(page, 'Train');
  await page.goto('/almanac/#/today');
  const ring = page.getByRole('button', { name: /^Train: not done/ });
  await ring.click();
  await expect(page.getByRole('button', { name: /^Train: done/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('today-tile')).toHaveAttribute('data-step', '4');
  await page.reload();
  await expect(page.getByRole('button', { name: /^Train: done/ })).toBeVisible();
});

test('tapping a done habit again clears it', async ({ page }) => {
  await createHabitViaUi(page, 'Train');
  await page.goto('/almanac/#/today');
  await page.getByRole('button', { name: /^Train: not done/ }).click();
  await page.getByRole('button', { name: /^Train: done/ }).click();
  await expect(page.getByRole('button', { name: /^Train: not done/ })).toBeVisible();
  await expect(page.getByTestId('today-tile')).toHaveAttribute('data-step', '0');
});

test('the day line asks "How was today?" from 18:00 and until the day ends', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T09:59:00Z')); // 17:59 Taipei
  await page.goto('/almanac/#/today');
  await expect(page.getByLabel('One line about today')).toBeVisible();
  await page.clock.setFixedTime(new Date('2027-01-05T10:00:00Z')); // 18:00
  await page.reload();
  await expect(page.getByLabel('How was today?')).toBeVisible();
  await page.clock.setFixedTime(new Date('2027-01-05T17:30:00Z')); // 01:30, still 5 January's evening
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('5 January');
  await expect(page.getByLabel('How was today?')).toBeVisible();
  await page.clock.setFixedTime(new Date('2027-01-05T20:30:00Z')); // 04:30, a new day
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('6 January');
  await expect(page.getByLabel('One line about today')).toBeVisible();
});

test('the day line saves on Enter, updates in place, and clearing removes it with Undo', async ({ page }) => {
  await page.goto('/almanac/#/today');
  const line = page.getByLabel(DAY_LINE);
  await line.fill('Good day');
  await line.press('Enter');
  await page.waitForTimeout(300); // let the IndexedDB write commit before reloading
  await page.reload();
  await expect(page.getByLabel(DAY_LINE)).toHaveValue('Good day');
  await page.getByLabel(DAY_LINE).fill('Better day');
  await page.getByLabel(DAY_LINE).blur();
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.getByLabel(DAY_LINE)).toHaveValue('Better day');
  await page.getByLabel(DAY_LINE).fill('');
  await page.getByLabel(DAY_LINE).blur();
  await expect(page.getByText('Deleted')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByLabel(DAY_LINE)).toHaveValue('Better day');
  await page.getByLabel(DAY_LINE).fill('');
  await page.getByLabel(DAY_LINE).blur();
  await expect(page.getByText('Deleted')).toBeVisible();
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.getByLabel(DAY_LINE)).toHaveValue('');
});

test('Enter during IME composition does not end the day line', async ({ page }) => {
  await page.goto('/almanac/#/today');
  const line = page.getByLabel(DAY_LINE);
  await line.fill('ሰላም');
  await line.evaluate((el) => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, bubbles: true, cancelable: true }));
  });
  await expect(line).toBeFocused();
  await page.waitForTimeout(300);
  expect(await dayLines(page)).toEqual([]);
});

test('typed day-line text is saved when the app is hidden, once, even if blur follows', async ({ page }) => {
  await page.goto('/almanac/#/today');
  const line = page.getByLabel(DAY_LINE);
  await line.fill('Phone call cut me off');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(async () => (await dayLines(page)).map((e) => e.text)).toEqual(['Phone call cut me off']);
  await line.blur();
  await page.waitForTimeout(300);
  const [saved] = await dayLines(page);
  expect((await dayLines(page)).length).toBe(1);
  const queued = await readStore<{ rowId: string }>(page, 'outbox');
  expect(queued.filter((o) => o.rowId === saved.id)).toHaveLength(1); // written once
});

test('typed day-line text is saved to its own day when the 04:00 rollover replaces the line', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-05T19:59:00Z') }); // 03:59 Taipei: still 5 January
  await page.goto('/almanac/#/today');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('5 January');
  await page.getByLabel(DAY_LINE).fill('Late, but worth it');
  await page.clock.runFor(2 * 60_000);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('6 January');
  await expect.poll(async () => (await dayLines(page)).map((e) => [e.day, e.text]))
    .toEqual([['2027-01-05', 'Late, but worth it']]);
});

test('a count habit shows progress, taps to its target, and long-press sets a number', async ({ page }) => {
  await createCountHabit(page, 'Read', 'Count', '15', 'pages');
  await page.goto('/almanac/#/today');
  const ring = page.getByRole('button', { name: /^Read: not done/ });
  await expect(ring).toContainText('0 / 15 pages');
  const box = (await ring.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  await expect(page.getByRole('dialog', { name: 'Read' })).toBeVisible();
  await page.getByLabel('Pages').fill('6');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: /^Read: not done/ })).toContainText('6 / 15 pages');
  await expect(page.getByTestId('today-tile')).toHaveAttribute('data-step', '0');
  await page.getByRole('button', { name: /^Read: not done/ }).click(); // tap while partial -> target
  await expect(page.getByRole('button', { name: /^Read: done/ })).toContainText('15 / 15 pages');
});

test('a weekly habit shows its count this week', async ({ page }) => {
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill('Swim');
  await page.getByRole('radio', { name: 'Times a week' }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Swim' })).toBeVisible();
  await page.goto('/almanac/#/today');
  await expect(page.getByRole('button', { name: /^Swim: not done/ })).toContainText('0 of 3 this week');
  await page.getByRole('button', { name: /^Swim: not done/ }).click();
  await expect(page.getByRole('button', { name: /^Swim: done/ })).toContainText('1 of 3 this week');
});

test('with no habits, a link invites adding some', async ({ page }) => {
  await page.goto('/almanac/#/today');
  await page.getByRole('link', { name: 'Add your first habits' }).click();
  await expect(page).toHaveURL(/#\/habits$/);
});

test('the header shows the date, weekday and day of year', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-09-14T06:00:00Z'));
  await page.goto('/almanac/#/today');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('14 September');
  await expect(page.getByText('Tuesday · Day 257 of 365')).toBeVisible();
});

test('the header count matches the tile: a weekly habit not done today is not counted', async ({ page }) => {
  await createHabitViaUi(page, 'Train');
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill('Swim');
  await page.getByRole('radio', { name: 'Times a week' }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Swim' })).toBeVisible();
  await page.goto('/almanac/#/today');
  await expect(page.getByText('0 of 1 done')).toBeVisible();
  await page.getByRole('button', { name: /^Train: not done/ }).click();
  await expect(page.getByText('1 of 1 done')).toBeVisible();
  await expect(page.getByTestId('today-tile')).toHaveAttribute('data-step', '4');
});

test('every habit due today has a ring that can be ticked, seven or more', async ({ page }) => {
  const names = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
  for (const name of names) await createHabitViaUi(page, name);
  await page.goto('/almanac/#/today');
  await expect(page.locator('.ring-name')).toHaveText(names);
  await expect(page.getByText('0 of 7 done')).toBeVisible();
  for (const name of names) {
    await page.getByRole('button', { name: new RegExp(`^${name}: not done`) }).click();
    await expect(page.getByRole('button', { name: new RegExp(`^${name}: done`) })).toBeVisible();
  }
  await expect(page.getByText('7 of 7 done')).toBeVisible();
  await expect(page.getByTestId('today-tile')).toHaveAttribute('data-step', '4');
});

test('scheduled habits are listed before weekly ones', async ({ page }) => {
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill('Swim');
  await page.getByRole('radio', { name: 'Times a week' }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  // Wait for the save to land before navigating; WebKit can reload on the next goto and abort the write.
  await expect(page.getByRole('listitem').filter({ hasText: 'Swim' })).toBeVisible();
  await createHabitViaUi(page, 'Train');
  await page.goto('/almanac/#/today');
  const names = page.locator('.ring-name');
  await expect(names).toHaveText(['Train', 'Swim']);
});
