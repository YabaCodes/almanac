import { expect, test, type Page } from '@playwright/test';
import { makeState, TODAY } from './workspace/account';
import { APP, go, notice, openWorkspace, sheet } from './workspace/open';

// The trip planner: a plan for each day, bookings and a packing list, all
// inside the trip, plus what Today and the trip's card say about them.
test.use({ serviceWorkers: 'block' });

const LONG = { timeout: 15000 };
const card = (page: Page) => page.locator(`${APP} main button.story`).filter({ hasText: 'Lisbon' });
const row = (page: Page, text: string) => sheet(page).locator('button.item').filter({ hasText: text });
const back = (page: Page) => sheet(page).getByRole('button', { name: /^Back to/ });

test('a trip is planned day by day, booked, packed, and says what is still open', async ({ page, context }) => {
  test.setTimeout(180_000);
  const ws = await openWorkspace(page, context);
  const lisbon = () => ws.server.row.payload.trips.find((t: any) => t.id === 'trip1');
  await go(page, 'Life', 'Atlas');
  await card(page).click();
  // Before the dates are set, the day plan asks for them.
  await expect(row(page, 'Day plan')).toContainText('Set the dates below');
  await sheet(page).getByLabel('Start').fill('2027-03-20');
  await sheet(page).getByLabel('End').fill('2027-03-23');
  await sheet(page).getByRole('button', { name: 'Save trip' }).click();
  await card(page).click();
  await expect(row(page, 'Day plan')).toContainText('4 days · nothing planned yet');

  // Day plan: one item on the first day, ticked.
  await row(page, 'Day plan').click();
  await expect(sheet(page).locator('.tripday')).toHaveCount(4);
  await sheet(page).locator('.tripday').first().getByRole('button', { name: 'Plan' }).click();
  await sheet(page).getByLabel('What').fill('Tram 28');
  await sheet(page).getByLabel('Time · optional').fill('09:00');
  await sheet(page).getByRole('button', { name: 'Add to the day' }).click();
  await expect(notice(page)).toContainText('Added to Mar 20');
  const planned = sheet(page).locator('.tripday').first().locator('button.item').filter({ hasText: 'Tram 28' });
  await expect(planned).toContainText('09:00');
  await planned.click();
  await expect.poll(() => lisbon().plan?.map((p: any) => [p.date, p.title, p.time, p.done]), LONG).toEqual([['2027-03-20', 'Tram 28', '09:00', true]]);
  await back(page).click();
  await expect(row(page, 'Day plan')).toContainText('1 of 1 done');

  // Bookings: add one, then record its cost as a trip expense.
  await row(page, 'Bookings').click();
  await sheet(page).getByRole('button', { name: 'Booking', exact: true }).click();
  await sheet(page).getByRole('button', { name: 'Stay', exact: true }).click();
  await sheet(page).getByLabel('What').fill('Guesthouse');
  await sheet(page).getByLabel('Confirmation number · optional').fill('LX4471');
  await sheet(page).getByLabel('Cost · EUR').fill('300');
  await sheet(page).getByRole('button', { name: 'Add booking' }).click();
  const booking = sheet(page).locator('button.item').filter({ hasText: 'Guesthouse' });
  await expect(booking).toContainText('Stay · Ref LX4471 · 300 EUR');
  await expect(sheet(page)).toContainText('0 EUR booked of 300 EUR');
  await sheet(page).getByRole('button', { name: 'Edit booking' }).click();
  await sheet(page).getByRole('button', { name: 'Record 300 EUR as a trip expense' }).click();
  await expect(sheet(page).getByLabel('Note')).toHaveValue('Guesthouse');
  await sheet(page).getByLabel('NT$ per EUR').fill('35');
  await sheet(page).getByRole('button', { name: 'Save expense' }).click();
  await expect(sheet(page)).toContainText('Its cost is recorded in your trip expenses.');
  await expect
    .poll(() => {
      const b = lisbon().bookings?.[0];
      const r = ws.server.row.payload.rows.find((v: any) => v.id === b?.row);
      return [b?.booked, r?.trip, r?.amount, r?.note];
    }, LONG)
    .toEqual([true, 'trip1', 10500, 'Guesthouse']);
  await back(page).click();
  await expect(sheet(page).locator('button.item').filter({ hasText: 'Guesthouse' })).toContainText('Paid');
  await back(page).click();
  await expect(row(page, 'Bookings')).toContainText('All 1 booked');

  // Packing: start from the basics, tick one, add one.
  await row(page, 'Packing').click();
  await sheet(page).getByRole('button', { name: 'The basics' }).click();
  await expect(sheet(page)).toContainText('0 of 8 packed');
  await sheet(page).locator('button.item').filter({ hasText: 'Passport' }).click();
  await sheet(page).getByRole('textbox', { name: 'Item' }).fill('Rain jacket');
  await sheet(page).getByRole('button', { name: 'Clothes', exact: true }).click();
  await sheet(page).getByRole('button', { name: 'Add to the list' }).click();
  await expect(sheet(page)).toContainText('1 of 9 packed');
  await expect(sheet(page).getByRole('textbox', { name: 'Item' })).toHaveValue('');
  // The same item twice is refused, and the list is unchanged.
  await sheet(page).getByRole('textbox', { name: 'Item' }).fill('passport');
  await sheet(page).getByRole('button', { name: 'Add to the list' }).click();
  await expect(notice(page)).toContainText('already on the list');
  await expect.poll(() => lisbon().packing?.length, LONG).toBe(9);
  await back(page).click();
  await expect(row(page, 'Packing')).toContainText('1 of 9 packed');
  // Three days out: the empty days and the packing are what is left.
  await expect(sheet(page).locator('.tripready')).toHaveText('3 days with nothing planned · 8 items to pack');

  // Moving the trip a day later moves its plan with it and keeps the rest.
  await sheet(page).getByLabel('Start').fill('2027-03-21');
  await sheet(page).getByLabel('End').fill('2027-03-24');
  await sheet(page).getByRole('button', { name: 'Save trip' }).click();
  await expect
    .poll(() => [lisbon().start, lisbon().plan?.[0].date, lisbon().bookings?.length, lisbon().packing?.length], LONG)
    .toEqual(['2027-03-21', '2027-03-21', 1, 9]);
  await expect(card(page)).toContainText('3 days with nothing planned · 8 items to pack');

  // Within a week of leaving, Today brings it up.
  await go(page, 'Today');
  await expect(page.locator(`${APP} .tripnow`)).toContainText('Lisbon, Portugal');
  await expect(page.locator(`${APP} .tripnow`)).toContainText('In 4 days');
  expect(ws.errors).toEqual([]);
});

