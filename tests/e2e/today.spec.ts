import { test, expect, type Page } from '@playwright/test';
import {
  appDay, createCountHabit, createHabitViaUi, createStreakHabit, habitId, planRow, seedRows,
} from './helpers';

interface Row { id: string; day: string; text: string; deletedAt: string | null; extra: Record<string, unknown> }

/** Rows of one IndexedDB store of the app's database, read directly (no app code involved). */
function readStore<T>(page: Page, store: 'entries' | 'outbox' | 'plans'): Promise<T[]> {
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
const DAY_LINE = 'One line about today';
const row = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${name}: `) });

async function longPress(page: Page, target: ReturnType<Page['getByRole']>): Promise<void> {
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' })); // clear of the fixed tab bar
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
}

test.describe('the first launch', () => {
  test('nothing set up: the day card invites adding habits and nothing shows 0%', async ({ page }) => {
    await page.goto('/almanac/#/today');
    const card = page.getByTestId('day-card');
    await expect(card.getByRole('heading', { level: 1 })).toHaveText('Fresh start. Nothing logged yet.');
    await expect(card).toContainText('Habits you tick off each day will live here.');
    await expect(page.getByTestId('readiness')).toHaveText('No data yet');
    await expect(page.getByTestId('curve-avg')).toHaveText('7-day avg: No data yet');
    await expect(page.getByRole('main')).not.toContainText(/(?<!\d)0%/);
    await expect(page.getByRole('main')).not.toContainText('Hydration');
    await card.getByRole('link', { name: 'Add your first habits' }).click();
    await expect(page).toHaveURL(/#\/habits$/);
  });
});

test.describe('the day card, Daily Rhythm and the curve', () => {
  test('habits created but nothing logged: no data yet, and nothing shows 0%', async ({ page }) => {
    await createHabitViaUi(page, 'Read');
    await createHabitViaUi(page, 'Walk');
    await page.goto('/almanac/#/today');
    const card = page.getByTestId('day-card');
    await expect(card).toContainText('0/2 done');
    await expect(card.getByRole('heading', { level: 1 })).toHaveText('Fresh start. Nothing logged yet.');
    await expect(page.getByTestId('readiness')).toHaveText('No data yet');
    await expect(page.getByTestId('curve-avg')).toHaveText('7-day avg: No data yet');
    await expect(page.getByRole('main')).not.toContainText(/(?<!\d)0%/);
    await expect(page.getByTestId('trail-streak')).toHaveText(['', '']); // no streak yet: no "0d"
  });

  test("on the first logged day the curve's now dot shows beside its chip, at 100% and at 0%", async ({ page }) => {
    const apart = async () => {
      const dot = (await page.locator('.t-curve-now').boundingBox())!;
      const chip = (await page.getByTestId('curve-now').boundingBox())!;
      return dot.y + dot.height <= chip.y || chip.y + chip.height <= dot.y
        || dot.x + dot.width <= chip.x || chip.x + chip.width <= dot.x;
    };
    await createHabitViaUi(page, 'Read');
    await page.goto('/almanac/#/today');
    await row(page, 'Read').click();
    await expect(page.getByTestId('curve-now')).toHaveText('100% now');
    await expect(page.locator('.t-curve-now')).toBeVisible();
    expect(await apart()).toBe(true);
    await row(page, 'Read').click(); // cleared
    await createStreakHabit(page, 'No sugar');
    await page.goto('/almanac/#/today');
    await page.getByRole('button', { name: 'Slipped' }).click(); // logged, at 0%
    await expect(page.getByTestId('curve-now')).toHaveText('0% now');
    await expect(page.locator('.t-curve-now')).toBeVisible();
    expect(await apart()).toBe(true);
  });

  test('a tick moves the count, the headline, the readiness and the curve, and survives a reload', async ({ page }) => {
    await createHabitViaUi(page, 'Read');
    await createHabitViaUi(page, 'Walk');
    await page.goto('/almanac/#/today');
    const card = page.getByTestId('day-card');
    await expect(card).toContainText('0/2 done');
    await expect(card).toContainText('Next: Read.');
    await expect(page.getByTestId('readiness')).toHaveText('No data yet');
    await expect(page.getByTestId('curve-now')).toHaveCount(0); // nothing logged: today has no point yet

    await card.getByRole('button', { name: 'Log Read →' }).click();
    await expect(row(page, 'Read')).toHaveAttribute('aria-pressed', 'true');
    await expect(card).toContainText('1/2 done');
    await expect(card.getByRole('heading', { level: 1 })).toHaveText('Steady momentum. Readiness is 50%.');
    await expect(card).toContainText('Read banked. Next: Walk.');
    await expect(page.getByTestId('readiness')).toHaveText('50%');
    await expect(page.getByTestId('curve-now')).toHaveText('50% now');

    await row(page, 'Walk').click();
    await expect(card.getByRole('heading', { level: 1 })).toHaveText('Day complete. Readiness is 100%.');
    await page.reload();
    await expect(page.getByTestId('day-card')).toContainText('2/2 done');
    await expect(page.getByTestId('readiness')).toHaveText('100%');
  });

  test('the curve switches between the week and the month', async ({ page }) => {
    await createHabitViaUi(page, 'Read');
    await page.goto('/almanac/#/today');
    await row(page, 'Read').click();
    const week = page.getByRole('button', { name: 'Week' });
    const month = page.getByRole('button', { name: 'Month' });
    await expect(week).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('curve-avg')).toHaveText('7-day avg: 100%');
    await expect(page.locator('.t-curve-svg')).toHaveAttribute('data-points', '7');
    await month.click();
    await expect(month).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('curve-avg')).toHaveText('30-day avg: 100%');
    await expect(page.locator('.t-curve-svg')).toHaveAttribute('data-points', '30');
  });

  test('60s Check-in opens the Daily Check-in; saving shows mood and energy, and opens with them again', async ({ page }) => {
    await page.goto('/almanac/#/today');
    await expect(page.getByTestId('mood-energy')).toHaveText('No check-in yet');
    await page.getByRole('button', { name: '60s Check-in' }).first().click();
    const sheet = page.getByRole('dialog', { name: 'Daily Check-in' });
    await expect(sheet.getByRole('button', { name: 'Save' })).toBeDisabled();
    await sheet.getByRole('group', { name: 'Mood' }).getByRole('radio', { name: '4' }).check();
    await sheet.getByRole('group', { name: 'Energy' }).getByRole('radio', { name: '3' }).check();
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(sheet).toHaveCount(0);
    await expect(page.getByTestId('mood-energy')).toHaveText('Mood 4/5 · Energy 3/5');
    await page.getByRole('button', { name: '60s Check-in' }).first().click();
    await expect(sheet.getByRole('group', { name: 'Mood' }).getByRole('radio', { name: '4' })).toBeChecked();
    await sheet.getByRole('group', { name: 'Energy' }).getByRole('radio', { name: '5' }).check();
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByTestId('mood-energy')).toHaveText('Mood 4/5 · Energy 5/5');
    const reviews = (await readStore<Row & { type: string }>(page, 'entries')).filter((e) => e.type === 'review');
    expect(reviews).toHaveLength(1); // saving again updated the day's check-in
  });
});

test.describe('water and steps', () => {
  test('+1 Cup raises the cups and fills the glass; − stops at 0', async ({ page }) => {
    await createCountHabit(page, 'Water', 'Count', '8', 'cups');
    await page.goto('/almanac/#/today');
    const count = page.getByTestId('water-count');
    const glass = page.getByTestId('glass-liquid');
    const minus = page.getByRole('button', { name: 'Remove a cup of Water' });
    await expect(count).toHaveText('0 / 8 cups');
    await expect(minus).toBeDisabled();
    await expect(glass).toHaveAttribute('style', /height: 0%/);
    await page.getByRole('button', { name: '+1 Cup' }).click();
    await page.getByRole('button', { name: '+1 Cup' }).click();
    await expect(count).toHaveText('2 / 8 cups');
    await expect(glass).toHaveAttribute('style', /height: 25%/);
    await minus.click();
    await expect(count).toHaveText('1 / 8 cups');
    await minus.click();
    await expect(count).toHaveText('0 / 8 cups');
    await expect(minus).toBeDisabled();
    await page.reload();
    await expect(page.getByTestId('water-count')).toHaveText('0 / 8 cups');
    // Water is not a trail row: it has its own card.
    await expect(row(page, 'Water')).toHaveCount(0);
  });

  test('water with no target: no "/ 0", and the glass fills toward 8 cups', async ({ page }) => {
    await page.goto('/almanac/#/today');
    const from = await appDay(page, -30);
    await seedRows(page, 'habits', [{
      id: 'h-water', name: 'Water', icon: 'droplet', color: null, kind: 'count', target: null, unit: 'cups', sort: 1, archivedAt: null,
    }]);
    await seedRows(page, 'habitSchedules', [{ id: 's-water', habitId: 'h-water', effectiveFrom: from, rule: { type: 'daily' } }]);
    await page.reload();
    const count = page.getByTestId('water-count');
    await expect(count).toHaveText('0 cups');
    await page.getByRole('button', { name: '+1 Cup' }).click();
    await page.getByRole('button', { name: '+1 Cup' }).click();
    await expect(count).toHaveText('2 cups');
    await expect(page.getByTestId('glass-liquid')).toHaveAttribute('style', /height: 25%/);
    await expect(page.locator('.t-tile').filter({ hasText: 'Water' }).locator('dd')).toHaveText('2');
  });

  test('+2,500 and −1k change the steps, never below 0; the number can be typed', async ({ page }) => {
    await createCountHabit(page, 'Steps', 'Count', '8000', 'steps');
    await page.goto('/almanac/#/today');
    const steps = page.getByTestId('steps-count');
    const less = page.getByRole('button', { name: '−1k' });
    const tile = page.locator('.t-tile').filter({ hasText: 'Steps' }).locator('dd');
    await expect(steps).toHaveText('0');
    expect((await steps.boundingBox())!.width).toBeGreaterThanOrEqual(44); // a 44 px target even at "0"
    await expect(tile).toHaveText('0'); // not "0k"
    await expect(less).toBeDisabled();
    await page.getByRole('button', { name: '+2,500' }).click();
    await expect(steps).toHaveText('2,500');
    await expect(tile).toHaveText('2.5k');
    await page.getByRole('button', { name: '+1,000' }).click();
    await expect(steps).toHaveText('3,500');
    for (const left of ['2,500', '1,500', '500', '0']) {
      await less.click();
      await expect(steps).toHaveText(left);
    }
    await expect(less).toBeDisabled();
    await steps.click();
    let sheet = page.getByRole('dialog', { name: 'Steps' });
    await sheet.getByLabel('Steps').fill('850');
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(steps).toHaveText('850');
    await expect(tile).toHaveText('850');
    await steps.click();
    sheet = page.getByRole('dialog', { name: 'Steps' });
    await sheet.getByLabel('Steps').fill('9120');
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(steps).toHaveText('9,120');
    await expect(page.locator('.t-steps-ring')).toHaveAttribute('aria-label', '100% of 8,000 steps');
  });
});

test.describe('habit trails and streaks', () => {
  test('a trail row has seven dots and the current streak; ticking adds today', async ({ page }) => {
    await createHabitViaUi(page, 'Read');
    await page.goto('/almanac/#/today');
    const read = row(page, 'Read');
    await expect(read.getByTestId('trail-dots').locator('span')).toHaveCount(7);
    await expect(read.getByTestId('trail-streak')).toHaveText(''); // no streak: no "0d"
    await expect(read.locator('[data-today="true"]')).toHaveAttribute('data-on', 'false');
    await read.click();
    await expect(read.locator('[data-today="true"]')).toHaveAttribute('data-on', 'true');
    await expect(read.getByTestId('trail-streak')).toHaveText('1d');
    await read.click(); // tapping a done habit again clears it
    await expect(read).toHaveAttribute('aria-pressed', 'false');
    await expect(read.getByTestId('trail-streak')).toHaveText('');
  });

  test('the streak card: Held, Slipped, and a second tap clears the day', async ({ page }) => {
    await createStreakHabit(page, 'No sugar');
    await page.goto('/almanac/#/today');
    const card = page.getByTestId('streak-card');
    const held = card.getByRole('button', { name: 'Held' });
    const slipped = card.getByRole('button', { name: 'Slipped' });
    await expect(card).toContainText('No sugar');
    await expect(card.getByTestId('streak-days')).toHaveText('0');
    await expect(card).toContainText('Best 0d · 7 to 7d');
    await held.click();
    await expect(held).toHaveAttribute('aria-pressed', 'true');
    await expect(card.getByTestId('streak-days')).toHaveText('1');
    await expect(card.locator('.t-streak-unit')).toHaveText('day');
    await expect(page.getByTestId('day-card')).toContainText('1/1 done');
    await slipped.click();
    await expect(slipped).toHaveAttribute('aria-pressed', 'true');
    await expect(held).toHaveAttribute('aria-pressed', 'false');
    await expect(card.getByTestId('streak-days')).toHaveText('0');
    await expect(page.getByTestId('day-card')).toContainText('0/1 done');
    await expect(page.getByTestId('day-card').getByRole('heading', { level: 1 })).toHaveText('Warming up. Readiness is 0%.');
    await slipped.click();
    await expect(slipped).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('day-card').getByRole('heading', { level: 1 })).toHaveText('Fresh start. Nothing logged yet.');
  });

  test('a streak habit never opens the number sheet on a long press, in the Day view either', async ({ page }) => {
    await createStreakHabit(page, 'No sugar');
    await page.goto(`/almanac/#/day/${await appDay(page)}`);
    const ring = page.getByRole('button', { name: /^No sugar: not done/ });
    await longPress(page, ring);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^No sugar: done/ })).toBeVisible(); // it was a tap: held
  });

  test('a count habit shows progress, taps to its target, and long-press types a number', async ({ page }) => {
    await createCountHabit(page, 'Read', 'Count', '15', 'pages');
    await page.goto('/almanac/#/today');
    await expect(row(page, 'Read')).toContainText('0 / 15 pages');
    await longPress(page, row(page, 'Read'));
    const sheet = page.getByRole('dialog', { name: 'Read' });
    await sheet.getByLabel('Pages').fill('6');
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(row(page, 'Read')).toContainText('6 / 15 pages');
    await expect(row(page, 'Read')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('readiness')).toHaveText('40%'); // 6 of 15 counts as 0.4 of a habit
    await row(page, 'Read').click(); // tap while partial -> target
    await expect(row(page, 'Read')).toContainText('15 / 15 pages');
    await expect(row(page, 'Read')).toHaveAttribute('aria-pressed', 'true');
  });

  test('a weekly habit shows its count this week, after the scheduled ones', async ({ page }) => {
    await page.goto('/almanac/#/habits');
    await page.getByRole('button', { name: 'New habit' }).click();
    await page.getByLabel('Name').fill('Swim');
    await page.getByRole('radio', { name: 'Times a week' }).check();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: 'Swim' })).toBeVisible();
    await createHabitViaUi(page, 'Train');
    await page.goto('/almanac/#/today');
    await expect(page.locator('.t-trail-name')).toHaveText(['Train', 'Swim']);
    await expect(row(page, 'Swim')).toContainText('0 of 3 this week');
    await expect(page.getByTestId('day-card')).toContainText('0/1 done'); // not done: not counted
    await row(page, 'Swim').click();
    await expect(row(page, 'Swim')).toContainText('1 of 3 this week');
    await expect(page.getByTestId('day-card')).toContainText('1/2 done');
  });

  test('every habit due today has a row that can be ticked, seven or more', async ({ page }) => {
    const names = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
    for (const name of names) await createHabitViaUi(page, name);
    await page.goto('/almanac/#/today');
    await expect(page.locator('.t-trail-name')).toHaveText(names);
    for (const name of names) {
      await row(page, name).click();
      await expect(row(page, name)).toHaveAttribute('aria-pressed', 'true');
    }
    await expect(page.getByTestId('day-card')).toContainText('7/7 done');
  });
});

