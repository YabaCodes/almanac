import { expect, test } from '@playwright/test';
import { APP, go, notice, openWorkspace, saved, sheet } from './workspace/open';

// The app's offline worker would carry the page's requests past the test's
// stand-in server on WebKit, where requests it handles cannot be answered
// by a test. With it off, every request is answered here or refused.
test.use({ serviceWorkers: 'block' });

// Preferences: the guide, and the copies of the account kept on the server.

const openPreferences = (page: import('@playwright/test').Page) => page.locator(`${APP} button[aria-label='Preferences']`).first().click();
const tickPrayer = (page: import('@playwright/test').Page) =>
  page.locator(`${APP} .dayplan .trow`).filter({ hasText: 'Morning prayer' }).locator('button').last().click();

test('the guide opens from Preferences and its page buttons lead to the page', async ({ page, context }) => {
  const ws = await openWorkspace(page, context);
  await openPreferences(page);
  await sheet(page).locator('button').filter({ hasText: 'How to use Tessera' }).click();
  await expect(sheet(page)).toContainText('A normal day');
  expect(ws.errors).toEqual([]);
});

test('a weekly copy is taken on its own, listed in Preferences, and putting it back undoes what came after', async ({ page, context }) => {
  // Many steps across more than one sheet, each waiting for its press animation: three times the usual time.
  test.slow();
  const ws = await openWorkspace(page, context);
  // The first copy: the account as it was when everything was first in step.
  await expect.poll(() => ws.server.copies.length, { timeout: 10000 }).toBe(1);
  expect(ws.server.copies[0]).toMatchObject({ reason: 'weekly', revision: 0 });

  await tickPrayer(page);
  await expect(page.locator(`${APP} .dayplan .tally`)).toContainText('1 of 5');
  await saved(ws, 1);

  await openPreferences(page);
  await sheet(page).locator('button').filter({ hasText: 'Automatic copies' }).click();
  await expect(sheet(page)).toContainText('Weekly copy');
  await sheet(page).getByRole('button', { name: 'Restore this copy' }).click();
  // It asks first, and the first answer offered keeps things as they are.
  await expect(sheet(page).getByRole('alertdialog')).toContainText('Replace your account on all synced devices');
  await sheet(page).getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(notice(page)).toContainText('Restored the copy');
  // Back in Preferences, as after any sheet opened from it.
  await expect(sheet(page)).toContainText('Appearance');
  await sheet(page).getByRole('button', { name: 'Close' }).first().click();
  await expect(sheet(page)).toHaveCount(0);

  await go(page, 'Today');
  await expect(page.locator(`${APP} .dayplan .tally`)).toContainText('0 of 5');
  // The restore is one more save on top of the account, never a rewind of it.
  await saved(ws, 2);
  expect(ws.server.row.payload.checks).toEqual({});
  // What was there before the restore is kept too, to go back to.
  const undo = ws.server.copies.find((c) => c.reason === 'before-restore');
  expect(undo!.revision).toBe(1);
  expect(Object.keys(undo!.payload.checks)).toHaveLength(1);
  expect(ws.errors).toEqual([]);
});

test('a copy can be made by hand', async ({ page, context }) => {
  const ws = await openWorkspace(page, context);
  await expect.poll(() => ws.server.copies.length, { timeout: 10000 }).toBe(1);
  await openPreferences(page);
  await sheet(page).locator('button').filter({ hasText: 'Automatic copies' }).click();
  await sheet(page).getByRole('button', { name: 'Make a copy now' }).click();
  await expect(sheet(page)).toContainText('Copy you made');
  expect(ws.server.copies.map((c) => c.reason).sort()).toEqual(['manual', 'weekly']);
  expect(ws.errors).toEqual([]);
});

test('@desktop where the server keeps no copies yet, Preferences says so and nothing else changes', async ({ page, context }) => {
  const ws = await openWorkspace(page, context);
  ws.server.off.copies = true;
  ws.server.copies.length = 0;
  await page.reload();
  await tickPrayer(page);
  await expect.poll(() => ws.server.row.revision, { timeout: 10000 }).toBeGreaterThan(0);
  await openPreferences(page);
  await sheet(page).locator('button').filter({ hasText: 'Automatic copies' }).click();
  await expect(sheet(page)).toContainText('not switched on for this account yet');
  await expect(sheet(page).getByRole('button', { name: 'Make a copy now' })).toHaveCount(0);
  expect(ws.errors).toEqual([]);
});
