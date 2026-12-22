import { test, expect, type Page } from '@playwright/test';
import { createHabitViaUi } from './helpers';

async function addBlock(page: Page, f: { time: string; title: string; note?: string; habit?: string; checkin?: boolean }) {
  await page.getByRole('button', { name: 'Add block' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Time').fill(f.time);
  await sheet.getByLabel('Title').fill(f.title);
  if (f.note) await sheet.getByLabel('Note').fill(f.note);
  if (f.habit) await sheet.getByRole('checkbox', { name: f.habit }).check();
  if (f.checkin) await sheet.getByRole('checkbox', { name: 'Includes check-in' }).check();
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toBeHidden();
}

test('rhythm blocks: add in any order, they show in time order on Today; edit; remove with Undo', async ({ page }) => {
  await createHabitViaUi(page, 'Read');
  await page.goto('/almanac/#/settings');
  await expect(page.getByRole('heading', { name: 'Daily rhythm' })).toBeVisible();
  await addBlock(page, { time: '21:30', title: 'Wind down', checkin: true });
  await addBlock(page, { time: '07:00', title: 'Start', note: 'Slow morning', habit: 'Read' });
  const rows = page.getByTestId('rhythm-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('Start');
  await expect(rows.nth(1)).toContainText('Check-in');

  await page.goto('/almanac/#/today');
  const blocks = page.getByTestId('rhythm-block');
  await expect(blocks).toHaveCount(2);
  await expect(blocks.first()).toContainText('07:00');
  await expect(blocks.first()).toContainText('Start');
  await expect(blocks.nth(1)).toContainText('Wind down');

  await page.goto('/almanac/#/settings');
  await page.getByRole('button', { name: 'Edit Start' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Title').fill('Early start');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(rows.first()).toContainText('Early start');

  await page.getByRole('button', { name: 'Edit Early start' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await expect(rows).toHaveCount(1);
  await expect(page.getByText('Removed Early start')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('Early start');
});

test('Settings lists blocks in the Almanac day\'s order, like Today: 00:30 after 23:00', async ({ page }) => {
  await page.goto('/almanac/#/settings');
  await addBlock(page, { time: '00:30', title: 'Lights out' });
  await addBlock(page, { time: '23:00', title: 'Read in bed' });
  await addBlock(page, { time: '06:00', title: 'Wake' });
  await expect(page.getByTestId('rhythm-row')).toHaveText([/Wake/, /Read in bed/, /Lights out/]);
});

test('a block needs a time and a title', async ({ page }) => {
  await page.goto('/almanac/#/settings');
  await page.getByRole('button', { name: 'Add block' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet.getByText('Pick a time')).toBeVisible();
  await expect(sheet.getByText('Give the block a title')).toBeVisible();
});

test('Obsidian .md offers Copy, Download and (with share support) Share', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await page.addInitScript(() => { (navigator as unknown as { share: unknown }).share = async () => {}; });
  await page.goto('/almanac/#/today');
  await page.getByRole('button', { name: 'Obsidian .md' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByLabel(/^Preview of \d{4}-\d{2}-\d{2}\.md$/)).toContainText('type: daily');
  await expect(sheet.getByRole('button', { name: 'Copy' })).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Share' })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), sheet.getByRole('button', { name: 'Download .md' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^\d{4}-\d{2}-\d{2}\.md$/);
});

test('Daily rhythm filters and edits individual weekdays', async ({ page }) => {
  await page.goto('/almanac/#/settings');
  await addBlock(page, {time:'11:00',title:'Workshop'});
  await page.getByRole('button',{name:'Edit Workshop'}).click();
  const sheet = page.getByRole('dialog');
  for (const name of ['Mon','Tue','Wed','Thu','Fri','Sun']) {
    await sheet.getByRole('button',{name,exact:true}).click();
  }
  await sheet.getByRole('button',{name:'Save',exact:true}).click();
  await expect(sheet).toBeHidden();
  const days=page.getByRole('group',{name:'View schedule by weekday'});
  await days.getByRole('button',{name:'Tue'}).click();
  await expect(page.getByTestId('rhythm-row')).toHaveCount(0);
  await days.getByRole('button',{name:'Sat'}).click();
  await expect(page.getByTestId('rhythm-row')).toContainText('Workshop');
});