test('on a trip day, Today shows that day’s plan and ticks it', async ({ page, context }) => {
  const state = makeState();
  Object.assign(state.trips[0], {
    start: '2027-03-16',
    end: '2027-03-18',
    plan: [
      { id: 'p1', date: TODAY, title: 'Dinner in Alfama', time: '19:30', done: false },
      { id: 'p2', date: TODAY, title: 'Tram 28', time: '09:00', done: false },
      { id: 'p3', date: '2027-03-18', title: 'Belém', time: '', done: false },
    ],
  });
  const ws = await openWorkspace(page, context, { state });
  const box = page.locator(`${APP} .tripnow`);
  await expect(box).toContainText('Trip in progress');
  // Clock order, today only.
  await expect(box.locator('button.item b')).toHaveText(['Lisbon, Portugal', 'Tram 28', 'Dinner in Alfama']);
  await box.locator('button.item').filter({ hasText: 'Tram 28' }).click();
  await expect.poll(() => ws.server.row.payload.trips[0].plan.find((p: any) => p.id === 'p2').done, LONG).toBe(true);
  await box.getByRole('button', { name: 'Whole plan' }).click();
  await expect(sheet(page).locator('.tripday')).toHaveCount(3);
  await expect(sheet(page)).toContainText('· Today');
  expect(ws.errors).toEqual([]);
});

test('a plan left outside the trip after its dates change can be given a day again', async ({ page, context }) => {
  const state = makeState();
  Object.assign(state.trips[0], {
    start: '2027-03-20',
    end: '2027-03-21',
    plan: [{ id: 'p1', date: '2027-03-25', title: 'Sintra', time: '', done: false }],
  });
  const ws = await openWorkspace(page, context, { state });
  await go(page, 'Life', 'Atlas');
  await card(page).click();
  await row(page, 'Day plan').click();
  await expect(sheet(page)).toContainText('Not on a trip day');
  await sheet(page).getByRole('button', { name: 'Edit plan' }).click();
  await sheet(page).locator('select').selectOption('2027-03-21');
  await sheet(page).getByRole('button', { name: 'Save plan' }).click();
  await expect(sheet(page)).not.toContainText('Not on a trip day');
  await expect.poll(() => ws.server.row.payload.trips[0].plan[0].date, LONG).toBe('2027-03-21');
  expect(ws.errors).toEqual([]);
});
