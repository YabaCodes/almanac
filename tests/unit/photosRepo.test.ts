import { beforeEach, expect, test } from 'vitest';
import { AlmanacDB } from '../../src/data/db';
import { createMoment, subscribeWrites } from '../../src/data/repo';

let testDb: AlmanacDB;
const at = new Date('2026-12-20T04:00:00Z'); // noon in Taipei
beforeEach(() => { testDb = new AlmanacDB('almanac-test-' + crypto.randomUUID()); });

const bytes = (...b: number[]) => new Uint8Array(b).buffer;
const prepared = (n: number) => ({
  full: bytes(0xff, 0xd8, n), thumb: bytes(0xff, 0xd8, n, n), width: 1600 - n, height: 1200, takenAt: n === 1 ? '2026-12-19T18:42:07' : null,
});

test('createMoment writes the moment, one outbox row for it, and its photos in order', async () => {
  let notified = 0;
  const off = subscribeWrites(() => { notified++; });
  const e = await createMoment(
    { type: 'moment', text: 'sunset walk', day: '2026-12-19', tags: ['walk'], people: ['Sam'] },
    [prepared(1), prepared(2), prepared(3)], at, testDb,
  );
  off();

  expect(e).toMatchObject({ type: 'moment', text: 'sunset walk', day: '2026-12-19', tags: ['walk'], people: ['Sam'] });
  expect(e.photoIds).toHaveLength(3);
  expect(await testDb.entries.get(e.id)).toEqual(e);

  expect(await testDb.outbox.toArray()).toMatchObject([{ table: 'entries', rowId: e.id }]);
  expect(await testDb.outbox.count()).toBe(1);

  const rows = await Promise.all(e.photoIds.map((id) => testDb.photos.get(id)));
  expect(rows.map((r) => r!.width)).toEqual([1599, 1598, 1597]);
  for (const r of rows) {
    expect(r).toMatchObject({ entryId: e.id, uploadedAt: null, deletedAt: null, createdAt: at.toISOString(), height: 1200 });
    expect(r).not.toHaveProperty('full'); // a thumbnail read never carries the full image
  }
  expect(rows[0]!.takenAt).toBe('2026-12-19T18:42:07');
  expect([...new Uint8Array(rows[1]!.thumb!)]).toEqual([0xff, 0xd8, 2, 2]);
  expect(await testDb.photos.count()).toBe(3);

  const fulls = await Promise.all(e.photoIds.map((id) => testDb.photoFull.get(id)));
  expect(fulls.map((f) => [...new Uint8Array(f!.bytes)])).toEqual([[0xff, 0xd8, 1], [0xff, 0xd8, 2], [0xff, 0xd8, 3]]);
  expect(await testDb.photoFull.count()).toBe(3);
  expect(notified).toBe(1);
});

test('createMoment always files a moment and defaults the day like createEntry', async () => {
  const e = await createMoment({ type: 'note', text: '' }, [prepared(1)], at, testDb);
  expect(e).toMatchObject({ type: 'moment', text: '', day: '2026-12-20', time: '12:00', tz: 'Asia/Taipei' });
});

test("createMoment keeps a given time (the photo's) instead of the save time", async () => {
  const e = await createMoment({ type: 'moment', text: 'late swim', day: '2026-12-19', time: '01:30' }, [prepared(1)], at, testDb);
  expect(e).toMatchObject({ day: '2026-12-19', time: '01:30', createdAt: at.toISOString() });
  expect((await testDb.entries.get(e.id))!.time).toBe('01:30');
});

test('createMoment refuses a fifth photo and writes nothing', async () => {
  await expect(createMoment({ type: 'moment', text: 'too many' }, [1, 2, 3, 4, 5].map(prepared), at, testDb)).rejects.toThrow();
  expect(await testDb.entries.count()).toBe(0);
  expect(await testDb.photos.count()).toBe(0);
  expect(await testDb.photoFull.count()).toBe(0);
  expect(await testDb.outbox.count()).toBe(0);
});
