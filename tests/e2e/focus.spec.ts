import { test, expect, type Page } from '@playwright/test';

// A fixed clock: noon in Taipei on 12 May 2027 (the plan year), so the year labels never depend on the real date.
test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2027-05-12T04:00:00Z')); });

async function addPillar(page: Page, title: string, subtitle: string, milestones: string[] = []) {
  await page.getByRole('button', { name: /^Add (your first )?pillar$/ }).first().click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Title', { exact: true }).fill(title);
  await sheet.getByLabel('Subtitle').fill(subtitle);
  for (const m of milestones) {
    await sheet.getByRole('button', { name: 'Add milestone' }).click();
    await sheet.getByLabel('Milestone text').last().fill(m);
  }
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toBeHidden();
}

test('with no pillars the map invites the first one', async ({ page }) => {
  await page.goto('/almanac/#/year');
  await expect(page.getByText('Your 2027 focus')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add your first pillar' })).toBeVisible();
  await expect(page.getByTestId('pillar-orb')).toHaveCount(0);
});

test('three pillars are drawn as numbered circles around the centre, and tapping one opens its milestones', async ({ page }) => {
  await page.goto('/almanac/#/year');
  await addPillar(page, 'Strength', 'Lift steadily', ['Squat', 'Press']);
  await addPillar(page, 'Craft', 'Ship small things');
  await addPillar(page, 'Rest', 'Sleep well');
  const orbs = page.getByTestId('pillar-orb');
  await expect(orbs).toHaveCount(3);
  await expect(orbs.nth(0)).toContainText('1');
  await expect(orbs.nth(0)).toContainText('Strength');
  await expect(orbs.nth(0)).toContainText('Lift steadily');
  await expect(orbs.nth(2)).toContainText('3');
  await expect(page.getByText('Your 2027 focus')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add pillar' })).toBeVisible();

  await orbs.nth(0).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading', { name: 'Strength' })).toBeVisible();
  await expect(sheet.getByText('0 of 2')).toBeVisible();
  await sheet.getByRole('checkbox', { name: 'Squat' }).check();
  await expect(sheet.getByText('1 of 2')).toBeVisible();
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(orbs.nth(0)).toContainText('1/2');
  // The tick is kept.
  await page.reload();
  await page.getByTestId('pillar-orb').first().click();
  await expect(page.getByRole('dialog').getByRole('checkbox', { name: 'Squat' })).toBeChecked();
});

test('a pillar can be edited and archived; the others renumber', async ({ page }) => {
  await page.goto('/almanac/#/year');
  await addPillar(page, 'Strength', 'Lift');
  await addPillar(page, 'Craft', 'Make');
  await page.getByTestId('pillar-orb').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('dialog').getByLabel('Title', { exact: true }).fill('Power');
  await page.getByRole('dialog').getByRole('button', { name: 'Add milestone' }).click();
  await page.getByRole('dialog').getByLabel('Milestone text').last().fill('Deadlift');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Power' })).toBeVisible();
  await expect(page.getByRole('dialog').getByText('0 of 1')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
  await expect(page.getByTestId('pillar-orb')).toHaveCount(1);
  await expect(page.getByTestId('pillar-orb').first()).toContainText('Craft');
  await expect(page.getByTestId('pillar-orb').first()).toContainText('1');
});

test('the chip row numbers the pillars and opens them; the map holds six', async ({ page }) => {
  await page.goto('/almanac/#/year');
  for (let i = 1; i <= 6; i++) await addPillar(page, `Pillar${i}`, `Sub${i}`);
  await expect(page.getByTestId('pillar-orb')).toHaveCount(6);
  await expect(page.getByRole('button', { name: 'Add pillar' })).toHaveCount(0);
  await page.getByRole('button', { name: '4. Pillar4' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Pillar4' })).toBeVisible();
});

test('archiving a pillar can be undone and it returns with its number', async ({ page }) => {
  await page.goto('/almanac/#/year');
  await addPillar(page, 'Strength', 'Lift');
  await addPillar(page, 'Craft', 'Make');
  await page.getByTestId('pillar-orb').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
  await expect(page.getByTestId('pillar-orb')).toHaveCount(1);
  await page.getByRole('button', { name: 'Undo' }).click();
  const orbs = page.getByTestId('pillar-orb');
  await expect(orbs).toHaveCount(2);
  await expect(orbs.nth(0)).toContainText('Strength');
  await expect(orbs.nth(0)).toContainText('1');
  await expect(orbs.nth(1)).toContainText('Craft');
});
