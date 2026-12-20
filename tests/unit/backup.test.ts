import { beforeEach, expect, test, vi } from 'vitest';
import { BackupError, exportBackup, restoreBackup } from '../../src/data/backup';
import { AlmanacDB } from '../../src/data/db';
import { savePlan } from '../../src/data/plans';
import { createEntry, saveHabit, setSetting, softDeleteEntry, subscribeWrites } from '../../src/data/repo';

let testDb: AlmanacDB;
beforeEach(() => { testDb = new AlmanacDB('almanac-test-' + crypto.randomUUID()); });

const habitInput = { name: 'Run', icon: 'footprints' as const, kind: 'done' as const, target: null, unit: null };

async function snapshot(d: AlmanacDB) {
  return {
    entries: await d.entries.toArray(), habits: await d.habits.toArray(),
    habitSchedules: await d.habitSchedules.toArray(), plans: await d.plans.toArray(), outbox: await d.outbox.toArray(),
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
  expect(parsed).toMatchObject({ app: 'almanac', format: 2 });
  expect(parsed.tables.plans).toEqual([]);
  expect(parsed.tables.entries).toHaveLength(2); // soft-deleted row included
  expect(parsed.outbox).toBeUndefined();
  await testDb.entries.clear(); await testDb.habits.clear(); await testDb.habitSchedules.clear(); await testDb.plans.clear();
  const { counts } = await restoreBackup(blob, testDb);
  expect(counts).toEqual({ entries: 2, habits: 1, habitSchedules: 1, plans: 0 });
  const after = await snapshot(testDb);
  expect(after.entries).toEqual(before.entries);
  expect(after.habits).toEqual(before.habits);
  expect(after.habitSchedules).toEqual(before.habitSchedules);
  expect(after.plans).toEqual(before.plans);
});

test('plans and streak habits survive export then restore, queued for sync', async () => {
  await savePlan({ kind: 'progress', title: 'Ship', data: { area: 'Work', quarter: '2027-Q1', note: '', percent: 30 } }, new Date('2027-01-03T06:00:00Z'), testDb);
  await saveHabit({ ...habitInput, name: 'No sugar', kind: 'streak' }, new Date('2027-01-03T06:00:00Z'), testDb);
  const before = { plans: await testDb.plans.toArray(), habits: await testDb.habits.toArray() };
  const blob = await exportBackup(testDb);
  const other = new AlmanacDB('almanac-test-' + crypto.randomUUID());
  const { counts } = await restoreBackup(blob, other);
  expect(counts.plans).toBe(1);
  expect(await other.plans.toArray()).toEqual(before.plans);
  expect(await other.habits.toArray()).toEqual(before.habits);
  expect((await other.outbox.toArray()).filter((o) => o.table === 'plans')).toHaveLength(1);
});

test('a backup from before plans (format 1, no plans key) still restores', async () => {
  const old = JSON.stringify({ app: 'almanac', format: 1, tables: { entries: [goodEntry], habits: [goodHabit], habitSchedules: [goodSchedule] } });
  const { counts } = await restoreBackup(old, testDb);
  expect(counts).toEqual({ entries: 1, habits: 1, habitSchedules: 1, plans: 0 });
  expect(await testDb.plans.count()).toBe(0);
});

test('a format 2 backup missing a required table other than plans is refused', async () => {
  await expect(restoreBackup(JSON.stringify({ app: 'almanac', format: 2, tables: { entries: [], habits: [] } }), testDb))
    .rejects.toMatchObject({ reason: 'invalid-row' });
});

test('a format 2 backup without plans is refused (only format 1 predates them)', async () => {
  const file = JSON.stringify({ app: 'almanac', format: 2, tables: { entries: [goodEntry], habits: [goodHabit], habitSchedules: [goodSchedule] } });
  await expect(restoreBackup(file, testDb)).rejects.toMatchObject({ reason: 'invalid-row' });
  expect(await testDb.entries.count()).toBe(0);
});

const goodEntry = {
  id: 'e1', type: 'note', day: '2027-01-01', time: null, tz: 'Asia/Taipei', text: 'x', tags: [], people: [],
  place: null, photoIds: [], goalIds: [], habitId: null, value: null, extra: {},
  createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z', deletedAt: null,
};
const wrap = (tables: unknown) => JSON.stringify({ app: 'almanac', format: 1, tables });
const goodHabit = {
  id: 'h1', name: 'Run', icon: 'footprints', color: null, kind: 'done', target: null, unit: null, sort: 1,
  archivedAt: null, createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z', deletedAt: null,
};
const goodSchedule = {
  id: 's1', habitId: 'h1', effectiveFrom: '2027-01-01', rule: { type: 'daily' },
  createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z', deletedAt: null,
};
const goodPlan = {
  id: 'p1', kind: 'money', title: 'Fund', data: { target: 1000, currency: 'USD', step: 50, saved: 0 }, sort: 1,
  archivedAt: null, createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z', deletedAt: null,
};
const only = (t: 'entries' | 'habits' | 'habitSchedules' | 'plans', row: unknown) =>
  wrap({ entries: [], habits: [], habitSchedules: [], plans: [], [t]: [row] });

