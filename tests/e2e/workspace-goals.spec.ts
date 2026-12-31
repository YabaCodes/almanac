import { expect, test } from '@playwright/test';
import { APP, go, openWorkspace, sheet } from './workspace/open';

// The app's offline worker would carry the page's requests past the test's
// stand-in server on WebKit, where requests it handles cannot be answered
// by a test. With it off, every request is answered here or refused.
test.use({ serviceWorkers: 'block' });

// Goals that no habit feeds: one counted toward a number, one moved forward
// by what was done and finished by saying so.

const counted = (ws: { server: any }) => Object.values(ws.server.row.payload.tally ?? {}).flatMap((t: any) => t.log ?? []);

test('a counted goal takes one tap per finish, keeps what was finished, and its number can be changed', async ({ page, context }) => {
  // Many taps in one test, and each waits for its press animation: allow three times the usual time.
  test.slow();
  const ws = await openWorkspace(page, context);
  await go(page, 'Goals', 'Focus');
  const row = page.locator(`${APP} .tallyrow`).filter({ hasText: 'Read eight novels' });
  await expect(row).toContainText('0 of 8 novels');

  // The plus opens straight on the entry: name it, count it.
  await row.getByRole('button', { name: 'Count one toward Read eight novels' }).click();
  await sheet(page).getByLabel('What was it?').fill('Middlemarch');
  await sheet(page).getByRole('button', { name: 'Count it' }).click();
  await expect(sheet(page).locator('.tallynum')).toHaveText(/^1\s*of 8 novels$/);
  await expect(sheet(page).locator('.tallylog .item b')).toHaveText(['1. Middlemarch']);
  await expect.poll(() => counted(ws).map((e: any) => [e.title, e.date])).toEqual([['Middlemarch', '2027-03-17']]);

  // A second, left unnamed, from the goal's own plus.
  await sheet(page).getByRole('button', { name: 'Count one toward Read eight novels' }).click();
  await sheet(page).getByRole('button', { name: 'Count it' }).click();
  await expect(sheet(page).locator('.tallylog .item b')).toHaveText(['1. Middlemarch', '2. Not named']);

  // Eight becomes five: the goal is edited, and what was counted stays.
  await sheet(page).locator('button.item').filter({ hasText: 'Edit this goal' }).click();
  await expect(sheet(page).getByRole('spinbutton', { name: 'Number to reach' })).toHaveValue('8');
  await sheet(page).getByLabel('Goal', { exact: true }).fill('Read five novels');
  await sheet(page).getByRole('spinbutton', { name: 'Number to reach' }).fill('5');
  await sheet(page).getByRole('button', { name: 'Save', exact: true }).click();
  const renamed = page.locator(`${APP} .tallyrow`).filter({ hasText: 'Read five novels' });
  await expect(renamed).toContainText('2 of 5 novels');
  await expect.poll(() => counted(ws).length).toBe(2);
  await expect.poll(() => ws.server.row.payload.plan?.goals.find((g: any) => g.title === 'Read five novels')).toMatchObject({ kind: 'count', target: 5, unit: 'novels' });
  expect(ws.errors).toEqual([]);
});

test('an entry counted by mistake can be removed', async ({ page, context }) => {
  const ws = await openWorkspace(page, context);
  await go(page, 'Goals', 'Focus');
  await page.getByRole('button', { name: 'Count one toward Read eight novels' }).click();
  await sheet(page).getByRole('button', { name: 'Count it' }).click();
  await expect(sheet(page).locator('.tallynum')).toHaveText(/^1\s*of 8 novels$/);
  await sheet(page).getByRole('button', { name: 'Edit entry 1' }).click();
  await sheet(page).getByRole('button', { name: 'Remove this entry' }).click();
  await sheet(page).getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(sheet(page).locator('.tallynum')).toHaveText(/^0\s*of 8 novels$/);
  await expect(sheet(page).locator('.tallylog')).toHaveCount(0);
  await expect.poll(() => counted(ws).length).toBe(0);
  expect(ws.errors).toEqual([]);
});

