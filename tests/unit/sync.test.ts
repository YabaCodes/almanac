import { beforeEach, expect, test } from 'vitest';
import { exportBackup, restoreBackup } from '../../src/data/backup';
import { AlmanacDB } from '../../src/data/db';
import {
  createEntry, healDuplicateCheckins, healDuplicateChecks, saveCheckin, saveHabit, setHabitValue, softDeleteEntry, subscribeWrites, updateEntry,
} from '../../src/data/repo';
import type { Entry, Habit, HabitSchedule, Plan } from '../../src/domain/types';
import { pullAll, pushOutbox, resetCursors } from '../../src/sync/engine';
import { savePlan, patchPlanData } from '../../src/data/plans';
import { fromRow, SYNC_TABLES, toRow } from '../../src/sync/mapping';
import { toRemoteError } from '../../src/sync/remote';
import { FakeRemote, micros, pgTimestamp, USER_ID } from './fakeRemote';

let dbA: AlmanacDB;
let dbB: AlmanacDB;
let remote: FakeRemote;
const at = new Date('2027-01-03T06:00:00Z');
const T = (hhmm: string) => new Date(`2027-01-03T${hhmm}:00Z`);

beforeEach(() => {
  dbA = new AlmanacDB('almanac-test-' + crypto.randomUUID());
  dbB = new AlmanacDB('almanac-test-' + crypto.randomUUID());
  remote = new FakeRemote();
});

async function entryOnBoth(text = 'shared'): Promise<Entry> {
  const e = await createEntry({ type: 'note', text }, T('09:00'), dbA);
  await pushOutbox(dbA, remote);
  await pullAll(dbB, remote);
  expect(await dbB.entries.get(e.id)).toEqual(e);
  return e;
}

// ---------- push ----------

test('offline writes all reach the server once the push runs', async () => {
  for (const t of ['a', 'b', 'c']) await createEntry({ type: 'note', text: t }, at, dbA);
  expect(await pushOutbox(dbA, remote)).toBe(3);
  expect(remote.rows('entries')).toHaveLength(3);
  expect(await dbA.outbox.count()).toBe(0);
});

test('a write made during a push is not dropped', async () => {
  await createEntry({ type: 'note', text: 'first' }, at, dbA);
  const release = remote.blockNextPush();
  const pushing = pushOutbox(dbA, remote);
  await createEntry({ type: 'note', text: 'during' }, at, dbA);
  release(); await pushing;
  expect(await dbA.outbox.count()).toBe(1);
  await pushOutbox(dbA, remote);
  expect(remote.rows('entries').map((r) => r.text).sort()).toEqual(['during', 'first']);
});

test('an edit made during a push of the same row is pushed again', async () => {
  const e = await createEntry({ type: 'note', text: 'v1' }, T('09:00'), dbA);
  const release = remote.blockNextPush();
  const pushing = pushOutbox(dbA, remote);
  await new Promise((r) => setTimeout(r, 10)); // the push has read v1 and is waiting
  await updateEntry(e.id, { text: 'v2' }, T('09:01'), dbA);
  release(); await pushing;
  expect(await dbA.outbox.count()).toBe(1);
  await pushOutbox(dbA, remote);
  expect(remote.rows('entries').map((r) => r.text)).toEqual(['v2']);
});

test('pushing the same row twice leaves one row', async () => {
  const e = await createEntry({ type: 'note', text: 'a' }, T('09:00'), dbA);
  await pushOutbox(dbA, remote);
  await updateEntry(e.id, { text: 'b' }, T('09:01'), dbA);
  await pushOutbox(dbA, remote);
  expect(remote.rows('entries')).toHaveLength(1);
  expect(remote.rows('entries')[0].text).toBe('b');
});

test('several queued changes to one row push it once, in its latest form', async () => {
  const e = await createEntry({ type: 'note', text: 'a' }, T('09:00'), dbA);
  await updateEntry(e.id, { text: 'b' }, T('09:01'), dbA);
  await updateEntry(e.id, { text: 'c' }, T('09:02'), dbA);
  expect(await dbA.outbox.count()).toBe(3);
  expect(await pushOutbox(dbA, remote)).toBe(1);
  expect(remote.rows('entries').map((r) => r.text)).toEqual(['c']);
  expect(await dbA.outbox.count()).toBe(0);
});

test('push sends habits and schedules too, in chunks of 200', async () => {
  await saveHabit({ name: 'Run', icon: 'footprints', kind: 'done', target: null, unit: null }, at, dbA);
  for (let i = 0; i < 450; i++) await createEntry({ type: 'note', text: String(i) }, at, dbA);
  const pushed = await pushOutbox(dbA, remote);
  expect(pushed).toBe(452);
  expect(remote.rows('habits')).toHaveLength(1);
  expect(remote.rows('habitSchedules')).toHaveLength(1);
  expect(remote.rows('entries')).toHaveLength(450);
  expect(remote.pushCalls).toBe(2 + 3); // habits, schedules, entries 200 + 200 + 50
});

