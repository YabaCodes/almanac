import { expect, test, type Page } from '@playwright/test';
import { makeState, OWNER, TODAY } from './workspace/account';
import { APP, go, openWorkspace, sheet, type Workspace } from './workspace/open';
import { wholeAccount } from './workspace/server';

// The app's offline worker would carry the page's requests past the test's
// stand-in server on WebKit, where requests it handles cannot be answered
// by a test. With it off, every request is answered here or refused.
test.use({ serviceWorkers: 'block' });

// Training: a workout from start to finish, and where it is kept afterwards.

// Log the three sets of the day's first exercise and finish the session.
async function trainToday(page: Page) {
  await go(page, 'Train', 'Workout');
  await page.locator(`${APP} main button`).filter({ hasText: 'Start workout' }).first().click();
  for (const set of [1, 2, 3]) {
    await sheet(page).getByLabel('weight ' + set).first().fill('60');
    await sheet(page).getByLabel('reps ' + set).first().fill('5');
    await sheet(page).getByRole('button', { name: 'Log set ' + set }).first().click();
  }
  await sheet(page).getByRole('button', { name: 'Finish workout' }).click();
  await sheet(page).getByRole('button', { name: 'Save shortened session' }).click();
}
const settled = (ws: Workspace) => expect.poll(() => wholeAccount(ws.server).sessions.filter((t: any) => t?.status !== 'Active').length, { timeout: 10000 });

test('each exercise that is not open is a tile of its own, ticked once its sets are logged', async ({ page, context }) => {
  test.slow();
  const ws = await openWorkspace(page, context);
  await go(page, 'Train', 'Workout');
  await page.locator(`${APP} main button`).filter({ hasText: 'Start workout' }).first().click();
  const tiles = sheet(page).locator('button.extile');
  await expect(tiles.first()).toContainText('0 / ');
  const count = await tiles.count();
  expect(count).toBeGreaterThan(1);
  const opened = (await sheet(page).locator('.current h3').innerText()).trim();
  for (const set of [1, 2, 3]) {
    await sheet(page).getByLabel('weight ' + set).first().fill('60');
    await sheet(page).getByLabel('reps ' + set).first().fill('5');
    await sheet(page).getByRole('button', { name: 'Log set ' + set }).first().click();
  }
  // Skip the rest timer: its button sits inside the bar, beside the countdown.
  const rest = sheet(page).locator('.rest');
  const skip = rest.getByRole('button', { name: 'Skip rest' });
  const [bar, button] = [await rest.boundingBox(), await skip.boundingBox()];
  expect(button!.x + button!.width).toBeLessThanOrEqual(bar!.x + bar!.width);
  await skip.click();
  // The app has moved on to the next exercise: the one just finished is a
  // ticked tile.
  const done = sheet(page).locator('button.extile.fin');
  await expect(done).toHaveCount(1);
  await expect(done).toContainText(opened);
  await expect(done).toContainText('Done');
  await expect(tiles).toHaveCount(count);
  expect(ws.errors).toEqual([]);
});

test('a finished workout ticks the essential, appears in history and reaches the server whole', async ({ page, context }) => {
  // Many taps in one test, and each waits for its press animation: allow three times the usual time.
  test.slow();
  const ws = await openWorkspace(page, context);
  await trainToday(page);
  await settled(ws).toBe(1);
  // However the server keeps it, the account it holds has the workout, sets and all.
  const kept = wholeAccount(ws.server).sessions[0];
  expect(kept).toMatchObject({ date: TODAY, title: 'Full body B' });
  expect(JSON.stringify(kept)).toContain('"reps":');
  await go(page, 'Train', 'Progress');
  await expect(page.locator(`${APP} main`)).toContainText('Full body B');
  await go(page, 'Today');
  await expect(page.locator(`${APP} .dayplan .tally`)).toContainText('1 of 5');
  expect(ws.errors).toEqual([]);
});

test('@desktop a workout is stored in a row of its own, and a second device loads it', async ({ page, context, browser }) => {
  const ws = await openWorkspace(page, context);
  await trainToday(page);
  await settled(ws).toBe(1);
  // The account document names the workout; the workout itself is a row.
  await expect.poll(() => ws.server.row.payload.workouts?.refs?.length).toBe(1);
  expect(ws.server.row.payload.sessions).toEqual([]);
  const [id, name] = ws.server.row.payload.workouts.refs[0];
  expect(ws.server.parts.get(name)!.id).toBe(id);
  // A later tick sends the account without the workout in it.
  const before = ws.server.saves;
  await go(page, 'Today');
  await page.locator(`${APP} .dayplan .trow`).filter({ hasText: 'Morning prayer' }).locator('button').last().click();
  await expect.poll(() => ws.server.saves).toBe(before + 1);
  expect(ws.server.parts.size).toBe(1);
  expect(JSON.stringify(ws.server.row.payload)).not.toContain('"reps"');

  // Another device, with nothing of its own, signs in to the same account.
  const other = await browser.newContext({ timezoneId: 'Asia/Taipei', locale: 'en-GB' });
  const second = await other.newPage();
  const there = await openWorkspace(second, other, { server: ws.server });
  await go(second, 'Train', 'Progress');
  await expect(second.locator(`${APP} main`)).toContainText('Full body B');
  await go(second, 'Today');
  await expect(second.locator(`${APP} .dayplan .tally`)).toContainText('2 of 5');
  expect(there.errors).toEqual([]);
  await other.close();
});

