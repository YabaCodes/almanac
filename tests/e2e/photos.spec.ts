import { expect, test, type FileChooser, type Locator, type Page } from '@playwright/test';

// A 400x300 JPEG stored sideways with EXIF orientation 6 (upright it is 300x400, red band on top)
// and DateTimeOriginal 2026:12:19 18:42:07.
const PHOTO = 'tests/fixtures/photo.jpg';
// Noon in Taipei on Tuesday 22 December 2026.
const NOW = new Date('2026-12-22T04:00:00Z');

type Files = Parameters<FileChooser['setFiles']>[0];

async function openCapture(page: Page) {
  await page.getByRole('button', { name: 'Add an entry' }).click();
  return page.getByLabel('What happened?');
}

async function addPhotos(page: Page, files: Files) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Add photo' }).click();
  await (await chooser).setFiles(files);
}

async function loaded(img: Locator) {
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
}

test('a photo makes a moment on the day it was taken, with a thumbnail, a viewer and a Month tile', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('sunset walk');
  const preview = page.getByTestId('capture-preview');
  await expect(preview).toContainText('Note');

  await addPhotos(page, PHOTO);
  const sheet = page.getByRole('dialog', { name: 'New entry' });
  await expect(sheet.getByRole('button', { name: 'Remove photo' })).toHaveCount(1);
  await loaded(sheet.locator('.capture-photo img'));
  await expect(preview).toContainText('Moment');
  await expect(preview).toContainText('Today');

  const useDay = sheet.getByRole('button', { name: 'Taken Sat 19 Dec · Use that day' });
  await useDay.click();
  await expect(useDay).toHaveAttribute('aria-pressed', 'true');
  await expect(preview).toContainText('Sat 19 Dec');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved to Sat 19 Dec')).toBeVisible();

  await page.goto('/almanac/#/day/2026-12-19');
  const card = page.locator('.entry-card').filter({ hasText: 'sunset walk' });
  await expect(card).toContainText('18:42 · Moment'); // filed on the photo's day, at the photo's time
  const thumbs = card.getByRole('button', { name: /^Open photo/ });
  await expect(thumbs).toHaveCount(1);
  await loaded(thumbs.locator('img'));

  await thumbs.click();
  const viewer = page.getByRole('dialog', { name: 'Photo' });
  await expect(viewer).toBeVisible();
  const full = viewer.locator('img');
  // The viewer may show the thumbnail (240x320) for a moment; wait for the full image (300x400, never enlarged).
  await expect.poll(() => full.evaluate((el: HTMLImageElement) => el.complete && [el.naturalWidth, el.naturalHeight].join('x'))).toBe('300x400');
  // The sideways original comes out upright: portrait, red band at the top.
  const px = await full.evaluate((el: HTMLImageElement) => {
    const c = document.createElement('canvas');
    c.width = el.naturalWidth;
    c.height = el.naturalHeight;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(el, 0, 0);
    const at = (x: number, y: number) => [...ctx.getImageData(x, y, 1, 1).data.slice(0, 3)];
    return { w: el.naturalWidth, h: el.naturalHeight, top: at(150, 20), below: at(150, 200) };
  });
  expect([px.w, px.h]).toEqual([300, 400]);
  expect(px.top[0]).toBeGreaterThan(170);
  expect(px.top[2]).toBeLessThan(100);
  expect(px.below[2]).toBeGreaterThan(110);
  expect(px.below[0]).toBeLessThan(100);
  await page.keyboard.press('Escape');
  await expect(viewer).toHaveCount(0);

  await page.goto('/almanac/#/month/2026-12');
  const cell = page.locator('[data-day="2026-12-19"]');
  await expect(cell).toHaveAttribute('data-photo', 'true');
  await loaded(cell.locator('img.mg-photo'));
  await expect(page.locator('img.mg-photo')).toHaveCount(1);
});

