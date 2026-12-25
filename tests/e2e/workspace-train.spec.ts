import { expect, test, type Page } from '@playwright/test';
import { TODAY } from './workspace/account';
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

test('a finished workout ticks the essential, appears in history and reaches the server whole', async ({ page, context }) => {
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