test('@desktop an account whose server has no workout rows yet saves the workout in the account, as before', async ({ page, context }) => {
  const ws = await openWorkspace(page, context, {});
  ws.server.off.parts = true;
  ws.server.off.copies = true;
  await trainToday(page);
  await expect.poll(() => ws.server.row.payload.sessions.length, { timeout: 10000 }).toBe(1);
  expect(ws.server.row.payload.workouts).toBeUndefined();
  expect(ws.server.parts.size).toBe(0);
  await go(page, 'Train', 'Progress');
  await expect(page.locator(`${APP} main`)).toContainText('Full body B');
  expect(ws.errors).toEqual([]);
});

// The program editor: what a training day holds, and in what order.
const dayB = (page: Page) => sheet(page).locator('.planday').filter({ hasText: 'Full body B' });
// The day's exercises in order. An assertion on this waits for the sheet to show them.
const listed = (page: Page) => dayB(page).locator('.planitem b');
const stored = (ws: Workspace, day: number) => ws.server.row.payload.programs[0].days[day].items.map((i: any) => i.exerciseId);

test('the program editor adds, removes and reorders a day, and the next workout follows it', async ({ page, context }) => {
  // Many taps in one test, and each waits for its press animation: allow three times the usual time.
  test.slow();
  const ws = await openWorkspace(page, context);
  await go(page, 'Train', 'Workout');
  await page.locator(`${APP} main`).getByRole('button', { name: 'Edit program' }).click();
  await expect(listed(page)).toHaveText(['Trap-Bar Deadlift', 'Overhead Press', 'Lat Pulldown', 'Hanging Knee Raise']);
  await dayB(page).getByRole('button', { name: 'Move Overhead Press up' }).click();
  await dayB(page).getByRole('button', { name: /^Remove Lat Pulldown/ }).click();
  await dayB(page).getByRole('button', { name: 'Exercise', exact: true }).click();
  // The chooser leaves out what the day already has.
  await expect(sheet(page).locator('button').filter({ hasText: 'Overhead Press' })).toHaveCount(0);
  await sheet(page).getByLabel(/^Add to Wed/).fill('curl');
  await sheet(page).locator('button').filter({ hasText: 'Dumbbell Curl' }).click();
  await expect(listed(page)).toHaveText(['Overhead Press', 'Trap-Bar Deadlift', 'Hanging Knee Raise', 'Dumbbell Curl']);
  // Nothing is saved until the program is.
  expect(ws.server.saves).toBe(0);
  await sheet(page).getByRole('button', { name: 'Save program' }).click();
  await expect.poll(() => stored(ws, 1), { timeout: 10000 }).toEqual(['press', 'deadlift', 'legraise', 'curl']);
  // The new exercise carries its own defaults; the other days are as they were.
  expect(ws.server.row.payload.programs[0].days[1].items[3]).toMatchObject({ sets: 3, min: 10, max: 15, rest: 75 });
  expect(stored(ws, 0)).toEqual(['squat', 'bench', 'row', 'plank']);
  expect(stored(ws, 2)).toEqual(['lunge', 'bench', 'row', 'curl']);
  // Today's workout starts on the exercise now first, and has the new one.
  await page.locator(`${APP} main button`).filter({ hasText: 'Start workout' }).first().click();
  await expect(sheet(page)).toContainText('Overhead Press');
  await expect(sheet(page)).toContainText('Dumbbell Curl');
  await expect(sheet(page)).not.toContainText('Lat Pulldown');
  expect(ws.errors).toEqual([]);
});

test('a training day cannot be saved with no exercises', async ({ page, context }) => {
  // A day with one exercise, so one removal empties it.
  const state = makeState();
  state.programs[0].days[1].items.length = 1;
  const ws = await openWorkspace(page, context, { state });
  await go(page, 'Train', 'Workout');
  await page.locator(`${APP} main`).getByRole('button', { name: 'Edit program' }).click();
  await dayB(page)
    .getByRole('button', { name: /^Remove Trap-Bar Deadlift/ })
    .click();
  await expect(dayB(page)).toContainText('No exercises in this day.');
  await sheet(page).getByRole('button', { name: 'Save program' }).click();
  await expect(sheet(page).getByRole('alert')).toContainText('Wed has no exercises');
  expect(ws.server.saves).toBe(0);
  // Backing out of the chooser changes nothing either.
  await dayB(page).getByRole('button', { name: 'Exercise', exact: true }).click();
  await sheet(page).getByRole('button', { name: 'Back to program' }).click();
  await expect(dayB(page)).toContainText('No exercises in this day.');
  expect(ws.errors).toEqual([]);
});

