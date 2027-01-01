import { expect, test, type Page } from '@playwright/test';
import { OWNER } from './workspace/account';
import { APP, go, openWorkspace, sheet } from './workspace/open';

// The app's offline worker would carry the page's requests past the test's
// stand-in server on WebKit, where requests it handles cannot be answered
// by a test. With it off, every request is answered here or refused.
test.use({ serviceWorkers: 'block' });

// Exercise demos in 3D: in the Library, and from a workout.

// A test machine draws the 3D scene without a graphics chip, which keeps the
// page busy: every step takes several times longer than on a phone, and
// longer again on the machine that runs the check, where these tests
// take over five minutes together.
const LONG = 360_000;

const demo = (page: Page) => sheet(page).locator('.demo');
// The player has loaded its files and drawn the body.
// A save made while a scene is being drawn without a graphics chip waits its
// turn behind the drawing, so it can take far longer than the usual five seconds.
const SAVED = { timeout: 60000 };
const playing = (page: Page) => expect(sheet(page).locator('.demo[data-state="ready"]')).toBeVisible({ timeout: 120000 });
// The demo files the page asked for, by their path under demos/.
function watch(page: Page) {
  const asked: string[] = [];
  page.on('request', (r) => {
    const at = r.url().split('/almanac/demos/')[1];
    if (at) asked.push(at);
  });
  return asked;
}
const exercise = (page: Page, name: string) => page.locator(`${APP} main button:is(.item,.v-row)`).filter({ hasText: name }).first();
const row = (page: Page, text: string) => sheet(page).locator('button.item').filter({ hasText: text }).first();

for (const v42 of [false, true]) test((v42 ? 'V4.2 ' : '') + 'an exercise in the Library plays its demo, with its mistakes, and the body can be changed', async ({ page, context }) => {
  test.setTimeout(LONG);
  if (v42) await page.addInitScript(owner => localStorage.setItem('almanac:appearance:' + owner, JSON.stringify({ v42: true })), OWNER);
  const ws = await openWorkspace(page, context);
  const asked = watch(page);
  await go(page, 'Train', 'Library');
  // Nothing of the demos is fetched until one is opened.
  expect(asked).toEqual([]);
  await exercise(page, 'Lat Pulldown').click();
  await playing(page);
  expect(asked).toContain('clips/lat-pulldown-male.bin');
  await expect(demo(page)).toContainText('Works Lats');
  await expect(row(page, '3D demo')).toContainText('Lat Pulldown');

  // A mistake, then the correct form beside it.
  await demo(page).getByRole('button', { name: 'Leaning far back' }).click();
  await expect(demo(page).getByRole('button', { name: 'The mistake' })).toHaveAttribute('aria-pressed', 'true');
  await demo(page).getByRole('button', { name: 'Correct form' }).click();
  await expect(demo(page).getByRole('button', { name: 'Correct form' })).toHaveAttribute('aria-pressed', 'true');
  await demo(page).getByRole('button', { name: 'Pause' }).click();
  await expect(demo(page).getByRole('button', { name: 'Play' })).toBeVisible();

  // The other body: chosen once, for every demo.
  await row(page, '3D demo').click();
  await sheet(page).getByRole('button', { name: 'Female', exact: true }).click();
  await sheet(page).getByRole('button', { name: 'Back to Lat Pulldown' }).click();
  await playing(page);
  await expect.poll(() => asked, SAVED).toContain('clips/lat-pulldown-female.bin');
  await expect.poll(() => ws.server.row.payload.prefs.demoBody, SAVED).toBe('female');
  expect(ws.errors).toEqual([]);
});

test('a demo can be switched off, and an exercise without one can be given one', async ({ page, context }) => {
  test.setTimeout(LONG);
  const ws = await openWorkspace(page, context);
  const kept = (id: string) => ws.server.row.payload.ex.find((e: any) => e.id === id)?.demo;
  await go(page, 'Train', 'Library');

  await exercise(page, 'Front Plank').click();
  await playing(page);
  await row(page, '3D demo').click();
  await row(page, 'No demo').click();
  await expect(demo(page)).toHaveCount(0);
  await expect(row(page, '3D demo')).toContainText('Switched off');
  await expect.poll(() => kept('plank'), SAVED).toBe('none');
  await sheet(page).getByRole('button', { name: 'Close' }).click();

  // No demo fits this name, so none is shown until one is picked.
  await exercise(page, 'Goblet Squat').click();
  await expect(demo(page)).toHaveCount(0);
  await expect(row(page, '3D demo')).toContainText('None fits this name');
  await row(page, '3D demo').click();
  await sheet(page).getByLabel('Search the demos').fill('squat');
  await row(page, 'Barbell Squat').click();
  await playing(page);
  await expect(row(page, '3D demo')).toContainText('Barbell Squat');
  await expect.poll(() => kept('squat'), SAVED).toBe('barbell-squat');
  expect(ws.errors).toEqual([]);
});

for (const v42 of [false, true]) test((v42 ? 'V4.2 ' : '') + 'a workout offers the demo of the exercise in hand, and returns to the sets', async ({ page, context }) => {
  test.setTimeout(LONG);
  if (v42) await page.addInitScript(owner => localStorage.setItem('almanac:appearance:' + owner, JSON.stringify({ v42: true })), OWNER);
  const ws = await openWorkspace(page, context);
  await go(page, 'Train', 'Workout');
  await page.locator(`${APP} main button`).filter({ hasText: 'Start workout' }).first().click();
  // The day opens on an exercise no demo fits: no button there.
  await expect(sheet(page).getByLabel('weight 1').first()).toBeVisible();
  await expect(sheet(page).getByRole('button', { name: 'Demo', exact: true })).toHaveCount(0);
  await row(page, 'Lat Pulldown').click();
  await sheet(page).getByRole('button', { name: 'Demo', exact: true }).click();
  await playing(page);
  await expect(demo(page)).toContainText('Works Lats');
  await sheet(page).getByRole('button', { name: 'Back to the workout' }).click();
  await expect(demo(page)).toHaveCount(0);
  await expect(sheet(page).getByLabel('weight 1').first()).toBeVisible();
  // The sheet's own close button also leaves the demo, not the workout.
  await sheet(page).getByRole('button', { name: 'Demo', exact: true }).click();
  await expect(demo(page)).toHaveCount(1);
  await sheet(page).getByRole('button', { name: 'Close', exact: true }).click();
  await expect(demo(page)).toHaveCount(0);
  await expect(sheet(page).getByLabel('weight 1').first()).toBeVisible();
  // From the sets, the same button closes the workout, which stays running.
  await sheet(page).getByRole('button', { name: 'Close', exact: true }).click();
  await expect(sheet(page)).toHaveCount(0);
  expect(ws.errors).toEqual([]);
});

test('a demo whose files do not arrive says so and can be tried again', async ({ page, context }) => {
  test.setTimeout(LONG);
  const ws = await openWorkspace(page, context);
  let down = true;
  await page.route('**/almanac/demos/clips/**', (route) => (down ? route.abort() : route.continue()));
  await go(page, 'Train', 'Library');
  await exercise(page, 'Lat Pulldown').click();
  await expect(sheet(page).locator('.demo[data-state="failed"]')).toContainText('could not load', { timeout: 120000 });
  down = false;
  await demo(page).getByRole('button', { name: 'Try again' }).click();
  await playing(page);
  // The app itself reported nothing; the refused download is the test's doing.
  expect(ws.errors.filter((e) => !/demos\/clips|Failed to load resource|Load failed|net::ERR/.test(e))).toEqual([]);
});