test("a photo taken at 01:30 on Sunday belongs to Saturday night, like everything else before 04:00", async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  const buffer = Buffer.from(readFileSync(PHOTO).toString('latin1').replaceAll('2026:12:19 18:42:07', '2026:12:20 01:30:00'), 'latin1');
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('night swim');
  await addPhotos(page, { name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer });
  const sheet = page.getByRole('dialog', { name: 'New entry' });
  await expect(sheet.getByRole('button', { name: 'Remove photo' })).toHaveCount(1);
  await sheet.getByRole('button', { name: 'Taken Sat 19 Dec · Use that day' }).click();
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved to Sat 19 Dec')).toBeVisible();
  await page.goto('/almanac/#/day/2026-12-19');
  await expect(page.locator('.entry-card').filter({ hasText: 'night swim' })).toContainText('01:30 · Moment');
});

test('photos with no text save as a moment on Today', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  await openCapture(page);
  const save = page.getByRole('button', { name: 'Save' });
  await expect(save).toBeDisabled();
  await addPhotos(page, PHOTO);
  await expect(page.getByRole('button', { name: 'Remove photo' })).toHaveCount(1);
  await expect(page.getByTestId('capture-preview')).toContainText('Moment');
  await save.click();
  await expect(page.getByText('Saved to Today')).toBeVisible();
  const card = page.locator('.entry-card').filter({ hasText: 'Moment' });
  await expect(card.getByRole('button', { name: /^Open photo/ })).toHaveCount(1);
});

test('the capture date chip hides when the line already names that day', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('lantern market saturday');
  await addPhotos(page, PHOTO);
  await expect(page.getByRole('button', { name: 'Remove photo' })).toHaveCount(1);
  await expect(page.getByTestId('capture-preview')).toContainText('Sat 19 Dec');
  await expect(page.getByRole('button', { name: /^Taken / })).toHaveCount(0);
});

test('the capture date chip never offers a day still to come', async ({ page }) => {
  // Noon in Taipei on Friday 18 December 2026: the photo's 19 December is tomorrow (a camera clock set wrong).
  await page.clock.setFixedTime(new Date('2026-12-18T04:00:00Z'));
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('clock is off');
  await addPhotos(page, PHOTO);
  await expect(page.getByRole('button', { name: 'Remove photo' })).toHaveCount(1);
  await expect(page.getByTestId('capture-preview')).toContainText('Moment');
  await expect(page.getByTestId('capture-preview')).toContainText('Today');
  await expect(page.getByRole('button', { name: /^Taken / })).toHaveCount(0);
});

test('a non-image or broken file shows a message and keeps the text and the other photos', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('beach day');
  await addPhotos(page, PHOTO);
  await expect(page.getByRole('button', { name: 'Remove photo' })).toHaveCount(1);

  await addPhotos(page, { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a photo') });
  await expect(page.getByText("Couldn't use that photo")).toBeVisible();
  await expect(input).toHaveValue('beach day');
  await expect(page.getByRole('button', { name: 'Remove photo' })).toHaveCount(1);

  await addPhotos(page, { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]) });
  await expect(page.getByText("Couldn't use that photo")).toBeVisible();
  await expect(input).toHaveValue('beach day');
  await expect(page.getByRole('button', { name: 'Remove photo' })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Save' })).toBeEnabled();
});

test('a moment holds at most four photos', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  await openCapture(page);
  const { readFileSync } = await import('node:fs');
  const buffer = readFileSync(PHOTO);
  await addPhotos(page, [1, 2, 3, 4, 5].map((n) => ({ name: `IMG_000${n}.jpg`, mimeType: 'image/jpeg', buffer })));
  const remove = page.getByRole('button', { name: 'Remove photo' });
  await expect(remove).toHaveCount(4);
  await expect(page.getByText('Up to 4 photos per moment')).toBeVisible();
  const add = page.getByRole('button', { name: 'Add photo' });
  await expect(add).toBeDisabled();
  await remove.first().click();
  await expect(remove).toHaveCount(3);
  await expect(add).toBeEnabled();
});

test('Add photo is disabled on a commitment line', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('!call mum');
  await expect(page.getByRole('button', { name: 'Add photo' })).toBeDisabled();
  await input.fill('call mum');
  await expect(page.getByRole('button', { name: 'Add photo' })).toBeEnabled();
});

test('Settings › Backup says photos are not in the backup file', async ({ page }) => {
  await page.goto('/almanac/#/settings');
  const backup = page.getByRole('region', { name: 'Backup' });
  await expect(backup).toContainText("Photos aren't in the backup file. They stay on this device and in your account.");
});
