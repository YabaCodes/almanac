import { expect, test } from '@playwright/test';
import { TODAY, makeState } from './workspace/account';
import { APP, go, notice, openWorkspace, saved, sheet } from './workspace/open';

// The app's offline worker would carry the page's requests past the test's
// stand-in server on WebKit, where requests it handles cannot be answered
// by a test. With it off, every request is answered here or refused.
test.use({ serviceWorkers: 'block' });

// A day in the workspace: the things recorded most often, each checked on
// the screen and in what reaches the server.

test('ticking an essential counts it, saves it, and it is still ticked after a reload', async ({ page, context }) => {
  const ws = await openWorkspace(page, context);
  const tally = page.locator(`${APP} .dayplan .tally`);
  await expect(tally).toContainText('0 of 5');
  await page.locator(`${APP} .dayplan .trow`).filter({ hasText: 'Morning prayer' }).locator('button').last().click();
  await expect(tally).toContainText('1 of 5');
  await saved(ws, 1);
  expect(ws.server.row.payload.checks[TODAY].am).toBeTruthy();
  await page.reload();
  await expect(page.locator(`${APP} .dayplan .tally`)).toContainText('1 of 5');
  expect(ws.errors).toEqual([]);
});

test('water goes up and down by one serving and cannot go below nothing', async ({ page, context }) => {
  const ws = await openWorkspace(page, context);
  const card = page.locator(`${APP} .metric.aqua`);
  const less = card.getByRole('button', { name: 'Take off 250 ml' });
  await expect(card).toContainText(/0 L\s*of 2\.5 L/);
  await expect(less).toBeDisabled();
  await card.getByRole('button', { name: 'Add 250 ml' }).click();
  await card.getByRole('button', { name: 'Add 250 ml' }).click();
  await expect(card).toContainText(/0\.5 L\s*of 2\.5 L/);
  await less.click();
  await expect(card).toContainText(/0\.25 L\s*of 2\.5 L/);
  // Quick taps may share a save, so look at what the server ends up holding.
  await expect.poll(() => ws.server.row.payload.checks[TODAY]?.water, { timeout: 10000 }).toBe(250);
  expect(ws.errors).toEqual([]);
});

test('an expense is recorded, shown as spent, and the notice says what is left', async ({ page, context }) => {
  const ws = await openWorkspace(page, context);
  await go(page, 'Money', 'Overview');
  await page.locator(`${APP} main`).getByRole('button', { name: 'Expense' }).first().click();
  await sheet(page).getByRole('button', { name: 'Food & social' }).click();
  await sheet(page).getByRole('button', { name: /^Food/ }).first().click();
  await sheet(page).locator('input[inputmode=decimal]').first().fill('120');
  await sheet(page).getByRole('button', { name: 'Save expense' }).click();
  await expect(notice(page)).toContainText(/NT\$120 recorded · Food · NT\$[\d,]+ left/);
  await expect(page.locator(`${APP} main`)).toContainText('Spent NT$120');
  await saved(ws, 1);
  expect(ws.server.row.payload.rows).toHaveLength(1);
  expect(ws.errors).toEqual([]);
});

test('an ordinary weekday keeps its work block', async ({ page, context }) => {
  const ws = await openWorkspace(page, context);
  const day = page.locator(`${APP} .dayplan`);
  await expect(day).toContainText('Work & commute');
  await expect(day.locator('.dayoff')).toHaveCount(0);
  expect(ws.errors).toEqual([]);
});

test('on a public holiday the work block is gone and the day says why', async ({ page, context }) => {
  // Friday January 1, 2027, a public holiday in the built-in calendar.
  const ws = await openWorkspace(page, context, { now: '2027-01-01T10:30:00+08:00' });
  const day = page.locator(`${APP} .dayplan`);
  await expect(day.locator('.dayoff')).toContainText('a day off, so today follows your Saturday rhythm');
  await expect(day).not.toContainText('Work & commute');
  await expect(day).toContainText('Morning prayer');
  expect(ws.errors).toEqual([]);
});

test('the food card shows what is left of today’s share, and says when the day goes over', async ({ page, context }) => {
  const ws = await openWorkspace(page, context);
  const card = page.locator(`${APP} .metric.mint`);
  await expect(card).toContainText('Food');
  await expect(card).toContainText('left today');
  const share = Number((await card.locator('.perday').innerText()).replace(/[^\d]/g, ''));
  expect(share).toBeGreaterThan(0);
  // One expense larger than the day's share comes off at its full size.
  await card.getByRole('button', { name: 'Add expense' }).click();
  await sheet(page).getByRole('button', { name: 'Food & social' }).click();
  await sheet(page).getByRole('button', { name: /^Food/ }).first().click();
  await sheet(page).locator('input[inputmode=decimal]').first().fill(String(share + 110));
  await sheet(page).getByRole('button', { name: 'Save expense' }).click();
  await expect(card).toContainText('over today');
  await expect(card.locator('strong')).toContainText('110');
  await saved(ws, 1);
  expect(ws.errors).toEqual([]);
});

