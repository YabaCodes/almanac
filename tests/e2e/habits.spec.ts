import { test, expect } from '@playwright/test';
import { createHabitViaUi } from './helpers';

test('create a daily habit', async ({ page }) => {
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill('Train');
  await page.getByRole('radio', { name: 'Dumbbell' }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Train' })).toContainText('Daily');
});

test('a fast double tap on Save creates one habit', async ({ page }) => {
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill('Only once');
  await page.getByLabel('Name').evaluate((el) => {
    const form = el.closest('form')!;
    form.requestSubmit();
    form.requestSubmit();
  });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.waitForTimeout(300);
  await expect(page.getByRole('listitem').filter({ hasText: 'Only once' })).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('listitem').filter({ hasText: 'Only once' })).toHaveCount(1);
});

test('name and target are required', async ({ page }) => {
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Give the habit a name')).toBeVisible();
  await page.getByLabel('Name').fill('Read');
  await page.getByRole('radio', { name: 'Minutes' }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Set a target above 0')).toBeVisible();
  await page.getByLabel('Target').fill('20');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Read' })).toBeVisible();
});

test('name is limited to 24 characters', async ({ page }) => {
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill('x'.repeat(40));
  await expect(page.getByLabel('Name')).toHaveValue('x'.repeat(24));
});

test('weekday and per-week schedules show in the list', async ({ page }) => {
  await createHabitViaUi(page, 'Swim');
  await page.getByRole('button', { name: 'Edit Swim' }).click();
  await page.getByRole('radio', { name: 'Chosen weekdays' }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Pick at least one weekday')).toBeVisible();
  for (const d of ['Wed', 'Mon', 'Fri']) await page.getByRole('checkbox', { name: d }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Swim' })).toContainText('Mon, Wed, Fri');
  await page.getByRole('button', { name: 'Edit Swim' }).click();
  await page.getByRole('radio', { name: 'Times a week' }).check();
  await page.getByLabel('Times per week').fill('3');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Swim' })).toContainText('3× a week');
});

test('reorder with up and down', async ({ page }) => {
  await createHabitViaUi(page, 'First');
  await createHabitViaUi(page, 'Second');
  const items = page.getByRole('list', { name: 'Habits', exact: true }).getByRole('listitem');
  await expect(items.first()).toContainText('First');
  await page.getByRole('button', { name: 'Move Second up' }).click();
  await expect(items.first()).toContainText('Second');
});

test('archive asks first and moves the habit to Archived', async ({ page }) => {
  await createHabitViaUi(page, 'Journal', 'Pen');
  await page.getByRole('button', { name: 'Edit Journal' }).click();
  await page.getByRole('button', { name: 'Archive' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('Archive Journal? It stops counting from today; past days keep their colours.');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Archive' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
  await page.getByText('Archived (1)').click();
  await expect(page.getByRole('list', { name: 'Archived habits' })).toContainText('Journal');
  await expect(page.getByRole('list', { name: 'Habits', exact: true })).toHaveCount(0);
});

test('a streak habit needs no target and appears as a streak', async ({ page }) => {
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill('No sugar');
  await page.getByRole('radio', { name: 'Streak (held / slipped)' }).check();
  await expect(page.getByLabel('Target')).toHaveCount(0);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'No sugar' })).toContainText('streak');
});