test('a failed push keeps the whole outbox', async () => {
  for (const t of ['a', 'b']) await createEntry({ type: 'note', text: t }, at, dbA);
  remote.failNextPush = new Error('boom');
  await expect(pushOutbox(dbA, remote)).rejects.toThrow('boom');
  expect(await dbA.outbox.count()).toBe(2);
  expect(await pushOutbox(dbA, remote)).toBe(2);
  expect(await dbA.outbox.count()).toBe(0);
});

test('an empty outbox pushes nothing', async () => {
  expect(await pushOutbox(dbA, remote)).toBe(0);
  expect(remote.pushCalls).toBe(0);
});

// ---------- rows the server refuses ----------

const heldRows = async (d: AlmanacDB) =>
  (await d.meta.where('key').startsWith('sync-held:').toArray()).map((m) => [m.key, m.value]);

test('a row the server refuses is held, and the rest still reach the server', async () => {
  await createEntry({ type: 'note', text: 'good' }, T('09:00'), dbA);
  const bad = await createEntry({ type: 'note', text: 'poison' }, T('09:01'), dbA);
  remote.rejectRow = (_t, r) => r.text === 'poison';
  expect(await pushOutbox(dbA, remote)).toBe(1);
  expect(remote.rows('entries').map((r) => r.text)).toEqual(['good']);
  const left = await dbA.outbox.toArray();
  expect(left.map((o) => o.rowId)).toEqual([bad.id]);
  expect(await heldRows(dbA)).toEqual([[`sync-held:entries:${bad.id}`, { seq: left[0].seq, code: '23514' }]]);

  const calls = remote.pushCalls;
  expect(await pushOutbox(dbA, remote)).toBe(0); // held and unchanged: not sent again
  expect(remote.pushCalls).toBe(calls);
});

test('a later edit of a held row is pushed and clears the hold', async () => {
  const bad = await createEntry({ type: 'note', text: 'poison' }, T('09:00'), dbA);
  remote.rejectRow = (_t, r) => r.text === 'poison';
  await pushOutbox(dbA, remote);
  await updateEntry(bad.id, { text: 'poison again' }, T('09:01'), dbA);
  remote.rejectRow = (_t, r) => String(r.text).startsWith('poison');
  expect(await pushOutbox(dbA, remote)).toBe(0);
  const newest = (await dbA.outbox.toArray()).at(-1)!.seq;
  expect(await heldRows(dbA)).toEqual([[`sync-held:entries:${bad.id}`, { seq: newest, code: '23514' }]]); // moved forward

  await updateEntry(bad.id, { text: 'fixed' }, T('09:02'), dbA);
  expect(await pushOutbox(dbA, remote)).toBe(1);
  expect(remote.rows('entries').map((r) => r.text)).toEqual(['fixed']);
  expect(await heldRows(dbA)).toEqual([]);
  expect(await dbA.outbox.count()).toBe(0);
});

test('a held row overtaken by a newer server version is released', async () => {
  const e = await entryOnBoth('shared');
  await updateEntry(e.id, { text: 'poison' }, T('10:00'), dbA);
  remote.rejectRow = (_t, r) => r.text === 'poison';
  await pushOutbox(dbA, remote);
  expect(await heldRows(dbA)).toHaveLength(1);
  await updateEntry(e.id, { text: 'from B, later' }, T('10:05'), dbB);
  await pushOutbox(dbB, remote);
  await pullAll(dbA, remote);
  expect((await dbA.entries.get(e.id))!.text).toBe('from B, later');
  expect(await heldRows(dbA)).toEqual([]);
  expect(await dbA.outbox.count()).toBe(0);
});

test('a network failure during the one-by-one retry keeps the whole outbox and records no hold', async () => {
  for (const t of ['a', 'b']) await createEntry({ type: 'note', text: t }, at, dbA);
  let calls = 0;
  const flaky = {
    pull: remote.pull.bind(remote),
    push: async (..._args: Parameters<FakeRemote['push']>) => {
      calls++;
      if (calls === 1) throw toRemoteError({ code: '23514', message: 'check' }, 400);
      throw toRemoteError({ code: '', message: 'FetchError: Failed to fetch' }, 0);
    },
  };
  await expect(pushOutbox(dbA, flaky)).rejects.toMatchObject({ status: 0 });
  expect(await dbA.outbox.count()).toBe(2);
  expect(await heldRows(dbA)).toEqual([]);
});

// ---------- restore and sync ----------

test('after a restore the next sync pulls everything, so rows changed elsewhere keep their newer version', async () => {
  const e1 = await createEntry({ type: 'note', text: 'v1' }, T('09:00'), dbA);
  await pushOutbox(dbA, remote);
  await pullAll(dbB, remote);
  const backup = await exportBackup(dbB);
  await updateEntry(e1.id, { text: 'v2' }, T('10:00'), dbA);
  await createEntry({ type: 'note', text: 'e2' }, T('10:01'), dbA);
  await pushOutbox(dbA, remote);
  await pullAll(dbB, remote);
  remote.advanceClock(60 * 60_000); // an hour later: past the five-minute look-back
  await createEntry({ type: 'note', text: 'an hour later' }, T('11:00'), dbA);
  await pushOutbox(dbA, remote);
  await pullAll(dbB, remote);

  await restoreBackup(backup, dbB);
  await pushOutbox(dbB, remote);
  await pullAll(dbB, remote);
  expect((await dbB.entries.toArray()).map((e) => e.text).sort()).toEqual(['an hour later', 'e2', 'v2']);

  await updateEntry(e1.id, { tags: ['kept'] }, T('12:00'), dbB);
  await pushOutbox(dbB, remote);
  await pullAll(dbA, remote);
  for (const d of [dbA, dbB]) expect(await d.entries.get(e1.id)).toMatchObject({ text: 'v2', tags: ['kept'] });
  expect(remote.rows('entries').find((r) => r.id === e1.id)).toMatchObject({ text: 'v2', tags: ['kept'] });
});