test('recording the salary sets a tenth aside and the month stops waiting for income', async ({ page, context }) => {
  const ws = await openWorkspace(page, context);
  await go(page, 'Money', 'Overview');
  await expect(page.locator(`${APP} main`)).toContainText('Income not recorded yet');
  await page.locator(`${APP} main`).getByRole('button', { name: 'Income' }).first().click();
  await expect(sheet(page)).toContainText('Tithe · 10%');
  await expect(sheet(page)).toContainText('NT$5,000');
  await sheet(page).getByRole('button', { name: 'Confirm receipt & allocation' }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator(`${APP} main`)).not.toContainText('Income not recorded yet');
  await expect.poll(() => ws.server.row.payload.rows.length).toBeGreaterThan(0);
  expect(ws.server.row.payload.rows[0]).toMatchObject({ type: 'income', cat: 'Salary', amount: 50000, tithe: 5000 });
  expect(ws.errors).toEqual([]);
});

// Before the year starts, Money shows January. Salary paid on the last day of
// December is January's salary, and it has to land there.
test('before the year starts, starting balances type cleanly and the salary counts toward January', async ({ page, context }) => {
  // Many steps across more than one sheet, each waiting for its press animation: three times the usual time.
  test.slow();
  const state = makeState();
  for (const a of state.accounts) a.value = 0;
  const ws = await openWorkspace(page, context, { state, now: '2026-12-31T10:00:00+08:00' });
  await go(page, 'Money', 'Overview');
  const main = page.locator(`${APP} main`);
  await main.getByRole('button', { name: 'Set starting balances' }).click();
  // A balance of zero is an empty field, so the digits typed are the amount.
  const first = sheet(page).locator('input[type="number"]').first();
  await expect(first).toHaveValue('');
  await first.click();
  await page.keyboard.type('45000');
  await expect(first).toHaveValue('45000');
  await sheet(page).getByRole('button', { name: 'Save starting balances' }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(main).toContainText('Your starting balances are saved');
  await expect(main.getByRole('button', { name: 'Edit starting balances' })).toBeVisible();
  await expect.poll(() => ws.server.row.payload.accounts[0].value).toBe(45000);

  await main.getByRole('button', { name: 'Income' }).first().click();
  await expect(sheet(page)).toContainText('counts toward January');
  await sheet(page).getByRole('button', { name: 'Confirm receipt & allocation' }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(() => ws.server.row.payload.rows.length).toBeGreaterThan(0);
  expect(ws.server.row.payload.rows[0]).toMatchObject({ type: 'income', cat: 'Salary', date: '2027-01-01' });
  await expect(main).not.toContainText('Income not recorded yet');
  expect(ws.errors).toEqual([]);
});

// Pay day: a salary that arrives in the last seven days of a month is the
// next month's salary, and the app asks for it by that month's name.
test('in the last days of March the app asks for April salary, and it counts toward April', async ({ page, context }) => {
  const ws = await openWorkspace(page, context, { now: '2027-03-28T10:00:00+08:00' });
  const main = page.locator(`${APP} main`);
  await main.getByRole('button', { name: /Enter April salary/ }).click();
  await expect(sheet(page).locator('h2')).toHaveText('April salary');
  await expect(sheet(page)).toContainText('Received Mar 28 · counts toward');
  await expect(sheet(page).locator('.payfor').getByRole('button', { name: 'April' })).toHaveAttribute('aria-pressed', 'true');
  await sheet(page).getByRole('button', { name: 'Confirm receipt & allocation' }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(() => ws.server.row.payload.rows.length).toBeGreaterThan(0);
  expect(ws.server.row.payload.rows[0]).toMatchObject({ type: 'income', cat: 'Salary', date: '2027-03-28', period: '2027-04', tithe: 5000 });
  // Asked once: the prompt is gone from Today and from Money.
  await expect(main.getByRole('button', { name: /Enter April salary/ })).toHaveCount(0);
  await go(page, 'Money', 'Overview');
  await expect(main.getByRole('button', { name: /salary/ })).toHaveCount(0);
  // March still runs on the expected salary; April has its own.
  await expect(main).toContainText('Income not recorded yet');
  await main.getByRole('button', { name: 'Next month' }).click();
  await expect(main).toContainText('April 2027');
  await expect(main).not.toContainText('Income not recorded yet');
  await go(page, 'Money', 'Activity');
  await expect(main).toContainText('for April');
  expect(ws.errors).toEqual([]);
});

test('a body check-in is saved from the Progress page', async ({ page, context }) => {
  const ws = await openWorkspace(page, context);
  await go(page, 'Train', 'Progress');
  await page.getByLabel('Weight in kg').fill('72.5');
  await page.getByRole('button', { name: 'Save check-in' }).click();
  await saved(ws, 1);
  expect(ws.server.row.payload.measures).toHaveLength(1);
  expect(ws.server.row.payload.measures[0]).toMatchObject({ date: TODAY });
  expect(ws.errors).toEqual([]);
});
