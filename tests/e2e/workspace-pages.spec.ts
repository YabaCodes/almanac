import { expect, test } from '@playwright/test';
import { APP, go, openWorkspace } from './workspace/open';

// The app's offline worker would carry the page's requests past the test's
// stand-in server on WebKit, where requests it handles cannot be answered
// by a test. With it off, every request is answered here or refused.
test.use({ serviceWorkers: 'block' });

// The Tessera workspace, opened as an invented account against a server that
// lives in the test. These run on the phone profile; nothing here reaches a
// real account.

const PAGES = ['Today', 'Train', 'Money', 'Goals', 'Life'];

test('the workspace opens on today for the signed-in account', async ({ page, context }) => {
  const ws = await openWorkspace(page, context);
  await expect(page.locator(APP)).toContainText('Sam');
  await expect(page.locator(`${APP} .dayplan`)).toContainText('Morning prayer');
  await expect(page.locator(`${APP} .dayplan .tally`)).toContainText('0 of 5');
  // Nothing was sent anywhere but the test's own server.
  expect(ws.server.refused.filter((u) => /\/(rest|auth)\/v1\//.test(u))).toEqual([]);
  expect(ws.errors).toEqual([]);
});

test('every page and section opens without an error and fits the phone', async ({ page, context }) => {
  // Fifteen screens in one test: three times the usual time, for a slow engine.
  test.slow();
  const ws = await openWorkspace(page, context);
  let seen = 0;
  for (const name of PAGES) {
    await go(page, name);
    // Each page's own sections, as the page lists them.
    const sections = await page.locator(`${APP} .switches button`).allInnerTexts();
    for (const section of sections.length ? sections : [undefined]) {
      await go(page, name, section);
      await expect(page.locator(`${APP} main`)).not.toBeEmpty();
      // Nothing is wider than the screen.
      const spill = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(spill, `${name}${section ? ' · ' + section : ''} is wider than the screen`).toBeLessThanOrEqual(1);
      seen++;
    }
  }
  expect(seen).toBeGreaterThanOrEqual(12);
  expect(ws.errors).toEqual([]);
});