test('a restore that lands while a pull is on the wire does not leave the device behind the server', async () => {
  const e = await createEntry({ type: 'note', text: 'v1' }, T('09:00'), dbA);
  await pushOutbox(dbA, remote); await pullAll(dbA, remote);
  const backup = await (await exportBackup(dbA)).text(); // the backup holds v1
  await updateEntry(e.id, { text: 'v2' }, T('10:00'), dbA);
  await pushOutbox(dbA, remote); // server: v2
  remote.advanceClock(10 * 60_000);
  await createEntry({ type: 'note', text: 'x' }, T('11:00'), dbA);
  await pushOutbox(dbA, remote); await pullAll(dbA, remote); // the cursor is now well past v2
  remote.advanceClock(10 * 60_000);
  await createEntry({ type: 'note', text: 'other' }, T('12:00'), dbA);
  await pushOutbox(dbA, remote);

  // A sync's pull is on the wire when the user confirms Replace.
  const racing = {
    push: remote.push.bind(remote),
    pull: async (...args: Parameters<FakeRemote['pull']>) => {
      const rows = await remote.pull(...args);
      if (args[0] === 'entries') await restoreBackup(backup, dbA);
      return rows;
    },
  };
  await expect(pullAll(dbA, racing)).rejects.toThrow(/restored/i);
  expect(await dbA.meta.get('cursor:entries')).toBeUndefined(); // the stale page wrote no cursor
  expect((await dbA.entries.get(e.id))!.text).toBe('v1'); // nor any rows

  // The next ordinary sync brings the device back to the server's newer version.
  await pushOutbox(dbA, remote); await pullAll(dbA, remote);
  expect((await dbA.entries.get(e.id))!.text).toBe('v2');
  expect(remote.rows('entries').find((r) => r.id === e.id)!.text).toBe('v2');
});

test('a restore that lands while a push is on the wire keeps the restored outbox and records no holds', async () => {
  await createEntry({ type: 'note', text: 'kept' }, T('09:00'), dbA);
  const backup = await (await exportBackup(dbA)).text();
  await createEntry({ type: 'note', text: 'poison' }, T('09:01'), dbA);
  remote.rejectRow = (_t, r) => r.text === 'poison';
  const release = remote.blockNextPush();
  const pushing = pushOutbox(dbA, remote);
  await new Promise((r) => setTimeout(r, 10)); // the push has read the outbox and is waiting
  await restoreBackup(backup, dbA);
  const restored = (await dbA.outbox.toArray()).map((o) => o.seq);
  release();
  await expect(pushing).rejects.toThrow(/restored/i);
  expect(await heldRows(dbA)).toEqual([]);
  expect((await dbA.outbox.toArray()).map((o) => o.seq)).toEqual(restored);
});

// ---------- last writer wins ----------

test.each([['A first'], ['B first']])('later edit wins on both devices (%s)', async (order) => {
  const e = await entryOnBoth();
  await updateEntry(e.id, { text: 'from A' }, T('10:00'), dbA);
  await updateEntry(e.id, { text: 'from B' }, T('10:05'), dbB);
  const [first, second] = order === 'A first' ? [dbA, dbB] : [dbB, dbA];
  await pushOutbox(first, remote);
  await pushOutbox(second, remote);
  await pullAll(dbA, remote);
  await pullAll(dbB, remote);
  expect((await dbA.entries.get(e.id))!.text).toBe('from B');
  expect((await dbB.entries.get(e.id))!.text).toBe('from B');
  expect(remote.rows('entries').map((r) => r.text)).toEqual(['from B']);
});

test.each([['A first'], ['B first']])('a later delete beats an earlier edit (%s)', async (order) => {
  const e = await entryOnBoth();
  await updateEntry(e.id, { text: 'edited' }, T('10:00'), dbA);
  await softDeleteEntry(e.id, T('10:05'), dbB);
  const [first, second] = order === 'A first' ? [dbA, dbB] : [dbB, dbA];
  await pushOutbox(first, remote); await pushOutbox(second, remote);
  await pullAll(dbA, remote); await pullAll(dbB, remote);
  for (const d of [dbA, dbB]) expect((await d.entries.get(e.id))!.deletedAt).toBe(T('10:05').toISOString());
  expect(remote.rows('entries')[0].deleted_at).not.toBeNull();
});

