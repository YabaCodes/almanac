import { expect, test, type Page } from '@playwright/test';
import { OWNER, makeState } from './workspace/account';
import { go, openWorkspace, sheet } from './workspace/open';

test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    owner => localStorage.setItem('almanac:appearance:' + owner, JSON.stringify({ v42: true })),
    OWNER,
  );
  await page.setViewportSize({ width: 360, height: 680 });
});

async function scrollToEnd(page: Page, selector: string) {
  const body = sheet(page).locator(selector);
  await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
  expect(await body.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await expect(sheet(page).locator('.sheethead')).toBeInViewport({ ratio: 0.95 });
}

test('V4.2 keeps rest separate from sets and follows the exercise through changes', async ({ page, context }) => {
  test.setTimeout(120_000);
  const state = makeState();
  state.ex.push({ ...state.ex[0], id: 'calf', name: 'Single-leg calf raise', primaryMuscle: 'calves' });
  const ws = await openWorkspace(page, context, { state });
  await go(page, 'Train', 'Workout');
  await page.locator('.v-workhero').getByText('Start workout').click();
  const d = sheet(page);
  const figure = d.locator('.sessionFigure');
  await expect(figure).toHaveAttribute('data-side', 'lowerBack');
  await expect(figure.locator('.primary')).toHaveAttribute('data-muscle', 'hamstrings');
  await expect(figure.locator('.secondary[data-muscle="glutes"]')).toHaveCount(1);
  for (const set of [1, 2, 3]) {
    await d.getByLabel('weight ' + set).fill('60');
    await d.getByLabel('reps ' + set).fill('5');
    await d.getByRole('button', { name: 'Log set ' + set }).click();
  }
  await expect(figure).toHaveAttribute('data-side', 'upperFront');
  await expect(d.locator('.entryPanel h3')).toHaveText('Overhead Press');
  const timer = d.locator('.timerBar');
  await expect(timer.getByRole('timer')).toBeVisible();
  const bar = (await timer.boundingBox())!;
  expect((await d.locator('.entryPanel').boundingBox())!.y).toBeGreaterThan(bar.y + bar.height);
  await scrollToEnd(page, '.flow');
  expect(await d.locator('.flow').evaluate(el => el.scrollTop)).toBeGreaterThan(100);
  expect((await timer.boundingBox())!.y).toBeCloseTo(bar.y, 0);
  const tile = d.locator('.exerciseList .finished').first();
  const row = (await tile.boundingBox())!;
  expect((await tile.locator('.indexBubble').boundingBox())!.x - row.x).toBeGreaterThan(10);
  const count = (await tile.locator('.setCount').boundingBox())!;
  expect(row.x + row.width - count.x - count.width).toBeGreaterThan(10);
  const seconds = async () => {
    const [min, sec] = (await timer.getByRole('timer').innerText()).split(':').map(Number);
    return min * 60 + sec;
  };
  const before = await seconds();
  await timer.getByLabel('Add 15 seconds').click();
  await expect.poll(seconds).toBeGreaterThan(before);
  await timer.getByText('Skip rest').click();
  await expect(timer).toContainText('Ready');
  await d.locator('.exerciseList').getByText('Lat Pulldown').click();
  await expect(figure.locator('.primary')).toHaveAttribute('data-muscle', 'lats');
  await d.getByText('Replace', { exact: true }).click();
  await d.getByText('Single-leg calf raise').click();
  await expect(figure.locator('.primary')).toHaveAttribute('data-muscle', 'calves');
  await d.getByText('Add exercise', {exact:true}).click();
  await d.getByText('Goblet Squat').click();
  await expect(figure).toHaveAttribute('data-side', 'lowerFront');
  await expect(d.locator('.completion')).toContainText('3 /');
  expect(ws.errors).toEqual([]);
});

test('V4.2 long lists keep their headers reachable and packing updates in place', async ({ page, context }) => {
  test.setTimeout(100_000);
  const ws = await openWorkspace(page, context);
  const d = sheet(page);
  await page.getByRole('button', { name: 'Quick add', exact: true }).press('Enter');
  await scrollToEnd(page, '.otherBody');
  await d.getByLabel('Close', { exact: true }).click();
  await expect(d).toHaveCount(0);
  await page.getByLabel('Edit your daily rhythm').click();
  await scrollToEnd(page, '.otherBody');
  await d.getByLabel('Close', { exact: true }).click();
  await expect(d).toHaveCount(0);
  await go(page, 'Life', 'Atlas');
  await page.locator('main').getByText('Packing', {exact:true}).click();
  await d.getByText('The basics').click();
  await d.getByText('Passport').click();
  await d.getByText('Add item').click();
  await d.getByRole('textbox', { name: 'Item' }).fill('Umbrella');
  await d.getByText('Add to the list').click();
  await expect(d.locator('.tripStatus')).toContainText('1 of 9 packed');
  const item = d.getByRole('textbox', { name: 'Item' });
  await expect(item).toHaveValue('');
  await item.fill('Sunglasses');
  await d.getByText('Add to the list').click();
  await expect(d.locator('.tripStatus')).toContainText('1 of 10 packed');
  await scrollToEnd(page, '.otherBody');
  await expect(d.getByText('Umbrella')).toBeInViewport();
  expect(ws.errors).toEqual([]);
});
