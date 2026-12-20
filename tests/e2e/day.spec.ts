import { test, expect, type Page } from '@playwright/test';
import { createHabitViaUi, createStreakHabit } from './helpers';

// A fixed clock: noon in Taipei on Wednesday 12 May 2027, so the days below never depend on the real date, time or zone.
const TODAY = '2027-05-12';
test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date(`${TODAY}T04:00:00Z`)); });
const iso = (offset: number) => {
  const d = new Date(`${TODAY}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};
const longDate = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const monthName = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { month: 'long' });

/** A habit's schedule starts the day it was made, so move it back to let earlier days count it. */
function backdateSchedules(page: Page, from: string): Promise<void> {
  return page.evaluate((day) => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('almanac');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('habitSchedules', 'readwrite');
      const store = tx.objectStore('habitSchedules');
      store.openCursor().onsuccess = (ev) => {
        const cur = (ev.target as IDBRequest<IDBCursorWithValue | null>).result;
        if (!cur) return;
        cur.update({ ...cur.value, effectiveFrom: day });
        cur.continue();
      };
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }), from);
}

/** A day's cell in its own month's view. */
async function monthCell(page: Page, day: string) {
  await page.goto(`/almanac/#/month/${day.slice(0, 7)}`);
  return page.locator(`[data-day="${day}"][data-in-month="true"]`);
}

test('an earlier day can be ticked without touching today: its Month cell changes, today\'s does not', async ({ page }) => {
  await createHabitViaUi(page, 'Train');
  await backdateSchedules(page, iso(-30));
  const y = iso(-1);
  const t = iso(0);
  await page.goto(`/almanac/#/day/${y}`);
  await page.reload(); // the schedule was edited behind the app's back
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(longDate(y));
  await expect(page.getByRole('button', { name: /^Train: not done/ })).toBeVisible();
  await expect(page.getByRole('link', { name: `Back to ${monthName(y)}` })).toBeVisible();
  await expect(await monthCell(page, y)).toHaveAttribute('data-step', '0');
  await expect(await monthCell(page, t)).toHaveAttribute('data-step', '0');
  await page.goto(`/almanac/#/day/${y}`);
  await page.getByRole('button', { name: /^Train: not done/ }).click();
  await expect(page.getByRole('button', { name: /^Train: done/ })).toBeVisible();
  await page.goto('/almanac/#/today');
  await expect(page.getByRole('button', { name: /^Train: not done/ })).toBeVisible();
  await expect(await monthCell(page, y)).toHaveAttribute('data-step', '4');
  await expect(await monthCell(page, t)).toHaveAttribute('data-step', '0');
});

test("every day route links back to its month, today's date opened from Month too; the Today tab has no link", async ({ page }) => {
  const today = iso(0);
  await page.goto(`/almanac/#/month/${today.slice(0, 7)}`);
  await page.locator(`[data-day="${today}"]`).click();
  await expect(page).toHaveURL(new RegExp(`#/day/${today}$`));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(longDate(today));
  const back = page.getByRole('link', { name: `Back to ${monthName(today)}` });
  await expect(back).toBeVisible();
  await back.click();
  await expect(page).toHaveURL(new RegExp(`#/month/${today.slice(0, 7)}$`));
  await page.goto('/almanac/#/today');
  await expect(page.getByTestId('day-card')).toBeVisible(); // the Today cards, not the Day view
  await expect(page.getByRole('link', { name: /^Back to / })).toHaveCount(0);
});

test('a future day has no rings', async ({ page }) => {
  await createHabitViaUi(page, 'Train');
  await page.goto(`/almanac/#/day/${iso(1)}`);
  await expect(page.getByText('Nothing to tick yet')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Train:/ })).toHaveCount(0);
});

test('a habit archived today still shows yesterday', async ({ page }) => {
  await createHabitViaUi(page, 'Train');
  await backdateSchedules(page, iso(-30));
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'Edit Train' }).click();
  await page.getByRole('button', { name: 'Archive' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
  await page.getByText('Archived (1)').click();
  await expect(page.getByRole('list', { name: 'Archived habits' })).toContainText('Train');
  await page.goto(`/almanac/#/day/${iso(-1)}`);
  await expect(page.getByRole('button', { name: /^Train: / })).toBeVisible();
  await page.goto('/almanac/#/today');
  await expect(page.getByRole('button', { name: /^Train: / })).toHaveCount(0);
});

test('the Today tab is current on today and on the root, but not on a day', async ({ page }) => {
  await page.goto('/almanac/#/today');
  await expect(page.getByRole('link', { name: 'Today' })).toHaveAttribute('aria-current', 'page');
  await page.goto('/almanac/');
  await expect(page.getByRole('link', { name: 'Today' })).toHaveAttribute('aria-current', 'page');
  await page.goto(`/almanac/#/day/${iso(-1)}`);
  await expect(page.locator('.tabbar [aria-current="page"]')).toHaveCount(0);
});

test('a past streak day can be marked Held, then Slipped, then cleared', async ({ page }) => {
  await createStreakHabit(page, 'No sugar');
  await backdateSchedules(page, iso(-30));
  await page.goto(`/almanac/#/day/${iso(-1)}`);
  await page.reload(); // the schedule was edited behind the app's back
  const ring = page.getByRole('button', { name: /^No sugar:/ });
  await expect(ring).toContainText('Not yet');
  await ring.click();
  await expect(ring).toContainText('Held');
  await expect(ring).toHaveAttribute('aria-pressed', 'true');
  await ring.click();
  await expect(ring).toContainText('Slipped');
  await expect(ring).toHaveAttribute('aria-pressed', 'false');
  await expect(ring).toHaveAccessibleName('No sugar: not done, Slipped');
  await ring.click();
  await expect(ring).toContainText('Not yet');
});