test.each([['A first'], ['B first']])('a later edit beats an earlier delete (%s)', async (order) => {
  const e = await entryOnBoth();
  await softDeleteEntry(e.id, T('10:00'), dbA);
  await updateEntry(e.id, { text: 'kept' }, T('10:05'), dbB);
  const [first, second] = order === 'A first' ? [dbA, dbB] : [dbB, dbA];
  await pushOutbox(first, remote); await pushOutbox(second, remote);
  await pullAll(dbA, remote); await pullAll(dbB, remote);
  for (const d of [dbA, dbB]) {
    const row = (await d.entries.get(e.id))!;
    expect([row.text, row.deletedAt]).toEqual(['kept', null]);
  }
  expect(remote.rows('entries')[0].deleted_at).toBeNull();
});

test('same-millisecond edits converge on the server version on both devices', async () => {
  const e = await entryOnBoth();
  await updateEntry(e.id, { text: 'from A' }, T('10:00'), dbA);
  await updateEntry(e.id, { text: 'from B' }, T('10:00'), dbB);
  await pushOutbox(dbA, remote);
  await pushOutbox(dbB, remote); // a tie is accepted by the server, like the trigger
  await pullAll(dbA, remote); await pullAll(dbB, remote);
  const server = remote.rows('entries')[0].text;
  expect(server).toBe('from B');
  expect((await dbA.entries.get(e.id))!.text).toBe(server);
  expect((await dbB.entries.get(e.id))!.text).toBe(server);
});

test('an older server row does not overwrite a newer local edit', async () => {
  const e = await entryOnBoth();
  await updateEntry(e.id, { text: 'newer, not pushed yet' }, T('10:00'), dbB);
  await resetCursors(dbB);
  expect(await pullAll(dbB, remote)).toBe(0);
  expect((await dbB.entries.get(e.id))!.text).toBe('newer, not pushed yet');
});

// ---------- pull ----------

test('pulled rows are not queued, and a second pull brings nothing', async () => {
  for (const t of ['a', 'b']) await createEntry({ type: 'note', text: t }, at, dbA);
  await saveHabit({ name: 'Run', icon: 'footprints', kind: 'done', target: null, unit: null }, at, dbA);
  await pushOutbox(dbA, remote);
  let notified = 0;
  const off = subscribeWrites(() => { notified++; });
  expect(await pullAll(dbB, remote)).toBe(4);
  expect(await dbB.outbox.count()).toBe(0);
  expect(await pullAll(dbB, remote)).toBe(0);
  off();
  expect(notified).toBe(0);
  expect(await dbB.entries.count()).toBe(2);
  expect(await dbB.habits.count()).toBe(1);
  expect(await dbB.habitSchedules.count()).toBe(1);
});

test('pulled rows equal the rows written on the other device, for every table', async () => {
  const h = await saveHabit({ name: 'Read', icon: 'book-open', kind: 'count', target: 20, unit: 'pages', rule: { type: 'weekdays', days: [1, 3, 5] } }, at, dbA);
  const e = await createEntry({ type: 'moment', text: 'sunset', tags: ['sky'], people: ['Enate'], extra: { mood: 4 } }, at, dbA);
  await pushOutbox(dbA, remote);
  await pullAll(dbB, remote);
  expect(await dbB.entries.get(e.id)).toEqual(await dbA.entries.get(e.id));
  expect(await dbB.habits.get(h.id)).toEqual(await dbA.habits.get(h.id));
  expect(await dbB.habitSchedules.toArray()).toEqual(await dbA.habitSchedules.toArray());
});

test('the cursor is the exact synced_at string the server returned', async () => {
  await createEntry({ type: 'note', text: 'a' }, at, dbA);
  await pushOutbox(dbA, remote);
  await pullAll(dbB, remote);
  const last = remote.rows('entries').at(-1)!.synced_at as string;
  expect(last).toMatch(/^2027-01-01T00:00:00\.\d+\+00:00$/); // microseconds, as Postgres prints them
  expect((await dbB.meta.get('cursor:entries'))!.value).toBe(last);
});

test('each pull looks back five minutes before the cursor', async () => {
  await createEntry({ type: 'note', text: 'a' }, at, dbA);
  await pushOutbox(dbA, remote);
  await pullAll(dbB, remote);
  const cursor = (await dbB.meta.get('cursor:entries'))!.value as string;
  remote.pulls = [];
  await pullAll(dbB, remote);
  const since = remote.pulls.find((p) => p.table === 'entries')!.since!;
  expect(micros(cursor) - micros(since)).toBeGreaterThanOrEqual(5 * 60 * 1_000_000);
  expect(micros(cursor) - micros(since)).toBeLessThan(5 * 60 * 1_000_000 + 1000);
});

test('a row that becomes visible after a later-stamped one is still pulled', async () => {
  await createEntry({ type: 'note', text: 'slow commit' }, at, dbA);
  const reveal = remote.hideNextPush();
  await pushOutbox(dbA, remote); // stamped first, but not visible yet
  await createEntry({ type: 'note', text: 'fast commit' }, at, dbB);
  await pushOutbox(dbB, remote); // stamped later, visible at once
  const dbC = new AlmanacDB('almanac-test-' + crypto.randomUUID());
  expect(await pullAll(dbC, remote)).toBe(1);
  reveal();
  expect(await pullAll(dbC, remote)).toBe(1);
  expect((await dbC.entries.toArray()).map((e) => e.text).sort()).toEqual(['fast commit', 'slow commit']);
});

