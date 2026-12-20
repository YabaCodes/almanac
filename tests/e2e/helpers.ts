import { expect, type Page } from '@playwright/test';

/** Creates a daily, done-kind habit through the Habits screen. */
export async function createHabitViaUi(page: Page, name: string, icon = 'Dumbbell'): Promise<void> {
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByRole('radio', { name: icon }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: name })).toBeVisible();
}