test.each([
  ['{not json', 'not-json'],
  [JSON.stringify({ app: 'wealth-os', format: 1, tables: {} }), 'not-almanac'],
  [JSON.stringify({ app: 'almanac', format: 3, tables: {} }), 'newer-format'],
  [JSON.stringify({ app: 'almanac', format: 1, tables: { entries: [{ type: 'note' }], habits: [], habitSchedules: [] } }), 'invalid-row'],
  [wrap({ entries: [{ ...goodEntry, day: '1 Jan' }], habits: [], habitSchedules: [] }), 'invalid-row'],
  [wrap({ entries: [{ ...goodEntry, type: 'bogus' }], habits: [], habitSchedules: [] }), 'invalid-row'],
  [wrap({ entries: [goodEntry, { ...goodEntry, id: 'e2', tags: 'a' }], habits: [], habitSchedules: [] }), 'invalid-row'],
  [wrap({ entries: [goodEntry], habits: [], habitSchedules: [{ id: 's' }] }), 'invalid-row'],
  [wrap({ entries: [goodEntry], habits: 'nope', habitSchedules: [] }), 'invalid-row'],
  [only('entries', { ...goodEntry, updatedAt: 'yesterday' }), 'invalid-row'],
  [only('entries', { ...goodEntry, createdAt: '' }), 'invalid-row'],
  [only('entries', { ...goodEntry, deletedAt: '2027-13-01T00:00:00Z' }), 'invalid-row'],
  [only('entries', { ...goodEntry, day: '2027-02-30' }), 'invalid-row'],
  [only('entries', { ...goodEntry, day: '0000-01-01' }), 'invalid-row'],
  [only('entries', { ...goodEntry, text: 'a\u0000b' }), 'invalid-row'],
  [only('entries', { ...goodEntry, tags: ['ok', 'x\u0000'] }), 'invalid-row'],
  [only('entries', { ...goodEntry, extra: { deep: { note: '\u0000' } } }), 'invalid-row'],
  [only('habits', { ...goodHabit, kind: 'weird' }), 'invalid-row'],
  [only('plans', { ...goodPlan, kind: 'weird' }), 'invalid-row'],
  [only('plans', { ...goodPlan, title: 5 }), 'invalid-row'],
  [only('plans', { ...goodPlan, data: { ...goodPlan.data, target: 0 } }), 'invalid-row'],
  [only('plans', { ...goodPlan, data: 'x' }), 'invalid-row'],
  [only('plans', { ...goodPlan, updatedAt: 'later' }), 'invalid-row'],
  [only('plans', { ...goodPlan, sort: 'a' }), 'invalid-row'],
  [only('plans', { ...goodPlan, title: 'a\u0000b' }), 'invalid-row'],
  [wrap({ entries: [], habits: [], habitSchedules: [], plans: 'nope' }), 'invalid-row'],
  [only('habits', { ...goodHabit, archivedAt: 'soon' }), 'invalid-row'],
  [only('habits', { ...goodHabit, name: 'Run\u0000' }), 'invalid-row'],
  [only('habitSchedules', { ...goodSchedule, effectiveFrom: '2027-04-31' }), 'invalid-row'],
  [only('habitSchedules', { ...goodSchedule, updatedAt: 'not a date' }), 'invalid-row'],
  [only('habitSchedules', { ...goodSchedule, rule: { type: 'weekdays' } }), 'invalid-row'],
  [only('habitSchedules', { ...goodSchedule, rule: { type: 'weekdays', days: 'mon' } }), 'invalid-row'],
  [only('habitSchedules', { ...goodSchedule, rule: { type: 'weekdays', days: [1, 7] } }), 'invalid-row'],
  [only('habitSchedules', { ...goodSchedule, rule: { type: 'weekdays', days: [1.5] } }), 'invalid-row'],
  [only('habitSchedules', { ...goodSchedule, rule: { type: 'weekdays', days: ['1'] } }), 'invalid-row'],
  [only('habitSchedules', { ...goodSchedule, rule: { type: 'perWeek' } }), 'invalid-row'],
  [only('habitSchedules', { ...goodSchedule, rule: { type: 'perWeek', times: 0 } }), 'invalid-row'],
  [only('habitSchedules', { ...goodSchedule, rule: { type: 'perWeek', times: 8 } }), 'invalid-row'],
  [only('habitSchedules', { ...goodSchedule, rule: { type: 'perWeek', times: '3' } }), 'invalid-row'],
  [only('habitSchedules', { ...goodSchedule, rule: { type: 'perWeek', times: 2.5 } }), 'invalid-row'],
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

test('every rule shape the app writes is accepted', async () => {
  const rules = [{ type: 'daily' }, { type: 'weekdays', days: [0, 1, 3, 6] }, { type: 'perWeek', times: 1 }, { type: 'perWeek', times: 7 }, { type: 'none' }];
  const input = wrap({ entries: [], habits: [goodHabit], habitSchedules: rules.map((rule, i) => ({ ...goodSchedule, id: `s${i}`, rule })) });
  expect((await restoreBackup(input, testDb)).counts.habitSchedules).toBe(5);
});

test('good rows of every table are accepted, with real dates such as 29 February 2028', async () => {
  const input = wrap({ entries: [{ ...goodEntry, day: '2028-02-29' }], habits: [goodHabit], habitSchedules: [goodSchedule] });
  expect((await restoreBackup(input, testDb)).counts).toEqual({ entries: 1, habits: 1, habitSchedules: 1, plans: 0 });
});

test('a restore stores timestamps in the app\'s own form', async () => {
  const input = wrap({
    entries: [{ ...goodEntry, createdAt: '2027-01-01T08:00:00+08:00', updatedAt: '2027-01-01T00:00:00Z', deletedAt: '2027-01-02T00:00:00.5Z' }],
    habits: [{ ...goodHabit, archivedAt: '2027-01-03T09:00:00+09:00' }],
    habitSchedules: [{ ...goodSchedule, updatedAt: '2027-01-01T01:00:00.123+01:00' }],
  });
  await restoreBackup(input, testDb);
  expect(await testDb.entries.get('e1')).toMatchObject({
    createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z', deletedAt: '2027-01-02T00:00:00.500Z', day: '2027-01-01',
  });
  expect((await testDb.habits.get('h1'))!.archivedAt).toBe('2027-01-03T00:00:00.000Z');
  expect(await testDb.habitSchedules.get('s1')).toMatchObject({ updatedAt: '2027-01-01T00:00:00.123Z', effectiveFrom: '2027-01-01' });
});

test('a restore forgets the sync position, so the next sync pulls everything again', async () => {
  await testDb.meta.bulkPut([
    { key: 'cursor:entries', value: '2027-01-01T00:00:00.1+00:00' }, { key: 'cursor:habits', value: 'x' },
    { key: 'cursor:habitSchedules', value: 'x' }, { key: 'lastSyncedAt', value: '2027-01-01T00:00:00.000Z' },
    { key: 'sync-held:entries:old', value: { seq: 1, code: '23514' } }, { key: 'rolloverHour', value: 2 },
  ]);
  await restoreBackup(wrap({ entries: [goodEntry], habits: [], habitSchedules: [] }), testDb);
  expect((await testDb.meta.toArray()).map((m) => m.key)).toEqual(['restore-gen', 'rolloverHour']);
});

test('each restore bumps the restore generation, so a sync already running drops what it fetched', async () => {
  expect(await testDb.meta.get('restore-gen')).toBeUndefined();
  await restoreBackup(wrap({ entries: [], habits: [], habitSchedules: [] }), testDb);
  expect((await testDb.meta.get('restore-gen'))!.value).toBe(1);
  await restoreBackup(wrap({ entries: [], habits: [], habitSchedules: [] }), testDb);
  expect((await testDb.meta.get('restore-gen'))!.value).toBe(2);
  await expect(restoreBackup('{not json', testDb)).rejects.toBeInstanceOf(BackupError);
  expect((await testDb.meta.get('restore-gen'))!.value).toBe(2);
});

test('a refused restore keeps the sync position too', async () => {
  await testDb.meta.put({ key: 'cursor:entries', value: 'x' });
  await expect(restoreBackup(only('habits', { ...goodHabit, kind: 'weird' }), testDb)).rejects.toBeInstanceOf(BackupError);
  expect(await testDb.meta.get('cursor:entries')).toEqual({ key: 'cursor:entries', value: 'x' });
});

test('restore accepts a backup containing a commitment entry', async () => {
  const c = await createEntry(
    { type: 'commitment', text: 'call mum', extra: { to: 'self', dueDay: '2027-01-05', status: 'open', closedOn: null } },
    new Date('2027-01-03T06:00:00Z'), testDb,
  );
  const file = await exportBackup(testDb);
  const other = new AlmanacDB('almanac-test-' + crypto.randomUUID());
  await restoreBackup(file, other);
  expect((await other.entries.get(c.id))?.extra).toMatchObject({ dueDay: '2027-01-05', status: 'open' });
});

test('restore accepts a place with a city, a place from before v0.3 without one, and rejects a malformed place', async () => {
  const place = { name: 'Example Café', lat: 10.75, lng: 20.25, country: 'TW', city: 'Rivertown' };
  const { city: _city, ...old } = place;
  await restoreBackup(new Blob([only('entries', { ...goodEntry, place })]), testDb);
  expect((await testDb.entries.get('e1'))?.place).toEqual(place);
  await restoreBackup(new Blob([only('entries', { ...goodEntry, place: old })]), testDb);
  await expect(restoreBackup(new Blob([only('entries', { ...goodEntry, place: { name: 1 } })]), testDb)).rejects.toBeInstanceOf(BackupError);
  await expect(restoreBackup(new Blob([only('entries', { ...goodEntry, place: { ...place, lat: 'x' } })]), testDb)).rejects.toBeInstanceOf(BackupError);
});