test('the saved cursor never moves backwards', async () => {
  await createEntry({ type: 'note', text: 'a' }, at, dbA);
  await pushOutbox(dbA, remote);
  // One minute past the newest row: inside the look-back, so that row is pulled again (and applied).
  const ahead = pgTimestamp(micros(remote.rows('entries')[0].synced_at as string) + 60_000_000);
  await dbB.meta.put({ key: 'cursor:entries', value: ahead });
  expect(await pullAll(dbB, remote)).toBe(1);
  expect((await dbB.meta.get('cursor:entries'))!.value).toBe(ahead);
});

test('pulls page through many rows and save the cursor after each page', async () => {
  for (let i = 0; i < 12; i++) await createEntry({ type: 'note', text: String(i) }, at, dbA);
  await pushOutbox(dbA, remote);
  remote.pulls = [];
  expect(await pullAll(dbB, remote, 5)).toBe(12);
  expect(remote.pulls.filter((p) => p.table === 'entries').map((p) => p.limit)).toEqual([5, 5, 5]);
  expect(await dbB.entries.count()).toBe(12);

  // A failure on a later page keeps the earlier pages and their cursor.
  const dbC = new AlmanacDB('almanac-test-' + crypto.randomUUID());
  let calls = 0;
  const flaky = {
    push: remote.push.bind(remote),
    pull: async (...args: Parameters<FakeRemote['pull']>) => {
      if (args[0] === 'entries' && ++calls === 2) throw new Error('network');
      return remote.pull(...args);
    },
  };
  await expect(pullAll(dbC, flaky, 5)).rejects.toThrow('network');
  expect(await dbC.entries.count()).toBe(5);
  expect((await dbC.meta.get('cursor:entries'))!.value).toBe(remote.rows('entries')[4].synced_at);
});

test('rows that share a synced_at across a page boundary are all pulled', async () => {
  for (let i = 0; i < 3; i++) await createEntry({ type: 'note', text: `before ${i}` }, at, dbA);
  await pushOutbox(dbA, remote);
  remote.freezeClock(true); // the next rows all get the same microsecond
  for (let i = 0; i < 4; i++) await createEntry({ type: 'note', text: `tie ${i}` }, at, dbA);
  await pushOutbox(dbA, remote);
  remote.freezeClock(false);
  expect(new Set(remote.rows('entries').slice(3).map((r) => r.synced_at)).size).toBe(1);
  for (let i = 0; i < 6; i++) await createEntry({ type: 'note', text: `after ${i}` }, at, dbA);
  await pushOutbox(dbA, remote);
  expect(await pullAll(dbB, remote, 5)).toBe(13);
});

test('resetCursors makes the next pull start from the beginning', async () => {
  await createEntry({ type: 'note', text: 'a' }, at, dbA);
  await pushOutbox(dbA, remote);
  await pullAll(dbB, remote);
  await resetCursors(dbB);
  expect(await dbB.meta.get('cursor:entries')).toBeUndefined();
  remote.pulls = [];
  await pullAll(dbB, remote);
  expect(remote.pulls.map((p) => p.since)).toEqual([null, null, null, null]);
});

// ---------- duplicate habit checks ----------

test('two devices ticking the same habit on the same day end with one live check', async () => {
  const h = await saveHabit({ name: 'Run', icon: 'footprints', kind: 'done', target: null, unit: null }, T('08:00'), dbA);
  await pushOutbox(dbA, remote);
  await pullAll(dbB, remote);
  await setHabitValue(h.id, '2027-01-03', 1, T('10:00'), dbA);
  await setHabitValue(h.id, '2027-01-03', 1, T('10:05'), dbB);

  for (let round = 0; round < 2; round++) {
    for (const d of [dbA, dbB]) { await pushOutbox(d, remote); await pullAll(d, remote); await pushOutbox(d, remote); }
  }
  const live = (rows: Entry[]) => rows.filter((r) => r.type === 'habit_check' && r.deletedAt === null);
  const a = live(await dbA.entries.toArray());
  const b = live(await dbB.entries.toArray());
  expect(a).toHaveLength(1);
  expect(b.map((r) => r.id)).toEqual(a.map((r) => r.id));
  expect(a[0].updatedAt).toBe(T('10:05').toISOString()); // the later tick survives
  expect(remote.rows('entries').filter((r) => r.deleted_at === null)).toHaveLength(1);
  expect(await dbA.outbox.count()).toBe(0);
});

