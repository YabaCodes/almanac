import { beforeEach, expect, test, vi } from 'vitest';
import { AlmanacDB } from '../../src/data/db';
import {
  allSchedules, archiveHabit, createEntry, entriesBetween, entriesForDay, getSetting, listHabits, moveCommitment, setCommitmentStatus,
  moveHabit, saveHabit, setHabitValue, setSchedule, setSetting, softDeleteEntry, subscribeWrites,
  undoDelete, updateEntry,
} from '../../src/data/repo';

let testDb: AlmanacDB;
const at = new Date('2027-01-03T06:00:00Z');
beforeEach(() => { testDb = new AlmanacDB('almanac-test-' + crypto.randomUUID()); });

const habitInput = { name: 'Run', icon: 'footprints' as const, kind: 'done' as const, target: null, unit: null };

test('production database is named almanac', () => {
  expect(new AlmanacDB().name).toBe('almanac');
});

test('createEntry files by local day and queues the row', async () => {
  const e = await createEntry({ type: 'note', text: 'late one' }, new Date('2027-01-01T17:30:00Z'), testDb);
  expect([e.day, e.time, e.tz]).toEqual(['2027-01-01', '01:30', 'Asia/Taipei']);
  expect(await testDb.outbox.toArray()).toMatchObject([{ table: 'entries', rowId: e.id }]);
});

test('createEntry uses the stored rolloverHour from the same database', async () => {
  await setSetting('rolloverHour', 2, testDb);
  const late = new Date('2027-01-01T18:30:00Z'); // 02:30 in Taipei
  expect((await createEntry({ type: 'note', text: 'x' }, late, testDb)).day).toBe('2027-01-02');
  const other = new AlmanacDB('almanac-test-' + crypto.randomUUID());
  expect((await createEntry({ type: 'note', text: 'x' }, late, other)).day).toBe('2027-01-01');
});

test('updates move updatedAt forward even if the clock went back', async () => {
  const e = await createEntry({ type: 'note', text: 'a' }, new Date('2027-01-02T10:00:00Z'), testDb);
  const u = await updateEntry(e.id, { text: 'b' }, new Date('2027-01-02T09:00:00Z'), testDb);
  expect(u.updatedAt > e.updatedAt).toBe(true);
  expect(u.text).toBe('b');
});

test('soft delete hides, undo restores, both queue and bump updatedAt', async () => {
  const e = await createEntry({ type: 'note', text: 'a' }, at, testDb);
  expect((await entriesForDay(e.day, testDb)).length).toBe(1);
  await softDeleteEntry(e.id, at, testDb);
  expect((await entriesForDay(e.day, testDb)).length).toBe(0);
  const deleted = (await testDb.entries.get(e.id))!;
  expect(deleted.deletedAt).not.toBeNull();
  expect(deleted.updatedAt > e.updatedAt).toBe(true);
  await undoDelete(e.id, at, testDb);
  expect((await entriesForDay(e.day, testDb)).length).toBe(1);
  expect((await testDb.entries.get(e.id))!.updatedAt > deleted.updatedAt).toBe(true);
  expect(await testDb.outbox.count()).toBe(3);
});

test('entriesBetween is live only, ordered by day then time', async () => {
  const b = await createEntry({ type: 'note', text: 'b', day: '2027-01-05' }, new Date('2027-01-05T02:00:00Z'), testDb);
  const a2 = await createEntry({ type: 'note', text: 'a2', day: '2027-01-04' }, new Date('2027-01-04T08:00:00Z'), testDb);
  const a1 = await createEntry({ type: 'note', text: 'a1', day: '2027-01-04' }, new Date('2027-01-04T01:00:00Z'), testDb);
  const gone = await createEntry({ type: 'note', text: 'gone', day: '2027-01-04' }, at, testDb);
  await softDeleteEntry(gone.id, at, testDb);
  const out = await entriesBetween('2027-01-04', '2027-01-05', testDb);
  expect(out.map((x) => x.id)).toEqual([a1.id, a2.id, b.id]);
});

test('one live habit check per habit and day', async () => {
  const h = await saveHabit(habitInput, at, testDb);
  await setHabitValue(h.id, '2027-01-03', 1, at, testDb);
  await setHabitValue(h.id, '2027-01-03', 15, at, testDb);
  const live = (await entriesForDay('2027-01-03', testDb)).filter((x) => x.type === 'habit_check');
  expect(live).toMatchObject([{ value: 15 }]);
  expect(await testDb.entries.count()).toBe(1);
  await setHabitValue(h.id, '2027-01-03', null, at, testDb);
  expect((await entriesForDay('2027-01-03', testDb)).length).toBe(0);
  const before = await testDb.outbox.count();
  await setHabitValue(h.id, '2027-01-03', null, at, testDb); // no-op
  expect(await testDb.outbox.count()).toBe(before);
  await setHabitValue(h.id, '2027-01-03', 2, at, testDb); // after delete: a fresh live row
  expect((await entriesForDay('2027-01-03', testDb)).length).toBe(1);
});

