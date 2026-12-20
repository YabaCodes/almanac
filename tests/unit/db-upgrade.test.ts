import Dexie from 'dexie';
import { expect, test } from 'vitest';
import { AlmanacDB } from '../../src/data/db';
import type { Entry, Habit, HabitSchedule, Plan } from '../../src/domain/types';

/** The schema v0.1 shipped with, frozen here: a v0.2 install must open what this wrote. */
class V1DB extends Dexie {
  constructor(name: string) {
    super(name);
    this.version(1).stores({
      entries: 'id, day, type, [habitId+day], updatedAt',
      habits: 'id, sort',
      habitSchedules: 'id, habitId, [habitId+effectiveFrom]',
      outbox: '++seq, table, rowId',
      meta: 'key',
    });
  }
}

/** The schema v0.2 shipped with (versions 1 and 2), frozen here: a v0.2 install must open at version 3 intact. */
class V2DB extends Dexie {
  constructor(name: string) {
    super(name);
    this.version(1).stores({
      entries: 'id, day, type, [habitId+day], updatedAt',
      habits: 'id, sort',
      habitSchedules: 'id, habitId, [habitId+effectiveFrom]',
      outbox: '++seq, table, rowId',
      meta: 'key',
    });
    this.version(2).stores({ photos: 'id, entryId, uploadedAt', photoFull: 'id' });
  }
}

const T = '2026-12-01T02:00:00.000Z';
const habit: Habit = {
  id: 'h1', name: 'Run', icon: 'footprints', color: null, kind: 'done', target: null, unit: null, sort: 1,
  archivedAt: null, createdAt: T, updatedAt: T, deletedAt: null,
};
const schedule: HabitSchedule = {
  id: 's1', habitId: 'h1', effectiveFrom: '2026-12-01', rule: { type: 'daily' }, createdAt: T, updatedAt: T, deletedAt: null,
};
const entry: Entry = {
  id: 'e1', type: 'moment', day: '2026-12-01', time: '10:00', tz: 'Asia/Taipei', text: 'first snow', tags: [], people: [],
  place: null, photoIds: [], goalIds: [], habitId: null, value: null, extra: {}, createdAt: T, updatedAt: T, deletedAt: null,
};

test('a v0.1 database opens in v0.3 with every row intact and empty photo and plan stores', async () => {
  const name = 'almanac-upgrade-' + crypto.randomUUID();
  const old = new V1DB(name);
  await old.table('habits').add(habit);
  await old.table('habitSchedules').add(schedule);
  await old.table('entries').add(entry);
  await old.table('outbox').add({ table: 'entries', rowId: 'e1', queuedAt: T });
  await old.table('meta').put({ key: 'rolloverHour', value: 3 });
  old.close();

  const db = new AlmanacDB(name);
  await db.open();
  expect(db.verno).toBe(3);
  expect(await db.plans.count()).toBe(0);
  expect(await db.habits.toArray()).toEqual([habit]);
  expect(await db.habitSchedules.toArray()).toEqual([schedule]);
  expect(await db.entries.toArray()).toEqual([entry]);
  expect(await db.outbox.toArray()).toMatchObject([{ table: 'entries', rowId: 'e1' }]);
  expect(await db.meta.get('rolloverHour')).toEqual({ key: 'rolloverHour', value: 3 });
  expect(await db.photos.count()).toBe(0);
  expect(await db.photoFull.count()).toBe(0);
  // The version-1 indexes still answer.
  expect(await db.entries.where('[habitId+day]').equals(['h1', '2026-12-01']).count()).toBe(0);
  expect(await db.habitSchedules.where('[habitId+effectiveFrom]').equals(['h1', '2026-12-01']).count()).toBe(1);
  db.close();
});

test('a v0.2 database (with photos) opens at version 3 intact, and plans can then be written', async () => {
  const name = 'almanac-upgrade-' + crypto.randomUUID();
  const old = new V2DB(name);
  const thumb = new Uint8Array([1, 2, 3]).buffer;
  const photo = {
    id: 'p1', entryId: 'e1', thumb, width: 10, height: 20, takenAt: null, createdAt: T, uploadedAt: null, deletedAt: null,
  };
  await old.table('habits').add(habit);
  await old.table('habitSchedules').add(schedule);
  await old.table('entries').add(entry);
  await old.table('photos').add(photo);
  await old.table('photoFull').add({ id: 'p1', bytes: thumb });
  await old.table('outbox').add({ table: 'entries', rowId: 'e1', queuedAt: T });
  await old.table('meta').put({ key: 'cursor:entries', value: '2026-12-01T00:00:00+00:00' });
  old.close();

  const db = new AlmanacDB(name);
  await db.open();
  expect(db.verno).toBe(3);
  expect(await db.habits.toArray()).toEqual([habit]);
  expect(await db.habitSchedules.toArray()).toEqual([schedule]);
  expect(await db.entries.toArray()).toEqual([entry]);
  expect(await db.photos.toArray()).toEqual([photo]);
  expect(await db.photoFull.count()).toBe(1);
  expect(await db.outbox.toArray()).toMatchObject([{ table: 'entries', rowId: 'e1' }]);
  expect(await db.meta.get('cursor:entries')).toEqual({ key: 'cursor:entries', value: '2026-12-01T00:00:00+00:00' });
  expect(await db.plans.count()).toBe(0);
  const plan: Plan = {
    id: 'pl1', kind: 'progress', title: 'Ship', data: { area: 'Work', quarter: '2027-Q1', note: '', percent: 10 }, sort: 1,
    archivedAt: null, createdAt: T, updatedAt: T, deletedAt: null,
  };
  await db.plans.add(plan);
  expect(await db.plans.where('kind').equals('progress').toArray()).toEqual([plan]);
  expect(await db.plans.orderBy('sort').count()).toBe(1);
  db.close();
});