test('healDuplicateChecks keeps the latest live check per habit and day, and queues the rest', async () => {
  const base = {
    type: 'habit_check' as const, time: '07:00', tz: 'Asia/Taipei', text: '', tags: [], people: [], place: null,
    photoIds: [], goalIds: [], value: 1, extra: {}, createdAt: '2027-01-03T00:00:00.000Z', deletedAt: null,
  };
  await dbA.entries.bulkPut([
    { ...base, id: 'c1', habitId: 'h1', day: '2027-01-03', updatedAt: '2027-01-03T01:00:00.000Z' },
    { ...base, id: 'c2', habitId: 'h1', day: '2027-01-03', updatedAt: '2027-01-03T02:00:00.000Z' },
    { ...base, id: 'c3', habitId: 'h1', day: '2027-01-03', updatedAt: '2027-01-03T02:00:00.000Z' },
    { ...base, id: 'c4', habitId: 'h1', day: '2027-01-04', updatedAt: '2027-01-03T01:00:00.000Z' },
    { ...base, id: 'c5', habitId: 'h2', day: '2027-01-03', updatedAt: '2027-01-03T01:00:00.000Z' },
    { ...base, id: 'c6', habitId: 'h1', day: '2027-01-03', updatedAt: '2027-01-03T09:00:00.000Z', deletedAt: '2027-01-03T09:00:00.000Z' },
  ]);
  const healed = await healDuplicateChecks(dbA, T('12:00'));
  expect(healed).toBe(2);
  const rows = await dbA.entries.toArray();
  const liveIds = rows.filter((r) => r.deletedAt === null).map((r) => r.id).sort();
  expect(liveIds).toEqual(['c3', 'c4', 'c5']); // tie on updatedAt → the larger id, the same on every device
  const gone = rows.filter((r) => ['c1', 'c2'].includes(r.id));
  for (const r of gone) {
    expect(r.deletedAt).toBe(T('12:00').toISOString());
    expect(r.updatedAt > '2027-01-03T02:00:00.000Z').toBe(true);
  }
  expect((await dbA.outbox.toArray()).map((o) => o.rowId).sort()).toEqual(['c1', 'c2']);
  expect(await healDuplicateChecks(dbA, T('12:01'))).toBe(0);
});

test('two devices saving a check-in for the same day offline end with one live check-in, the newest', async () => {
  await saveCheckin('2027-01-03', { mood: 2, energy: 2 }, T('09:00'), dbA);
  await saveCheckin('2027-01-03', { mood: 5, energy: 4 }, T('09:30'), dbB);
  await saveCheckin('2027-01-04', { mood: 3, energy: 3 }, T('09:40'), dbB); // another day stays
  for (let round = 0; round < 2; round++) {
    for (const d of [dbA, dbB]) { await pushOutbox(d, remote); await pullAll(d, remote); await pushOutbox(d, remote); }
  }
  const live = (rows: Entry[]) => rows.filter((r) => r.type === 'review' && r.deletedAt === null && r.day === '2027-01-03');
  const a = live(await dbA.entries.toArray());
  const b = live(await dbB.entries.toArray());
  expect(a).toHaveLength(1);
  expect(a[0].extra).toMatchObject({ mood: 5, energy: 4 });
  expect(b.map((r) => r.id)).toEqual(a.map((r) => r.id));
  expect(remote.rows('entries').filter((r) => r.deleted_at === null && r.type === 'review')).toHaveLength(2);
  expect(await dbA.outbox.count()).toBe(0);
});

test('healDuplicateCheckins leaves weekly reviews and other days alone', async () => {
  const base = {
    type: 'review' as const, time: '07:00', tz: 'Asia/Taipei', text: '', tags: [], people: [], place: null,
    photoIds: [], goalIds: [], habitId: null, value: null, createdAt: '2027-01-03T00:00:00.000Z', deletedAt: null,
  };
  await dbA.entries.bulkPut([
    { ...base, id: 'r1', day: '2027-01-03', extra: { period: 'day', mood: 1, energy: 1 }, updatedAt: '2027-01-03T01:00:00.000Z' },
    { ...base, id: 'r2', day: '2027-01-03', extra: { period: 'day', mood: 2, energy: 2 }, updatedAt: '2027-01-03T02:00:00.000Z' },
    { ...base, id: 'w1', day: '2027-01-03', extra: { period: 'week', weekStart: '2026-12-28', answers: {} }, updatedAt: '2027-01-03T03:00:00.000Z' },
    { ...base, id: 'r3', day: '2027-01-04', extra: { period: 'day', mood: 3, energy: 3 }, updatedAt: '2027-01-03T01:00:00.000Z' },
  ]);
  expect(await healDuplicateCheckins(dbA, T('12:00'), ['2027-01-03', '2027-01-04'])).toBe(1);
  const liveIds = (await dbA.entries.toArray()).filter((r) => r.deletedAt === null).map((r) => r.id).sort();
  expect(liveIds).toEqual(['r2', 'r3', 'w1']);
  expect((await dbA.outbox.toArray()).map((o) => o.rowId)).toEqual(['r1']);
});

// ---------- mapping ----------

