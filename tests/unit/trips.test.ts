import { beforeEach, describe, expect, test } from 'vitest';
import { AlmanacDB } from '../../src/data/db';
import { createEntry, entriesBetween, listTrips, saveTrip } from '../../src/data/repo';
import { tripCountries, tripDayLabel, tripDetails, TripError, tripsOn } from '../../src/domain/trips';
import type { Entry, Place } from '../../src/domain/types';

const T = '2027-01-01T00:00:00.000Z';
let n = 0;
const trip = (startDay: string, endDay: string, over: Partial<Entry> = {}): Entry => ({
  id: `t${n++}`, type: 'trip', day: startDay, time: null, tz: 'Asia/Taipei', text: 'Away', tags: [], people: [],
  place: null, photoIds: [], goalIds: [], habitId: null, value: null, extra: { startDay, endDay, countries: [] },
  createdAt: T, updatedAt: T, deletedAt: null, ...over,
});
const place = (country: string): Place => ({ name: country, lat: 1, lng: 2, country, city: null });
const noted = (day: string, country: string | null, over: Partial<Entry> = {}): Entry => ({
  ...trip(day, day), type: 'note', extra: {}, place: country ? place(country) : null, ...over,
});

describe('tripsOn', () => {
  const crossing = trip('2026-12-30', '2027-01-02');
  test('covers exactly the spanned days across a year boundary', () => {
    const on = (d: string) => tripsOn(d, [crossing]).length === 1;
    expect(['2026-12-29', '2026-12-30', '2027-01-01', '2027-01-02', '2027-01-03'].map(on)).toEqual([false, true, true, true, false]);
  });
  test('a one-day trip covers only its day', () => {
    const one = trip('2027-03-05', '2027-03-05');
    expect(tripsOn('2027-03-05', [one])).toHaveLength(1);
    expect(tripsOn('2027-03-06', [one])).toHaveLength(0);
  });
  test('a deleted trip never matches; overlapping trips both do', () => {
    expect(tripsOn('2027-01-01', [trip('2026-12-30', '2027-01-02', { deletedAt: T })])).toEqual([]);
    const other = trip('2027-01-01', '2027-01-05');
    expect(tripsOn('2027-01-02', [crossing, other])).toHaveLength(2);
  });
  test('ignores non-trips and spans that are invalid', () => {
    expect(tripsOn('2027-01-01', [noted('2027-01-01', null), trip('2027-01-05', '2027-01-01')])).toEqual([]);
  });
});

test('tripDayLabel counts across a month boundary', () => {
  expect(tripDayLabel('2027-02-01', '2027-01-30', '2027-02-02')).toBe('day 3 of 4');
});

test('tripCountries is sorted, distinct, inside the span only and skips deleted entries', () => {
  const entries = [
    noted('2027-01-01', 'TW'), noted('2027-01-02', 'DE'), noted('2027-01-02', 'DE'), noted('2027-01-03', 'JP'),
    noted('2026-12-31', 'FR'), noted('2027-01-02', 'IT', { deletedAt: T }), noted('2027-01-02', null),
  ];
  expect(tripCountries('2027-01-01', '2027-01-02', entries)).toEqual(['DE', 'TW']);
});

describe('saveTrip', () => {
  let db: AlmanacDB;
  const at = new Date('2027-01-03T06:00:00Z');
  beforeEach(() => { db = new AlmanacDB('almanac-test-' + crypto.randomUUID()); });

  test('rejects an end before the start and a blank name, writing nothing', async () => {
    await expect(saveTrip({ name: 'X', startDay: '2027-01-05', endDay: '2027-01-04' }, at, db)).rejects.toBeInstanceOf(TripError);
    await expect(saveTrip({ name: '  ', startDay: '2027-01-05', endDay: '2027-01-05' }, at, db)).rejects.toThrow(TripError);
    expect(await db.entries.count()).toBe(0);
    expect(await db.outbox.count()).toBe(0);
  });

  test('writes one entry and one outbox row, with countries from the span', async () => {
    await createEntry({ type: 'note', text: 'a', day: '2027-01-02', place: place('DE') }, at, db);
    await createEntry({ type: 'note', text: 'b', day: '2027-01-09', place: place('JP') }, at, db);
    await db.outbox.clear();
    const t = await saveTrip({ name: ' Ludwigsburg ', startDay: '2027-01-01', endDay: '2027-01-03' }, at, db);
    expect(t).toMatchObject({ type: 'trip', day: '2027-01-01', text: 'Ludwigsburg', extra: { startDay: '2027-01-01', endDay: '2027-01-03', countries: ['DE'] } });
    expect(await db.outbox.toArray()).toMatchObject([{ table: 'entries', rowId: t.id }]);
    expect(await listTrips(db)).toHaveLength(1);
  });

  test('updating keeps the id, moves the day and recomputes countries', async () => {
    await createEntry({ type: 'note', text: 'b', day: '2027-01-09', place: place('JP') }, at, db);
    const t = await saveTrip({ name: 'Away', startDay: '2027-01-01', endDay: '2027-01-03' }, at, db);
    const u = await saveTrip({ id: t.id, name: 'Japan', startDay: '2027-01-08', endDay: '2027-01-10' }, new Date('2027-01-04T06:00:00Z'), db);
    expect(u.id).toBe(t.id);
    expect(u).toMatchObject({ text: 'Japan', day: '2027-01-08', extra: { endDay: '2027-01-10', countries: ['JP'] } });
    expect(await db.entries.where('type').equals('trip').count()).toBe(1);
    expect(await entriesBetween('2027-01-08', '2027-01-08', db)).toHaveLength(1);
  });

  test('an invalid update leaves the trip as it was', async () => {
    const t = await saveTrip({ name: 'Away', startDay: '2027-01-01', endDay: '2027-01-03' }, at, db);
    await expect(saveTrip({ id: t.id, name: 'Away', startDay: '2027-01-05', endDay: '2027-01-04' }, at, db)).rejects.toThrow(TripError);
    expect((await db.entries.get(t.id))?.extra).toMatchObject({ endDay: '2027-01-03' });
  });
});