test('each check keeps the kind and target it was logged against', async () => {
  const h = await saveHabit({ name: 'Read', icon: 'book-open', kind: 'count', target: 20, unit: 'pages' }, at, testDb);
  await setHabitValue(h.id, '2027-01-03', 20, at, testDb);
  const first = (await entriesForDay('2027-01-03', testDb))[0];
  expect(first.extra).toEqual({ kind: 'count', target: 20 });

  await saveHabit({ name: 'Read', icon: 'book-open', kind: 'count', target: 30, unit: 'pages', id: h.id }, at, testDb);
  expect((await testDb.entries.get(first.id))!.extra).toEqual({ kind: 'count', target: 20 }); // the past is untouched
  await setHabitValue(h.id, '2027-01-04', 12, at, testDb);
  expect((await entriesForDay('2027-01-04', testDb))[0].extra).toEqual({ kind: 'count', target: 30 });

  await setHabitValue(h.id, '2027-01-03', 25, at, testDb); // a changed value is logged against today's goal
  expect((await testDb.entries.get(first.id))!).toMatchObject({ value: 25, extra: { kind: 'count', target: 30 } });
  await setHabitValue(h.id, '2027-01-03', null, at, testDb);
  expect((await testDb.entries.get(first.id))!.extra).toEqual({ kind: 'count', target: 30 });
});

test('new habit gets a schedule from today; same-day schedule edits replace', async () => {
  const h = await saveHabit(habitInput, new Date('2027-01-01T17:30:00Z'), testDb);
  let s = await allSchedules(testDb);
  expect(s).toMatchObject([{ habitId: h.id, effectiveFrom: '2027-01-01', rule: { type: 'daily' } }]);
  await setSchedule(h.id, { type: 'perWeek', times: 3 }, '2027-01-01', at, testDb);
  s = await allSchedules(testDb);
  expect(s).toHaveLength(1);
  expect(s[0].rule).toEqual({ type: 'perWeek', times: 3 });
  await setSchedule(h.id, { type: 'daily' }, '2027-02-01', at, testDb);
  expect(await allSchedules(testDb)).toHaveLength(2);
});

test('saveHabit sorts, edits, and bumps updatedAt', async () => {
  const a = await saveHabit(habitInput, at, testDb);
  const b = await saveHabit({ ...habitInput, name: 'Read' }, at, testDb);
  expect([a.sort, b.sort]).toEqual([1, 2]);
  const a2 = await saveHabit({ ...habitInput, id: a.id, name: 'Run far' }, new Date('2020-01-01'), testDb);
  expect(a2.name).toBe('Run far');
  expect(a2.sort).toBe(1);
  expect(a2.updatedAt > a.updatedAt).toBe(true);
  await moveHabit(b.id, -1, at, testDb);
  expect((await listHabits(false, testDb)).map((h) => h.name)).toEqual(['Read', 'Run far']);
});

test('archiveHabit hides the habit and adds a none schedule', async () => {
  const h = await saveHabit(habitInput, at, testDb);
  await archiveHabit(h.id, '2027-02-01', at, testDb);
  expect(await listHabits(false, testDb)).toHaveLength(0);
  expect(await listHabits(true, testDb)).toHaveLength(1);
  expect((await allSchedules(testDb)).some((s) => s.rule.type === 'none' && s.effectiveFrom === '2027-02-01')).toBe(true);
});

test('settings round-trip with fallback and are not queued', async () => {
  expect(await getSetting('rolloverHour', 4, testDb)).toBe(4);
  await setSetting('rolloverHour', 3, testDb);
  expect(await getSetting('rolloverHour', 4, testDb)).toBe(3);
  expect(await testDb.outbox.count()).toBe(0);
});

test('every write leaves exactly one outbox item', async () => {
  const e = await createEntry({ type: 'note', text: 'a' }, at, testDb);
  await updateEntry(e.id, { text: 'b' }, at, testDb);
  await softDeleteEntry(e.id, at, testDb);
  await undoDelete(e.id, at, testDb);
  const c = await createEntry({ type: 'moment', text: 'c' }, at, testDb);
  expect(c.id).not.toBe(e.id);
  expect(await testDb.outbox.count()).toBe(5);
});

test('subscribeWrites fires after commit, survives a throwing listener, and unsubscribes', async () => {
  const seen: number[] = [];
  const off1 = subscribeWrites(() => { throw new Error('boom'); });
  const off2 = subscribeWrites(() => { void testDb.entries.count().then((n) => seen.push(n)); });
  const warn = vi.spyOn(console, 'error').mockImplementation(() => {});
  await createEntry({ type: 'note', text: 'a' }, at, testDb);
  await new Promise((r) => setTimeout(r, 10));
  expect(seen).toEqual([1]);
  warn.mockRestore();
  off1(); off2();
  await createEntry({ type: 'note', text: 'b' }, at, testDb);
  await new Promise((r) => setTimeout(r, 10));
  expect(seen).toEqual([1]);
});

test('setCommitmentStatus and moveCommitment merge extra, stamp the row and queue it', async () => {
  const c = await createEntry(
    { type: 'commitment', text: 'call mum', extra: { to: 'self', dueDay: '2027-01-03', status: 'open', closedOn: null, keep: 1 } },
    at, testDb,
  );
  await testDb.outbox.clear();
  await setCommitmentStatus(c.id, 'kept', '2027-01-03', new Date('2027-01-03T07:00:00Z'), testDb);
  let row = (await testDb.entries.get(c.id))!;
  expect(row.extra).toEqual({ to: 'self', dueDay: '2027-01-03', status: 'kept', closedOn: '2027-01-03', keep: 1 });
  expect(row.updatedAt > c.updatedAt).toBe(true);
  expect(await testDb.outbox.count()).toBe(1);
  await moveCommitment(c.id, '2027-01-10', new Date('2027-01-03T08:00:00Z'), testDb);
  row = (await testDb.entries.get(c.id))!;
  expect(row.extra).toEqual({ to: 'self', dueDay: '2027-01-10', status: 'open', closedOn: null, keep: 1 });
  expect(await testDb.outbox.count()).toBe(2);
});