const entry: Entry = {
  id: '01JTEST', type: 'moment', day: '2027-01-03', time: '07:15', tz: 'Europe/Lisbon', text: 'hello',
  tags: ['a'], people: ['b'], place: { name: 'Lisbon', lat: 38.7, lng: -9.1, country: 'PT', city: 'Lisbon' }, photoIds: ['p1'],
  goalIds: ['g1'], habitId: null, value: null, extra: { k: 1 },
  createdAt: '2027-01-03T07:15:00.000Z', updatedAt: '2027-01-03T07:16:00.000Z', deletedAt: null,
};
const habit: Habit = {
  id: '01JHABIT', name: 'Read', icon: 'book-open', color: null, kind: 'count', target: 20, unit: 'pages', sort: 2,
  archivedAt: '2027-01-02T00:00:00.000Z', createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-02T00:00:00.000Z', deletedAt: null,
};
const schedule: HabitSchedule = {
  id: '01JSCHED', habitId: '01JHABIT', effectiveFrom: '2027-01-01', rule: { type: 'perWeek', times: 3 },
  createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z', deletedAt: null,
};

test('toRow writes snake_case columns and never user_id or synced_at', () => {
  expect(toRow('entries', entry)).toEqual({
    id: '01JTEST', type: 'moment', day: '2027-01-03', time: '07:15', tz: 'Europe/Lisbon', text: 'hello',
    tags: ['a'], people: ['b'], place: { name: 'Lisbon', lat: 38.7, lng: -9.1, country: 'PT', city: 'Lisbon' }, photo_ids: ['p1'],
    goal_ids: ['g1'], habit_id: null, value: null, extra: { k: 1 },
    created_at: '2027-01-03T07:15:00.000Z', updated_at: '2027-01-03T07:16:00.000Z', deleted_at: null,
  });
  expect(toRow('habits', habit)).toEqual({
    id: '01JHABIT', name: 'Read', icon: 'book-open', color: null, kind: 'count', target: 20, unit: 'pages', sort: 2,
    archived_at: '2027-01-02T00:00:00.000Z', created_at: '2027-01-01T00:00:00.000Z', updated_at: '2027-01-02T00:00:00.000Z', deleted_at: null,
  });
  expect(toRow('habitSchedules', schedule)).toEqual({
    id: '01JSCHED', habit_id: '01JHABIT', effective_from: '2027-01-01', rule: { type: 'perWeek', times: 3 },
    created_at: '2027-01-01T00:00:00.000Z', updated_at: '2027-01-01T00:00:00.000Z', deleted_at: null,
  });
});

test('toRow leaves out fields the server does not have', () => {
  const row = toRow('entries', { ...entry, legacy: 'x' } as Entry);
  expect(row).not.toHaveProperty('legacy');
  expect(row).not.toHaveProperty('user_id');
  expect(row).not.toHaveProperty('synced_at');
});

test('fromRow inverts toRow for every table', () => {
  expect(fromRow('entries', toRow('entries', entry))).toEqual(entry);
  expect(fromRow('habits', toRow('habits', habit))).toEqual(habit);
  expect(fromRow('habitSchedules', toRow('habitSchedules', schedule))).toEqual(schedule);
});

test('server timestamps come back in local form', () => {
  const row = { ...toRow('entries', entry), user_id: USER_ID, synced_at: '2027-01-01T01:00:00.123456+00:00' };
  const back = fromRow('entries', { ...row, updated_at: '2027-01-01T01:00:00.123+00:00', created_at: '2027-01-01T01:00:00+00:00', deleted_at: '2027-01-01T01:00:00.1+00:00' }) as Entry;
  expect(back.updatedAt).toBe('2027-01-01T01:00:00.123Z');
  expect(back.createdAt).toBe('2027-01-01T01:00:00.000Z');
  expect(back.deletedAt).toBe('2027-01-01T01:00:00.100Z');
  expect(back).not.toHaveProperty('user_id');
  expect(back).not.toHaveProperty('synced_at');
  expect(back).not.toHaveProperty('userId');
  expect(back).not.toHaveProperty('syncedAt');
  expect(back.day).toBe('2027-01-03');
  const h = fromRow('habits', { ...toRow('habits', habit), archived_at: '2027-01-02T08:00:00+08:00' }) as Habit;
  expect(h.archivedAt).toBe('2027-01-02T00:00:00.000Z');
  const s = fromRow('habitSchedules', toRow('habitSchedules', schedule)) as HabitSchedule;
  expect(s.effectiveFrom).toBe('2027-01-01');
});

// ---------- plans ----------

const planOf = (over: Partial<Plan> = {}): Plan => ({
  id: '01JPLAN', kind: 'money', title: 'Fund', data: { target: 1000, currency: 'USD', step: 50, saved: 100 }, sort: 1.5,
  archivedAt: '2027-01-02T00:00:00.000Z', createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-02T00:00:00.000Z',
  deletedAt: null, ...over,
});

test('plans sync after habit schedules and before entries', () => {
  expect(SYNC_TABLES).toEqual(['habits', 'habitSchedules', 'plans', 'entries']);
});

test('toRow and fromRow map a plan to snake_case and back', () => {
  const plan = planOf();
  expect(toRow('plans', plan)).toEqual({
    id: '01JPLAN', kind: 'money', title: 'Fund', data: { target: 1000, currency: 'USD', step: 50, saved: 100 }, sort: 1.5,
    archived_at: '2027-01-02T00:00:00.000Z', created_at: '2027-01-01T00:00:00.000Z',
    updated_at: '2027-01-02T00:00:00.000Z', deleted_at: null,
  });
  expect(fromRow('plans', toRow('plans', plan))).toEqual(plan);
  const server = { ...toRow('plans', plan), user_id: USER_ID, synced_at: '2027-01-02T00:00:01.5+00:00', archived_at: '2027-01-02T08:00:00+08:00' };
  expect(fromRow('plans', server)).toEqual(plan);
});

