import { beforeEach, describe, expect, test } from 'vitest';
import { AlmanacDB } from '../../src/data/db';
import { addPrep, removePrep, restorePrep, saveTrip, togglePrep } from '../../src/data/repo';
import { tripDetails, TripError } from '../../src/domain/trips';

describe('trip prep writes read the stored trip inside the write', () => {
  let db: AlmanacDB;
  const at = new Date('2027-01-03T06:00:00Z');
  const prepOf = async (id: string) => tripDetails((await db.entries.get(id))!).prep;
  let tripId: string;
  beforeEach(async () => {
    db = new AlmanacDB('almanac-test-' + crypto.randomUUID());
    tripId = (await saveTrip({
      name: 'Away', startDay: '2027-02-01', endDay: '2027-02-03',
      prep: [{ id: 'a', text: 'Passport', done: false }, { id: 'b', text: 'Charger', done: false }, { id: 'c', text: 'Tickets', done: false }],
    }, at, db)).id;
    await db.outbox.clear();
  });

  test('two quick ticks both stick', async () => {
    await Promise.all([togglePrep(tripId, 'a', at, db), togglePrep(tripId, 'c', at, db)]);
    expect((await prepOf(tripId)).map((p) => p.done)).toEqual([true, false, true]);
    expect(await db.outbox.count()).toBe(2);
    await togglePrep(tripId, 'a', at, db);
    expect((await prepOf(tripId))[0].done).toBe(false);
  });

  test('an add trims, lands after the others alongside a tick, and a blank one is refused', async () => {
    const [item] = await Promise.all([addPrep(tripId, '  Adapter ', at, db), togglePrep(tripId, 'b', at, db)]);
    expect(item).toMatchObject({ text: 'Adapter', done: false });
    expect(await prepOf(tripId)).toEqual([
      { id: 'a', text: 'Passport', done: false }, { id: 'b', text: 'Charger', done: true },
      { id: 'c', text: 'Tickets', done: false }, item,
    ]);
    await expect(addPrep(tripId, '   ', at, db)).rejects.toBeInstanceOf(TripError);
  });

  test('Undo after a later tick puts the item back at its place and keeps that tick', async () => {
    const removed = await removePrep(tripId, 'b', at, db);
    expect(removed).toEqual({ item: { id: 'b', text: 'Charger', done: false }, index: 1 });
    await togglePrep(tripId, 'c', at, db);
    await restorePrep(tripId, removed!.item, removed!.index, at, db);
    expect(await prepOf(tripId)).toEqual([
      { id: 'a', text: 'Passport', done: false }, { id: 'b', text: 'Charger', done: false }, { id: 'c', text: 'Tickets', done: true },
    ]);
  });

  test('a second Undo is a no-op; removing an item that is gone returns null', async () => {
    const removed = (await removePrep(tripId, 'a', at, db))!;
    await restorePrep(tripId, removed.item, removed.index, at, db);
    await restorePrep(tripId, removed.item, removed.index, at, db);
    expect((await prepOf(tripId)).map((p) => p.id)).toEqual(['a', 'b', 'c']);
    expect(await removePrep(tripId, 'zzz', at, db)).toBeNull();
  });

  test('a missing trip is refused', async () => {
    await expect(togglePrep('nope', 'a', at, db)).rejects.toThrow(/not found/i);
  });
});
