import { readFileSync } from 'node:fs';
import { expect, test, type Locator } from '@playwright/test';
import { seedPhotoMoment } from './helpers';

// A 400x300 JPEG stored sideways with EXIF orientation 6 (upright it is 300x400, red band on top).
const PHOTO = 'tests/fixtures/photo.jpg';
// Noon in Taipei on Tuesday 22 December 2026.
const NOW = new Date('2026-12-22T04:00:00Z');

async function loaded(img: Locator) {
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
}

test('the capture sheet no longer takes photos or places', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  await page.getByRole('button', { name: 'Add an entry' }).click();
  const sheet = page.getByRole('dialog', { name: 'New entry' });
  await expect(sheet.getByLabel('What happened?')).toHaveAttribute('placeholder', 'Clear your head: e.g. dinner with @family #home');
  await expect(sheet.getByRole('button', { name: 'Add photo' })).toHaveCount(0);
  await expect(sheet.getByRole('button', { name: 'Add place' })).toHaveCount(0);
});

test('a moment that already has a photo still shows its thumbnail, a viewer and a Month tile', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  await seedPhotoMoment(page, [...readFileSync(PHOTO)], { text: 'sunset walk', day: '2026-12-19', time: '18:42' });

  await page.goto('/almanac/#/day/2026-12-19');
  const card = page.locator('.entry-card').filter({ hasText: 'sunset walk' });
  await expect(card).toContainText('18:42 · Moment');
  const thumbs = card.getByRole('button', { name: /^Open photo/ });
  await expect(thumbs).toHaveCount(1);
  await loaded(thumbs.locator('img'));

  await thumbs.click();
  const viewer = page.getByRole('dialog', { name: 'Photo' });
  await expect(viewer).toBeVisible();
  await loaded(viewer.locator('img'));
  await page.keyboard.press('Escape');
  await expect(viewer).toHaveCount(0);

  await page.goto('/almanac/#/month/2026-12');
  const cell = page.locator('[data-day="2026-12-19"]');
  await expect(cell).toHaveAttribute('data-photo', 'true');
  await loaded(cell.locator('img.mg-photo'));
  await expect(page.locator('img.mg-photo')).toHaveCount(1);
});

test('editing a moment keeps its photo; the edit sheet has no place button', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  await seedPhotoMoment(page, [...readFileSync(PHOTO)], { text: 'harbour', day: '2026-12-22' });
  await page.reload(); // rows written behind the app's back show on the next start
  await page.getByRole('button', { name: /harbour/ }).first().click();
  await expect(page.getByRole('button', { name: 'Add place' })).toHaveCount(0);
  await page.getByLabel('Text').fill('harbour lights');
  await page.getByRole('button', { name: 'Save' }).click();
  const card = page.locator('.entry-card').filter({ hasText: 'harbour lights' });
  await expect(card.getByRole('button', { name: /^Open photo/ })).toHaveCount(1);
});
