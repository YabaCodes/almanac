import { beforeEach, expect, test, vi } from 'vitest';
import { BackupError, exportBackup, restoreBackup } from '../../src/data/backup';
import { AlmanacDB } from '../../src/data/db';
import { createEntry, saveHabit, setSetting, softDeleteEntry, subscribeWrites } from '../../src/data/repo';

let testDb: AlmanacDB;
beforeEach(() => { testDb = new AlmanacDB('almanac-test-' + crypto.randomUUID()); });

const habitInput = { name: 'Run', icon: 'footprints' as const, kind: 'done' as const, target: null, unit: null };

async function snapshot(d: AlmanacDB) {
  return {
    entries: await d.entries.toArray(), habits: await d.habits.toArray(),
    habitSchedules: await d.habitSchedules.toArray(), outbox: await d.outbox.toArray(),
  };
}

async function seed() {
  await saveHabit(habitInput, new Date('2027-01-03T06:00:00Z'), testDb);
  const a = await createEntry({ type: 'note', text: 'one' }, new Date('2027-01-03T06:00:00Z'), testDb);
  const b = await createEntry({ type: 'moment', text: 'two' }, new Date('2027-01-03T07:00:00Z'), testDb);
  await softDeleteEntry(b.id, new Date('2027-01-03T08:00:00Z'), testDb);
  return a;
}

test('export then restore gives the same rows', async () => {
  await seed();
  const before = await snapshot(testDb);
  const blob = await exportBackup(testDb);
  expect(blob.type).toBe('application/json');
  const parsed = JSON.parse(await blob.text());
  expect(parsed).toMatchObject({ app: 'almanac', format: 1 });
  expect(parsed.tables.entries).toHaveLength(2); // soft-deleted row included
  expect(parsed.outbox).toBeUndefined();
  await testDb.entries.clear(); await testDb.habits.clear(); await testDb.habitSchedules.clear();
  const { counts } = await restoreBackup(blob, testDb);
  expect(counts).toEqual({ entries: 2, habits: 1, habitSchedules: 1 });
  const after = await snapshot(testDb);
  expect(after.entries).toEqual(before.entries);
  expect(after.habits).toEqual(before.habits);
  expect(after.habitSchedules).toEqual(before.habitSchedules);
});

const goodEntry = {
  id: 'e1', type: 'note', day: '2027-01-01', time: null, tz: 'Asia/Taipei', text: 'x', tags: [], people: [],
  place: null, photoIds: [], goalIds: [], habitId: null, value: null, extra: {},
  createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z', deletedAt: null,
};
const wrap = (tables: unknown) => JSON.stringify({ app: 'almanac', format: 1, tables });

test.each([
  ['{not json', 'not-json'],
  [JSON.stringify({ app: 'wealth-os', format: 1, tables: {} }), 'not-almanac'],
  [JSON.stringify({ app: 'almanac', format: 2, tables: {} }), 'newer-format'],
  [JSON.stringify({ app: 'almanac', format: 1, tables: { entries: [{ type: 'note' }], habits: [], habitSchedules: [] } }), 'invalid-row'],
  [wrap({ entries: [{ ...goodEntry, day: '1 Jan' }], habits: [], habitSchedules: [] }), 'invalid-row'],
  [wrap({ entries: [{ ...goodEntry, type: 'bogus' }], habits: [], habitSchedules: [] }), 'invalid-row'],
  [wrap({ entries: [goodEntry, { ...goodEntry, id: 'e2', tags: 'a' }], habits: [], habitSchedules: [] }), 'invalid-row'],
  [wrap({ entries: [goodEntry], habits: [], habitSchedules: [{ id: 's' }] }), 'invalid-row'],
  [wrap({ entries: [goodEntry], habits: 'nope', habitSchedules: [] }), 'invalid-row'],
])('a bad backup changes nothing (%s)', async (input, reason) => {
  await seed();
  const before = await snapshot(testDb);
  await expect(restoreBackup(input, testDb)).rejects.toMatchObject({ reason });
  await expect(restoreBackup(input, testDb)).rejects.toBeInstanceOf(BackupError);
  expect(await snapshot(testDb)).toEqual(before);
});

test('a restore queues every row for sync and keeps unknown fields', async () => {
  await seed();
  const input = wrap({ entries: [{ ...goodEntry, futureField: 7 }], habits: [], habitSchedules: [] });
  await restoreBackup(input, testDb);
  expect(await testDb.entries.toArray()).toEqual([{ ...goodEntry, futureField: 7 }]);
  const outbox = await testDb.outbox.toArray();
  expect(outbox.map((o) => [o.table, o.rowId])).toEqual([['entries', 'e1']]);
});

test('a restore notifies write subscribers once after commit', async () => {
  const cb = vi.fn();
  const off = subscribeWrites(cb);
  await restoreBackup(wrap({ entries: [goodEntry], habits: [], habitSchedules: [] }), testDb);
  off();
  expect(cb).toHaveBeenCalledTimes(1);
});

test('settings are not part of a backup', async () => {
  await setSetting('rolloverHour', 2, testDb);
  const parsed = JSON.parse(await (await exportBackup(testDb)).text());
  expect(JSON.stringify(parsed)).not.toContain('rolloverHour');
});