describe('trip details', () => {
  test('an older trip reads as kind trip, no note, no prep', () => {
    expect(tripDetails(trip('2027-01-01', '2027-01-02'))).toEqual({ kind: 'trip', note: '', prep: [] });
  });
  test('unreadable values fall back to the defaults', () => {
    const t = trip('2027-01-01', '2027-01-02', { extra: { startDay: '2027-01-01', endDay: '2027-01-02', kind: 'holiday', note: 5, prep: [{ id: 1 }, 'x', { id: 'a', text: 'Passport', done: true }] } });
    expect(tripDetails(t)).toEqual({ kind: 'trip', note: '', prep: [{ id: 'a', text: 'Passport', done: true }] });
  });

  let db: AlmanacDB;
  const at = new Date('2027-01-03T06:00:00Z');
  beforeEach(() => { db = new AlmanacDB('almanac-test-' + crypto.randomUUID()); });

  test('saveTrip stores kind, note and prep, trimming and dropping blank prep', async () => {
    const t = await saveTrip({
      name: 'Site visit', startDay: '2027-01-01', endDay: '2027-01-03', kind: 'work', note: ' bring badge ',
      prep: [{ id: 'a', text: ' Passport ', done: false }, { id: 'b', text: '  ', done: false }],
    }, at, db);
    expect(tripDetails(t)).toEqual({ kind: 'work', note: 'bring badge', prep: [{ id: 'a', text: 'Passport', done: false }] });
  });

  test('a new trip without details is a plain trip; an update that omits them keeps what is there', async () => {
    const t = await saveTrip({ name: 'Away', startDay: '2027-01-01', endDay: '2027-01-03' }, at, db);
    expect(tripDetails(t)).toEqual({ kind: 'trip', note: '', prep: [] });
    const w = await saveTrip({ id: t.id, name: 'Away', startDay: '2027-01-01', endDay: '2027-01-03', kind: 'home', note: 'n', prep: [{ id: 'a', text: 'Pack', done: true }] }, at, db);
    const u = await saveTrip({ id: w.id, name: 'Renamed', startDay: '2027-01-01', endDay: '2027-01-04' }, new Date('2027-01-04T06:00:00Z'), db);
    expect(tripDetails(u)).toEqual({ kind: 'home', note: 'n', prep: [{ id: 'a', text: 'Pack', done: true }] });
  });

  test('an update of an older trip (no details) fills them in without losing span or countries', async () => {
    await db.entries.add(trip('2027-01-01', '2027-01-02', { id: 'old', text: 'Old' }));
    const u = await saveTrip({ id: 'old', name: 'Old', startDay: '2027-01-01', endDay: '2027-01-02', note: 'hi' }, at, db);
    expect(u.extra).toMatchObject({ startDay: '2027-01-01', endDay: '2027-01-02', kind: 'trip', note: 'hi', prep: [] });
  });

  test('a bad kind or unreadable prep item is refused and writes nothing', async () => {
    await expect(saveTrip({ name: 'X', startDay: '2027-01-01', endDay: '2027-01-02', kind: 'holiday' as never }, at, db)).rejects.toBeInstanceOf(TripError);
    await expect(saveTrip({ name: 'X', startDay: '2027-01-01', endDay: '2027-01-02', prep: [{ id: 'a', text: 'x' } as never] }, at, db)).rejects.toBeInstanceOf(TripError);
    expect(await db.entries.count()).toBe(0);
  });
});