test.describe("Today's Rhythm, savings and the next trip", () => {
  test('blocks run in time order with NEXT on the first open one', async ({ page }) => {
    await createHabitViaUi(page, 'Read');
    await createHabitViaUi(page, 'Walk');
    const read = await habitId(page, 'Read');
    const walk = await habitId(page, 'Walk');
    await seedRows(page, 'plans', [
      planRow('r-eve', 'rhythm', 'Wind down', { time: '21:30', note: '', habitIds: [], checkin: true }, 3),
      planRow('r-am', 'rhythm', 'Morning pages', { time: '06:30', note: 'Slow start', habitIds: [read], checkin: false }, 1),
      planRow('r-pm', 'rhythm', 'Outside', { time: '17:30', note: '', habitIds: [walk], checkin: false }, 2),
    ]);
    await page.goto('/almanac/#/today');
    await page.reload();
    const blocks = page.getByTestId('rhythm-block');
    await expect(blocks).toHaveCount(3);
    await expect(blocks.locator('.t-block-time')).toHaveText(['06:30', '17:30', '21:30']);
    await expect(blocks.nth(0)).toHaveAttribute('data-next', 'true');
    await expect(blocks.nth(0)).toContainText('Next');
    await expect(blocks.nth(1)).toContainText('Walk'); // no note: its habits
    await expect(page.getByTestId('day-card')).toContainText('Next: Morning pages.');

    await page.getByTestId('day-card').getByRole('button', { name: 'Log Read →' }).click();
    await expect(blocks.nth(0)).toHaveAttribute('data-done', 'true');
    await expect(blocks.nth(1)).toHaveAttribute('data-next', 'true');
    await expect(blocks.nth(0)).not.toContainText('Next');
    await row(page, 'Walk').click();
    await expect(blocks.nth(2)).toHaveAttribute('data-next', 'true');
    await expect(page.getByTestId('day-card').getByRole('button', { name: '60s Check-in →' })).toBeVisible();
  });

  test('the savings card adds by its step with Undo, and counts down to the next trip', async ({ page }) => {
    await page.goto('/almanac/#/today');
    await expect(page.getByTestId('next-trip')).toContainText('No trip planned');
    const start = await appDay(page, 23);
    await seedRows(page, 'plans', [planRow('m-1', 'money', 'Rainy day fund', { target: 1000, currency: 'USD', step: 50, saved: 100 })]);
    await seedRows(page, 'entries', [{
      id: 'trip-1', type: 'trip', day: start, time: '09:00', tz: 'Asia/Taipei', text: 'Lisbon', tags: [], people: [], place: null,
      photoIds: [], goalIds: [], habitId: null, value: null, extra: { startDay: start, endDay: start, countries: [] },
    }]);
    await page.reload();
    const amount = page.getByTestId('savings-amount');
    await expect(amount).toHaveText('100 USD');
    await expect(page.getByRole('main')).toContainText('Goal: 1,000 USD (10%)');
    await expect(page.getByTestId('next-trip')).toContainText('Lisbon');
    await expect(page.getByTestId('next-trip').getByRole('link')).toHaveText('23d →');
    await page.getByRole('button', { name: 'Add 50 USD to Rainy day fund' }).click();
    await expect(amount).toHaveText('150 USD');
    await expect(page.getByText('Added 50 to Rainy day fund')).toBeVisible();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(amount).toHaveText('100 USD');
  });
});

