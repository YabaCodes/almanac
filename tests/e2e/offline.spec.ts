import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { openCapture } from './helpers';

test('@sw opens and logs offline after the first visit', async ({ page, context }) => {
  await page.goto('/almanac/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('link', { name: 'Today' })).toBeVisible();
  await (await openCapture(page)).fill('offline note');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toContainText('offline note');
});

/** The worker's precache list, as built into dist/sw.js. */
function precacheList(): string[] {
  const sw = readFileSync('dist/sw.js', 'utf8');
  return JSON.parse(/const PRECACHE = (\[[\s\S]*?\]);/.exec(sw)![1]) as string[];
}

const cachedPaths = (page: Page) => page.evaluate(async () => {
  const paths: string[] = [];
  for (const name of await caches.keys()) {
    if (!name.startsWith('almanac-')) continue;
    for (const req of await (await caches.open(name)).keys()) paths.push(new URL(req.url).pathname);
  }
  return paths.sort();
});

test('@sw repairs its cache after another app on the origin deletes it, and still works offline', async ({ page, context }) => {
  await page.goto('/almanac/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  // What a sibling app's worker does when it updates: delete every cache but its own.
  await page.evaluate(async () => {
    await (await caches.open('wealth-os-v1')).put('/wealth-os/index.html', new Response('theirs'));
    for (const name of await caches.keys()) if (name.startsWith('almanac-')) await caches.delete(name);
  });
  expect(await cachedPaths(page)).toEqual([]);

  await page.reload(); // online
  await expect(page.getByRole('link', { name: 'Today' })).toBeVisible();
  await expect.poll(() => cachedPaths(page), { timeout: 10_000 }).toEqual(precacheList().sort());
  expect(await page.evaluate(async () => (await caches.match('/wealth-os/index.html'))?.text())).toBe('theirs');

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('link', { name: 'Today' })).toBeVisible();
  await (await openCapture(page)).fill('offline after repair');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toContainText('offline after repair');
});

test('@sw a demo file is kept the first time it is fetched and then answers offline', async ({ page, context }) => {
  await page.goto('/almanac/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  const kept = () => page.evaluate(async () => (await (await caches.open('almanac-demos-1')).keys()).map((r) => new URL(r.url).pathname));
  // Nothing of the demos is downloaded with the app.
  expect(await kept()).toEqual([]);
  const size = () => page.evaluate(async () => (await (await fetch('/almanac/demos/skins/male.jpg')).arrayBuffer()).byteLength);
  const online = await size();
  expect(online).toBeGreaterThan(100_000);
  await expect.poll(kept).toEqual(['/almanac/demos/skins/male.jpg']);
  await context.setOffline(true);
  expect(await size()).toBe(online);
});
