import { test, expect, type Page } from '@playwright/test';

async function openCapture(page: Page) {
  await page.getByRole('button', { name: 'Add an entry' }).click();
  return page.getByLabel('What happened?');
}

test('preview shows how a line will be filed', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-10T04:00:00Z')); // noon Taipei, a Wednesday
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('#moment hike with @Sam yesterday');
  const preview = page.getByTestId('capture-preview');
  await expect(preview).toContainText('Moment');
  await expect(preview).toContainText('Yesterday');
  await expect(preview).toContainText('Sam');
  await expect(preview).toHaveAttribute('aria-live', 'polite');
});

test('a plain line lands on Today', async ({ page }) => {
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('slow day, good walk');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Saved to Today')).toBeVisible();
  await expect(page.getByRole('main')).toContainText('slow day, good walk');
});

test('Save is disabled for an empty line and shows no hint', async ({ page }) => {
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('  ');
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
  await expect(page.getByText('Add a few words to save')).toHaveCount(0);
});

test('a lone day word keeps the text, keeps the sheet open and hints', async ({ page }) => {
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('yesterday');
  await expect(page.getByText('Add a few words to save')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
  await page.keyboard.press('Enter');
  await expect(input).toHaveValue('yesterday');
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('a fast double submit creates one entry', async ({ page }) => {
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('only once please');
  await input.evaluate((el) => {
    const form = el.closest('form')!;
    form.requestSubmit();
    form.requestSubmit();
  });
  await expect(page.getByText('Saved to Today')).toBeVisible();
  await expect(page.locator('.entry-list li')).toHaveCount(1);
});

test('Enter during IME composition does not save', async ({ page }) => {
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('ሰላም');
  await input.evaluate((el) => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }));
  });
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByText(/^Saved to/)).toHaveCount(0);
  await expect(page.locator('.entry-list li')).toHaveCount(0);
});

test('a stray backdrop tap does not lose typed text; Escape closes and keeps nothing', async ({ page }) => {
  await page.goto('/almanac/');
  let input = await openCapture(page);
  await input.fill('do not lose me');
  await page.mouse.click(5, 5);
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(input).toHaveValue('do not lose me');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  input = await openCapture(page);
  await expect(input).toHaveValue('');
  await page.mouse.click(5, 5); // empty: a backdrop tap closes
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a captured note can be deleted from Today and restored with Undo', async ({ page }) => {
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('call the plumber');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /call the plumber/ }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Deleted')).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText('call the plumber');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('main')).toContainText('call the plumber');
});

test('preview chips keep their own styling', async ({ page }) => {
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('#moment hike with @Sam');
  const preview = page.getByTestId('capture-preview');
  const strong = preview.locator('.chip-strong');
  const plain = preview.locator('.chip:not(.chip-strong)').first();
  const css = (l: typeof strong, prop: string) => l.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);
  const token = (name: string) => page.evaluate((n) => {
    const d = document.createElement('i'); d.style.background = `var(${n})`; document.body.append(d);
    const v = getComputedStyle(d).backgroundColor; d.remove(); return v;
  }, name);
  expect(await css(strong, 'background-color')).toBe(await token('--gold-pill'));
  expect(await css(plain, 'background-color')).toBe(await token('--surface-2'));
  expect(Math.round((await plain.boundingBox())!.height)).toBeLessThan(44);
});

test('a line starting with ! is saved as a plain note', async ({ page }) => {
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('!call mum');
  await expect(page.getByTestId('capture-preview')).toContainText('Note');
  await expect(page.getByTestId('capture-preview')).not.toContainText('Commitment');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toContainText('!call mum');
  await expect(page.getByRole('heading', { name: 'Commitments' })).toHaveCount(0);
});

test('Today shows no Commitments, Weekly review or resurfaced card', async ({ page }) => {
  // A Sunday, when the weekly review used to be offered.
  await page.clock.setFixedTime(new Date('2026-12-20T04:00:00Z'));
  await page.goto('/almanac/#/today');
  await expect(page.getByTestId('today-tile')).toBeVisible();
  const main = page.getByRole('main');
  await expect(main).not.toContainText('Commitments');
  await expect(main).not.toContainText('Weekly review');
  await expect(main).not.toContainText('A week ago');
});

test('the edit sheet and the capture sheet have no Add place button', async ({ page }) => {
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await expect(page.getByRole('button', { name: 'Add place' })).toHaveCount(0);
  await input.fill('walk by the river');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /walk by the river/ }).click();
  await expect(page.getByRole('dialog', { name: 'Edit note' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add place' })).toHaveCount(0);
});
