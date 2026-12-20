import { beforeEach, expect, test } from 'vitest';
import { AlmanacDB } from '../../src/data/db';
import { addToSaved, savePlan } from '../../src/data/plans';
import { addToHabitValue, entriesForDay, listHabitChecks, saveHabit, setHabitValue, softDeleteEntry } from '../../src/data/repo';

let db: AlmanacDB;
const at = new Date('2027-01-03T06:00:00Z');
const DAY = '2027-01-03';
beforeEach(() => { db = new AlmanacDB('almanac-test-' + crypto.randomUUID()); });

const water = () => saveHabit({ name: 'Water', icon: 'droplet', kind: 'count', target: 8, unit: 'cups' }, at, db);
const value = async (habitId: string) =>
  (await entriesForDay(DAY, db)).filter((e) => e.type === 'habit_check' && e.habitId === habitId).map((e) => e.value);

test('adding to a counter starts from nothing, adds up, and may pass its target', async () => {
  const h = await water();
  await addToHabitValue(h.id, DAY, 1, at, db);
  expect(await value(h.id)).toEqual([1]);
  for (let i = 0; i < 9; i++) await addToHabitValue(h.id, DAY, 1, at, db);
  expect(await value(h.id)).toEqual([10]); // above the target of 8: kept
  expect((await entriesForDay(DAY, db))[0].extra).toEqual({ kind: 'count', target: 8 });
});

test('taking away never goes below 0: reaching 0 clears the day, and nothing to take is a no-op', async () => {
  const h = await water();
  await setHabitValue(h.id, DAY, 1500, at, db);
  await addToHabitValue(h.id, DAY, -1000, at, db);
  expect(await value(h.id)).toEqual([500]);
  await addToHabitValue(h.id, DAY, -1000, at, db);
  expect(await value(h.id)).toEqual([]); // cleared, not -500
  const before = await db.outbox.count();
  await addToHabitValue(h.id, DAY, -1, at, db);
  expect(await value(h.id)).toEqual([]);
  expect(await db.outbox.count()).toBe(before);
});

test('two quick adds both land (each reads the stored value, not a stale one)', async () => {
  const h = await water();
  await Promise.all([addToHabitValue(h.id, DAY, 1, at, db), addToHabitValue(h.id, DAY, 1, at, db)]);
  expect(await value(h.id)).toEqual([2]);
});

test('listHabitChecks returns every live check, any day', async () => {
  const h = await water();
  await setHabitValue(h.id, '2026-11-01', 3, at, db);
  await setHabitValue(h.id, DAY, 2, at, db);
  const gone = (await entriesForDay(DAY, db))[0];
  await softDeleteEntry(gone.id, at, db);
  expect((await listHabitChecks(db)).map((e) => [e.day, e.value])).toEqual([['2026-11-01', 3]]);
});

test('money: adding by step may pass the target; taking away stops at 0', async () => {
  const p = await savePlan({ kind: 'money', title: 'Fund', data: { target: 100, currency: 'USD', step: 40, saved: 60 } }, at, db);
  expect((await addToSaved(p.id, 40, at, db)).data.saved).toBe(100);
  expect((await addToSaved(p.id, 40, at, db)).data.saved).toBe(140);
  expect((await addToSaved(p.id, -100, at, db)).data.saved).toBe(40);
  expect((await addToSaved(p.id, -100, at, db)).data.saved).toBe(0);
  await expect(addToSaved('nope', 1, at, db)).rejects.toThrow(/not found/i);
  const other = await savePlan({ kind: 'progress', title: 'P', data: { area: '', quarter: '', note: '', percent: 1 } }, at, db);
  await expect(addToSaved(other.id, 1, at, db)).rejects.toThrow(/money/i);
});