test('plans push after schedules and before entries, and pull onto another device unchanged', async () => {
  await createEntry({ type: 'note', text: 'n' }, at, dbA);
  const p = await savePlan({ kind: 'progress', title: 'Ship', data: { area: 'Work', quarter: '2027-Q1', note: 'n', percent: 20 } }, at, dbA);
  await saveHabit({ name: 'Run', icon: 'footprints', kind: 'streak', target: null, unit: null }, at, dbA);
  expect(await pushOutbox(dbA, remote)).toBe(4);
  expect(remote.log.filter((l) => l.startsWith('push:'))).toEqual(['push:habits', 'push:habitSchedules', 'push:plans', 'push:entries']);
  expect(await pullAll(dbB, remote)).toBe(4);
  expect(await dbB.plans.get(p.id)).toEqual(p);
  expect((await dbB.habits.toArray())[0].kind).toBe('streak');
  expect(await dbB.outbox.count()).toBe(0);
  expect(await dbB.meta.get('cursor:plans')).toBeDefined();
});

test('a later plan edit wins on both devices', async () => {
  const p = await savePlan({ kind: 'money', title: 'Fund', data: { target: 100, currency: 'USD', step: 5, saved: 0 } }, T('09:00'), dbA);
  await pushOutbox(dbA, remote);
  await pullAll(dbB, remote);
  await patchPlanData(p.id, { saved: 5 }, T('09:01'), dbA);
  await patchPlanData(p.id, { saved: 10 }, T('09:02'), dbB);
  await pushOutbox(dbB, remote);
  await pushOutbox(dbA, remote); // older edit arrives second: the server keeps the newer
  await pullAll(dbA, remote);
  await pullAll(dbB, remote);
  expect((await dbA.plans.get(p.id))?.data).toMatchObject({ saved: 10 });
  expect(await dbB.plans.get(p.id)).toEqual(await dbA.plans.get(p.id));
});

test('five-page plans, links, pins, tasks, memories and reviews survive sync and backup alongside legacy entries', async () => {
  const old = await entryOnBoth('Original journal');
  const { pinTrip,saveTrip,addPrep,editMoment,createMoment }=await import('../../src/data/repo');
  const {archivePlan}=await import('../../src/data/plans');
  const habit = await saveHabit({name:'Walk',icon:'footprints',kind:'done',target:null,unit:null},at,dbA);
  await savePlan({kind:'progress',title:'Run',data:{area:'Health',note:'',quarter:'Q1',percent:20,habitId:habit.id}},at,dbA);
  await savePlan({kind:'expense',title:'Bike',data:{value:35,category:'Transport',currency:'TWD',freq:'monthly',date:'2027-01-31'}},at,dbA);
  const wish=await savePlan({kind:'destination',title:'Taipei',data:{}},at,dbA);
  await savePlan({kind:'intention',title:'Move',data:{year:2027}},at,dbA);
  await createEntry({type:'review',text:'',extra:{period:'quarter',start:'2027-01-01',answers:{wentWell:'Good'}}},at,dbA);
  await createEntry({type:'commitment',text:'Read',extra:{repeat:'weekly',status:'open',dueDay:'2027-01-07'}},at,dbA);
  const trip=await saveTrip({name:'Trip',startDay:'2027-01-01',endDay:'2027-01-05'},at,dbA);
  await addPrep(trip.id,'Book',at,dbA);
  await pinTrip(trip.id,[120,35],at,dbA);
  const photo={thumb:new ArrayBuffer(2),full:new ArrayBuffer(8),width:20,height:22,takenAt:null};
  const memory=await createMoment({type:'moment',text:'Hike'},[photo],at,dbA);
  await editMoment(memory.id,'Walk','2027-01-02','Hill',photo,at,dbA);
  await pushOutbox(dbA,remote);
  await pullAll(dbB,remote);
  expect((await dbB.entries.get(memory.id))?.photoIds).toHaveLength(2);
  expect((await dbB.entries.get(memory.id))?.photoIds[0]).toBe(memory.photoIds[0]);
  expect((await dbB.entries.get(trip.id))?.extra).toMatchObject({pin:[120,35],prep:[{text:'Book'}]});
  await archivePlan(wish.id,T('11:00'),dbB);
  await pushOutbox(dbB,remote);
  await pullAll(dbA,remote);
  const copy=new AlmanacDB('almanac-test-'+crypto.randomUUID());
  await restoreBackup(await exportBackup(dbA),copy);
  for(const table of SYNC_TABLES){
    expect(await dbB.table(table).toArray()).toEqual(await dbA.table(table).toArray());
    expect(await copy.table(table).toArray()).toEqual(await dbA.table(table).toArray());
  }
  expect(await copy.entries.get(old.id)).toEqual(old);
  expect((await copy.plans.get(wish.id))?.archivedAt).toBe(T('11:00').toISOString());
});