test.describe('One line about today', () => {
  test("shows the line of the day before under today's", async ({ page }) => {
    const yesterday = await (async () => { await page.goto('/almanac/#/today'); return appDay(page, -1); })();
    await page.goto(`/almanac/#/day/${yesterday}`);
    await page.getByLabel('One line about this day').fill('Long walk, early night');
    await page.getByLabel('One line about this day').press('Enter');
    await expect.poll(async () => (await dayLines(page)).map((e) => e.day)).toEqual([yesterday]);
    await page.goto('/almanac/#/today');
    await expect(page.getByLabel(DAY_LINE)).toHaveValue('');
    await expect(page.getByRole('list', { name: 'The days before' })).toContainText('Long walk, early night');
  });

  test('Sort it → files a capture as a note on Today', async ({ page }) => {
    await page.goto('/almanac/#/today');
    const capture = page.getByPlaceholder('Clear your head: e.g. dinner with @family #home');
    await capture.fill('dinner with @family #home');
    await page.getByRole('button', { name: 'Sort it →' }).click();
    await expect(page.getByText('Saved to Today')).toBeVisible();
    await expect(capture).toHaveValue('');
    await expect(page.locator('.t-entries .entry-list li')).toHaveCount(1);
    await expect(page.locator('.t-entries')).toContainText('dinner with @family #home');
    const notes = (await readStore<Row & { type: string; tags: string[]; people: string[] }>(page, 'entries')).filter((e) => e.type === 'note');
    expect(notes.map((n) => [n.text, n.tags, n.people])).toEqual([['dinner with @family #home', ['home'], ['family']]]);
  });

  test('the line asks "How was today?" from 18:00 and until the day ends', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-01-05T09:59:00Z')); // 17:59 Taipei
    await page.goto('/almanac/#/today');
    await expect(page.getByLabel(DAY_LINE)).toHaveAttribute('placeholder', 'What is worth remembering about today?');
    await page.clock.setFixedTime(new Date('2027-01-05T10:00:00Z')); // 18:00
    await page.reload();
    await expect(page.getByLabel(DAY_LINE)).toHaveAttribute('placeholder', 'How was today?');
    await page.clock.setFixedTime(new Date('2027-01-05T17:30:00Z')); // 01:30, still 5 January's evening
    await page.reload();
    await expect(page.getByTestId('today-date')).toHaveText('Tuesday · 5 Jan 2027');
    await expect(page.getByLabel(DAY_LINE)).toHaveAttribute('placeholder', 'How was today?');
    await page.clock.setFixedTime(new Date('2027-01-05T20:30:00Z')); // 04:30, a new day
    await page.reload();
    await expect(page.getByTestId('today-date')).toHaveText('Wednesday · 6 Jan 2027');
    await expect(page.getByLabel(DAY_LINE)).toHaveAttribute('placeholder', 'What is worth remembering about today?');
  });

  test('the line saves on Enter, updates in place, and clearing removes it with Undo', async ({ page }) => {
    await page.goto('/almanac/#/today');
    const line = page.getByLabel(DAY_LINE);
    await line.fill('Good day');
    await line.press('Enter');
    await expect.poll(async () => (await dayLines(page)).map((e) => e.text)).toEqual(['Good day']);
    await page.reload();
    await expect(page.getByLabel(DAY_LINE)).toHaveValue('Good day');
    await page.getByLabel(DAY_LINE).fill('Better day');
    await page.getByLabel(DAY_LINE).blur();
    await expect.poll(async () => (await dayLines(page)).map((e) => e.text)).toEqual(['Better day']);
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
    await expect.poll(async () => (await dayLines(page)).filter((e) => e.deletedAt === null)).toEqual([]);
    await page.reload();
    await expect(page.getByLabel(DAY_LINE)).toHaveValue('');
  });

  test('Enter during IME composition does not end the line', async ({ page }) => {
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

  test('typed text is saved when the app is hidden, once, even if blur follows', async ({ page }) => {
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

  test('typed text is saved to its own day when the 04:00 rollover replaces the line', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-01-05T19:59:00Z') }); // 03:59 Taipei: still 5 January
    await page.goto('/almanac/#/today');
    await expect(page.getByTestId('today-date')).toHaveText('Tuesday · 5 Jan 2027');
    await page.getByLabel(DAY_LINE).fill('Late, but worth it');
    await page.clock.runFor(2 * 60_000);
    await expect(page.getByTestId('today-date')).toHaveText('Wednesday · 6 Jan 2027');
    await expect.poll(async () => (await dayLines(page)).map((e) => [e.day, e.text]))
      .toEqual([['2027-01-05', 'Late, but worth it']]);
  });
});

test.describe('layout', () => {
  test('on the phone the cards stack in the mockup order', async ({ page }) => {
    await page.goto('/almanac/#/today');
    await expect(page.getByTestId('day-card')).toBeVisible();
    const tops = await page.locator('.t-grid > section').evaluateAll((els) => els.map((e) => [e.className, e.getBoundingClientRect().top]));
    const order = tops.map(([c]) => /t-(day|rhythm|curve|habits|today-rhythm|savings|oneline|entries)\b/.exec(c as string)?.[1]);
    expect(order).toEqual(['day', 'rhythm', 'curve', 'habits', 'today-rhythm', 'savings', 'oneline', 'entries']);
    const ys = tops.map(([, y]) => y as number);
    expect([...ys].sort((a, b) => a - b)).toEqual(ys);
  });

  test.describe('wide screen', () => {
    test.use({ viewport: { width: 1440, height: 900 }, hasTouch: false, isMobile: false });

    test('the cards sit in a bento grid: day, rhythm and curve share the first row', async ({ page }) => {
      await page.goto('/almanac/#/today');
      await expect(page.getByTestId('day-card')).toBeVisible();
      const box = async (sel: string) => (await page.locator(sel).boundingBox())!;
      const [day, rhythm, curve, savings, oneline] = await Promise.all(['.t-day', '.t-rhythm', '.t-curve', '.t-savings', '.t-oneline'].map(box));
      expect(Math.abs(day.y - rhythm.y)).toBeLessThan(1);
      expect(Math.abs(day.y - curve.y)).toBeLessThan(1);
      expect(day.x).toBeLessThan(rhythm.x);
      expect(rhythm.x).toBeLessThan(curve.x);
      expect(day.width).toBeGreaterThan(rhythm.width);
      expect(Math.abs(savings.y - oneline.y)).toBeLessThan(1);
    });
  });
});