test('a project goal moves by logging what was done and ends when it is marked achieved', async ({ page, context }) => {
  test.slow();
  const ws = await openWorkspace(page, context);
  await go(page, 'Goals', 'Goals');
  const line = page.locator(`${APP} main button.item`).filter({ hasText: 'Plant a balcony garden' });
  await expect(line).toContainText('No actions yet');
  await line.click();
  await expect(sheet(page).locator('.made').first()).toContainText('No actions yet');

  await sheet(page).getByRole('button', { name: 'Log what I did' }).click();
  await sheet(page).getByLabel('What did you do toward this goal?').fill('Bought planters and soil');
  await sheet(page).getByRole('button', { name: 'Log it' }).click();
  await expect(sheet(page).locator('.made').first()).toContainText('1 of 1 actions done');
  await expect.poll(() => ws.server.row.payload.tasks.filter((t: any) => t.title === 'Bought planters and soil').map((t: any) => [t.done, t.date])).toEqual([[true, '2027-03-17']]);

  await sheet(page).getByRole('button', { name: 'Mark achieved' }).click();
  await expect(sheet(page).locator('.made').first()).toContainText('Achieved · Mar 17');
  await expect(sheet(page).getByRole('button', { name: 'Reopen' })).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Close' }).click();
  await expect(line).toContainText('Achieved · Mar 17');
  await expect.poll(() => Object.values(ws.server.row.payload.tally ?? {}).map((t: any) => t.done)).toEqual(['2027-03-17']);
  expect(ws.errors).toEqual([]);
});

test('a goal shows an emblem picked from its name, and another can be chosen', async ({ page, context }) => {
  // Many steps across more than one sheet, each waiting for its press animation: three times the usual time.
  test.slow();
  const ws = await openWorkspace(page, context);
  await go(page, 'Goals', 'Goals');
  const line = page.locator(`${APP} main button.item`).filter({ hasText: 'Plant a balcony garden' });
  await expect(line.locator('svg.medal')).toBeVisible();
  await line.click();
  await sheet(page).locator('button.item').filter({ hasText: 'Edit this goal' }).click();
  // The one its name suggests is marked; choosing another is what is stored.
  await expect(sheet(page).locator('.emblempick button[aria-pressed="true"]')).toHaveAccessibleName('Growth');
  await sheet(page).locator('.emblempick').getByRole('button', { name: 'Shop' }).click();
  await expect(sheet(page).locator('.emblempick button[aria-pressed="true"]')).toHaveAccessibleName('Shop');
  await sheet(page).getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(() => ws.server.row.payload.plan?.goals.find((g: any) => g.title === 'Plant a balcony garden')?.icon).toBe('shop');
  expect(ws.errors).toEqual([]);
});

test('the countries goal counts trips marked visited in the Atlas, and its number can be changed', async ({ page, context }) => {
  test.slow();
  const ws = await openWorkspace(page, context);
  await go(page, 'Goals', 'Goals');
  const line = page.locator(`${APP} main button.item`).filter({ hasText: 'Visit three countries' });
  // Goals the app measures by itself show their figure in the list too.
  await expect(line).toContainText('0 of 3 visited');
  await expect(page.locator(`${APP} main button.item`).filter({ hasText: 'Finish the reading plan' })).toContainText('days read');
  await expect(page.locator(`${APP} main button.item`).filter({ hasText: 'Deadlift my bodyweight' })).toContainText('sessions');

  // Nothing is entered on the goal: the trip is marked visited where it lives.
  await go(page, 'Life', 'Atlas');
  await page.locator(`${APP} main button.story`).filter({ hasText: 'Lisbon' }).click();
  await sheet(page).locator('button.item').filter({ hasText: 'Visited' }).click();
  await sheet(page).getByRole('button', { name: 'Save trip' }).click();
  await expect(page.locator(`${APP} .atlaskey`)).toContainText('1 of 3 countries visited');
  await go(page, 'Goals', 'Goals');
  await expect(line).toContainText('1 of 3 visited');

  // Three becomes two.
  await line.click();
  await expect(sheet(page).locator('.tallynum')).toHaveText(/^1\s*of 3 countries visited$/);
  await sheet(page).locator('button.item').filter({ hasText: 'Edit this goal' }).click();
  await sheet(page).getByRole('spinbutton', { name: 'Countries to visit' }).fill('2');
  await sheet(page).getByRole('button', { name: 'Save', exact: true }).click();
  await expect(line).toContainText('1 of 2 visited');
  await expect.poll(() => ws.server.row.payload.plan?.goals.find((g: any) => g.kind === 'countries')?.target).toBe(2);
  expect(ws.errors).toEqual([]);
});