test('V4.2 linked checks open the saved session until it is deleted', async ({ page, context }) => {
  test.slow();
  await page.addInitScript(
    (owner) => localStorage.setItem('almanac:appearance:' + owner, JSON.stringify({ v42: true })),
    OWNER,
  );
  const ws = await openWorkspace(page, context);
  await trainToday(page);
  await settled(ws).toBe(1);
  await go(page, 'Today');
  const logged = page.getByRole('button', { name: 'View logged workout' });
  await expect(logged).toHaveAttribute('aria-pressed', 'true');
  await logged.click();
  await expect(sheet(page).getByText('Delete session')).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(sheet(page)).toHaveCount(0);
  await go(page, 'Goals', 'Habits');
  const habit = page.getByRole('button', { name: 'Workout ' + TODAY, exact: true });
  await expect(habit).toHaveAttribute('aria-pressed', 'true');
  await habit.click();
  await sheet(page).getByText('Delete session').click();
  await sheet(page).getByRole('button', { name: 'Keep', exact: true }).click();
  await settled(ws).toBe(1);
  await sheet(page).getByText('Delete session').click();
  await sheet(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await settled(ws).toBe(0);
  await expect(habit).toHaveAttribute('aria-pressed', 'false');
  expect(ws.errors).toEqual([]);
});

for (const move of [true, false])
  test(
    'V4.2 Friday session on Saturday · ' + (move ? 'move and log cardio' : 'backfill Friday'),
    async ({ page, context }) => {
      test.setTimeout(180000);
      await page.addInitScript(
        (owner) => localStorage.setItem('almanac:appearance:' + owner, JSON.stringify({ v42: true })),
        OWNER,
      );
      const ws = await openWorkspace(page, context, { now: '2027-03-20T09:00:00+08:00' });
      await go(page, 'Train', 'Workout');
      const missed = page.locator('.v-catchup');
      await expect(missed).toContainText('Full body C');
      const fri = page.locator('.v-wkbar button').filter({ hasText: '19' });
      const sat = page.locator('.v-wkbar button').filter({ hasText: '20' });
      if (move) {
        await missed.getByRole('button', { name: 'Start today' }).click();
      } else {
        await fri.click();
        await page.locator('.v-workhero').getByRole('button', { name: 'Log for Mar 19' }).click();
      }
      const d = sheet(page);
      await expect(d).toHaveAccessibleName('Workout');
      if (move) {
        await d.getByRole('button', { name: 'Close', exact: true }).click();
        await expect(d).toHaveCount(0);
        await page.getByRole('button', { name: 'Resume workout', exact: true }).click();
      }
      await d.getByLabel('weight 1').first().fill('12');
      await d.getByLabel('reps 1').first().fill('8');
      await d.getByRole('button', { name: 'Log set 1', exact: true }).first().click();
      await d.getByRole('button', { name: 'Finish workout' }).click();
      await d.getByRole('button', { name: 'Save shortened session' }).click();
      await settled(ws).toBe(1);
      const w = wholeAccount(ws.server).sessions[0];
      expect(w.title).toBe('Full body C');
      expect(w.date).toBe(move ? '2027-03-20' : '2027-03-19');
      expect(w.plannedDate).toBe(move ? '2027-03-19' : undefined);
      await expect(d).toHaveCount(0);
      await expect(fri).toHaveAccessibleName(move ? /Moved/ : /Done/);
      await expect(sat).toHaveAccessibleName(move ? /Done/ : /Optional/);
      if (move) {
        await expect(page.locator('.v-workhero')).toContainText('Rescheduled from Fri, Mar 19');
        await page.getByRole('button', { name: 'Log light cardio' }).click();
        await expect(page.getByRole('button', { name: 'Light cardio logged' })).toHaveAttribute(
          'aria-pressed',
          'true',
        );
        await go(page, 'Train', 'Progress');
        await expect(page.locator('.v-giant')).toHaveAccessibleName('1 of 3 training days');
        await expect(page.locator('.v-compact').filter({ hasText: 'Strength' })).toContainText(
          '1 active day',
        );
        await go(page, 'Today');
        await expect(page.getByRole('button', { name: 'View logged workout' })).toHaveAttribute(
          'aria-pressed',
          'true',
        );
        await go(page, 'Goals', 'Habits');
        await expect(page.getByRole('button', { name: 'Workout 2027-03-19' })).toHaveAttribute(
          'aria-pressed',
          'false',
        );
        await page.getByRole('button', { name: 'Workout 2027-03-20' }).click();
        await d.getByText('Delete session').click();
        await d.getByRole('button', { name: 'Delete', exact: true }).click();
        await settled(ws).toBe(0);
        await go(page, 'Train', 'Workout');
        await expect(missed).toContainText('Full body C');
        await expect(page.getByRole('button', { name: 'Light cardio logged' })).toBeVisible();
      }
      expect(ws.errors).toEqual([]);
    },
  );
