import { beforeEach, expect, test } from 'vitest';
import { AlmanacDB } from '../../src/data/db';
import { saveCheckin } from '../../src/data/repo';
import { checkinFor } from '../../src/domain/review';
import type { Entry } from '../../src/domain/types';

let db: AlmanacDB;
const at = new Date('2027-01-03T06:00:00Z');
beforeEach(() => { db = new AlmanacDB('almanac-test-' + crypto.randomUUID()); });

test('saves a review entry for the day with period, mood and energy', async () => {
  const e = await saveCheckin('2027-01-03', { mood: 4, energy: 2 }, at, db);
  expect(e).toMatchObject({ type: 'review', day: '2027-01-03', text: '', extra: { period: 'day', mood: 4, energy: 2 } });
  expect(await db.outbox.toArray()).toMatchObject([{ table: 'entries', rowId: e.id }]);
});

test('saving twice on one day updates the one live entry', async () => {
  const a = await saveCheckin('2027-01-03', { mood: 4, energy: 2 }, at, db);
  const b = await saveCheckin('2027-01-03', { mood: 5, energy: 3 }, new Date(at.getTime() + 1000), db);
  expect(b.id).toBe(a.id);
  const live = (await db.entries.toArray()).filter((e) => e.type === 'review' && e.deletedAt === null);
  expect(live).toHaveLength(1);
  expect(live[0].extra).toMatchObject({ period: 'day', mood: 5, energy: 3 });
  expect(checkinFor(live, '2027-01-03')).toEqual({ mood: 5, energy: 3 });
});

test('another day gets its own entry; a weekly review on the same day is untouched', async () => {
  await db.entries.add({
    id: 'w1', type: 'review', day: '2027-01-03', time: null, tz: 'UTC', text: '', tags: [], people: [], place: null,
    photoIds: [], goalIds: [], habitId: null, value: null, extra: { period: 'week', weekStart: '2026-12-28', answers: {} },
    createdAt: at.toISOString(), updatedAt: at.toISOString(), deletedAt: null,
  });
  const a = await saveCheckin('2027-01-03', { mood: 3, energy: 3 }, at, db);
  const b = await saveCheckin('2027-01-04', { mood: 3, energy: 3 }, at, db);
  expect(new Set([a.id, b.id, 'w1']).size).toBe(3);
  expect((await db.entries.get('w1'))?.extra).toMatchObject({ period: 'week' });
});

test.each([[0, 3], [6, 3], [3, 0], [3, 6], [2.5, 3], [NaN, 3]])('refuses mood %s energy %s, writing nothing', async (mood, energy) => {
  await expect(saveCheckin('2027-01-03', { mood, energy }, at, db)).rejects.toThrow(RangeError);
  expect(await db.entries.count()).toBe(0);
});

test('saving after a soft delete makes a fresh live entry', async () => {
  const a = await saveCheckin('2027-01-03', { mood: 4, energy: 4 }, at, db);
  await db.entries.put({ ...a, deletedAt: at.toISOString() });
  const b = await saveCheckin('2027-01-03', { mood: 2, energy: 2 }, new Date(at.getTime() + 1000), db);
  expect(b.id).not.toBe(a.id);
});

const base = (over: Partial<Entry>): Entry => ({
  id: 'x', type: 'review', day: '2027-01-03', time: null, tz: 'UTC', text: '', tags: [], people: [], place: null,
  photoIds: [], goalIds: [], habitId: null, value: null, extra: { period: 'day', mood: 3, energy: 3 },
  createdAt: '2027-01-03T00:00:00.000Z', updatedAt: '2027-01-03T00:00:00.000Z', deletedAt: null, ...over,
});

test('checkinFor: null with none, deleted, weekly, other day or unreadable values; newest wins', () => {
  expect(checkinFor([], '2027-01-03')).toBeNull();
  expect(checkinFor([base({ deletedAt: '2027-01-03T01:00:00.000Z' })], '2027-01-03')).toBeNull();
  expect(checkinFor([base({ extra: { period: 'week' } })], '2027-01-03')).toBeNull();
  expect(checkinFor([base({})], '2027-01-04')).toBeNull();
  expect(checkinFor([base({ extra: { period: 'day', mood: 9, energy: 3 } })], '2027-01-03')).toBeNull();
  expect(checkinFor([
    base({ id: 'a', extra: { period: 'day', mood: 1, energy: 1 } }),
    base({ id: 'b', updatedAt: '2027-01-03T02:00:00.000Z', extra: { period: 'day', mood: 5, energy: 4 } }),
  ], '2027-01-03')).toEqual({ mood: 5, energy: 4 });
});
