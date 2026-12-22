/** All local reads and writes. Every write commits its row and an outbox item in one transaction. */
import { addDays, currentTz, localDay, localTime } from '../domain/day';
import { newId } from '../domain/ids';
import { resurfaceDays, type ReviewAnswers } from '../domain/review';
import type { Entry, EntryType, Habit, HabitSchedule, Place, ScheduleRule } from '../domain/types';
import { tripCountries, tripDetails, TRIP_KINDS, TripError, type TripKind, type TripPrep } from '../domain/trips';
import { MAX_PHOTOS } from '../photos/process';
import { recentPlaces } from '../places/photon';
import { db as defaultDb, type AlmanacDB, type PhotoFullRow, type PhotoRow, type TableName } from './db';

export interface NewEntry {
  /** `day` and `time` default to the save moment's (by the rollover); a moment filed on its photo's day passes both. */
  type: EntryType; text: string; day?: string; time?: string; tags?: string[]; people?: string[];
  habitId?: string | null; value?: number | null; extra?: Record<string, unknown>; place?: Place | null;
}
export type HabitInput = Pick<Habit, 'name' | 'icon' | 'kind' | 'target' | 'unit'> & { id?: string; rule?: ScheduleRule; scheduleFrom?: string };
/** A prepared photo as `createMoment` takes it (with its full JPEG); the repo adds ids, timestamps and the entry link. */
export type NewPhoto = Omit<PhotoRow, 'id' | 'entryId' | 'createdAt' | 'uploadedAt' | 'deletedAt'> & { full: ArrayBuffer };

const listeners = new Set<() => void>();

/** Calls `cb` after each successful write commits. Returns an unsubscribe function. */
export function subscribeWrites(cb: () => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

/** Tells write subscribers that data changed (for writers outside this module, e.g. restore). */
export function notifyWrites(): void {
  for (const cb of [...listeners]) {
    try { cb(); } catch (err) { console.error('write listener failed', err); }
  }
}

/** Runs `fn` in one rw transaction over `tables` + outbox; listeners fire after commit. */
export async function write<T>(database: AlmanacDB, tables: Array<TableName | 'photos' | 'photoFull'>, fn: () => Promise<T>): Promise<T> {
  const result = await database.transaction('rw', [...tables.map((t) => database[t]), database.outbox], fn);
  notifyWrites();
  return result;
}

export async function queue(database: AlmanacDB, table: TableName, rowId: string, at: Date): Promise<void> {
  await database.outbox.add({ table, rowId, queuedAt: at.toISOString() });
}

/** `at` as ISO, but strictly later than `prev` when given. */
export function stamp(at: Date, prev?: string): string {
  const now = at.toISOString();
  return prev !== undefined && now <= prev ? new Date(new Date(prev).getTime() + 1).toISOString() : now;
}

export async function rolloverHour(database: AlmanacDB): Promise<number> {
  return getSetting('rolloverHour', 4, database);
}

export async function getSetting<T>(key: string, fallback: T, database: AlmanacDB = defaultDb): Promise<T> {
  const row = await database.meta.get(key);
  return row ? (row.value as T) : fallback;
}

export async function setSetting(key: string, value: unknown, database: AlmanacDB = defaultDb): Promise<void> {
  await database.meta.put({ key, value });
}

// ---------- entries ----------

async function buildEntry(input: NewEntry, photoIds: string[], at: Date, database: AlmanacDB): Promise<Entry> {
  const tz = currentTz();
  const hour = await rolloverHour(database);
  const now = at.toISOString();
  return {
    id: newId(), type: input.type, day: input.day ?? localDay(at, tz, hour), time: input.time ?? localTime(at, tz), tz,
    text: input.text, tags: input.tags ?? [], people: input.people ?? [], place: input.place ?? null, photoIds, goalIds: [],
    habitId: input.habitId ?? null, value: input.value ?? null, extra: input.extra ?? {},
    createdAt: now, updatedAt: now, deletedAt: null,
  };
}

export async function createEntry(input: NewEntry, at: Date = new Date(), database: AlmanacDB = defaultDb): Promise<Entry> {
  const entry = await buildEntry(input, [], at, database);
  return write(database, ['entries'], async () => {
    await database.entries.add(entry);
    await queue(database, 'entries', entry.id, at);
    return entry;
  });
}

/**
 * A moment with its photos (in the order given) in one transaction: the entry, its outbox row, the photo rows
 * (details + thumbnail) and their full images. Photos are not queued: sync uploads the ones whose `uploadedAt`
 * is null separately.
 */
export async function createMoment(
  input: NewEntry, photos: NewPhoto[], at: Date = new Date(), database: AlmanacDB = defaultDb,
): Promise<Entry> {
  if (photos.length > MAX_PHOTOS) throw new RangeError(`A moment holds at most ${MAX_PHOTOS} photos`);
  const ids = photos.map(() => newId());
  const entry = await buildEntry({ ...input, type: 'moment' }, ids, at, database);
  const rows: PhotoRow[] = photos.map((p, i) => ({
    id: ids[i], entryId: entry.id, thumb: p.thumb, width: p.width, height: p.height, takenAt: p.takenAt,
    createdAt: entry.createdAt, uploadedAt: null, deletedAt: null,
  }));
  const fulls: PhotoFullRow[] = photos.map((p, i) => ({ id: ids[i], bytes: p.full }));
  return write(database, ['entries', 'photos', 'photoFull'], async () => {
    await database.entries.add(entry);
    await database.photos.bulkAdd(rows);
    await database.photoFull.bulkAdd(fulls);
    await queue(database, 'entries', entry.id, at);
    return entry;
  });
}

/**
 * Photos still to upload (not uploaded, not deleted), in the order they were added. IndexedDB leaves null out of
 * the `uploadedAt` index, so the waiting ids are all ids minus the indexed ones: only those rows are read, never
 * every thumbnail on the device.
 */
export async function pendingPhotos(database: AlmanacDB = defaultDb): Promise<PhotoRow[]> {
  const all = await database.photos.toCollection().primaryKeys();
  const uploaded = new Set(await database.photos.where('uploadedAt').aboveOrEqual('').primaryKeys());
  const rows = await database.photos.bulkGet(all.filter((id) => !uploaded.has(id)));
  return rows.filter((r): r is PhotoRow => r !== undefined && r.uploadedAt === null && r.deletedAt === null);
}

/** Reads, changes and writes one entry with its outbox row; runs inside a caller's transaction. */
async function changeEntry(
  id: string, change: (e: Entry) => Partial<Entry>, at: Date, database: AlmanacDB,
): Promise<Entry> {
  const prev = await database.entries.get(id);
  if (!prev) throw new Error(`Entry not found: ${id}`);
  const next: Entry = { ...prev, ...change(prev), updatedAt: stamp(at, prev.updatedAt) };
  await database.entries.put(next);
  await queue(database, 'entries', id, at);
  return next;
}

function mutateEntry(
  id: string, change: (e: Entry) => Partial<Entry>, at: Date, database: AlmanacDB,
): Promise<Entry> {
  return write(database, ['entries'], () => changeEntry(id, change, at, database));
}

export function updateEntry(
  id: string,
  patch: Partial<Pick<Entry, 'text' | 'day' | 'tags' | 'people' | 'value' | 'extra' | 'place'>>,
  at: Date = new Date(), database: AlmanacDB = defaultDb,
): Promise<Entry> {
  return mutateEntry(id, () => patch, at, database);
}

/** Marks a commitment kept or released (merging into `extra`). */
export function setCommitmentStatus(
  id: string, status: 'kept' | 'released', closedOn: string, at: Date = new Date(), database: AlmanacDB = defaultDb,
): Promise<void> {
  return mutateEntry(id, (e) => ({ extra: { ...e.extra, status, closedOn } }), at, database).then(() => undefined);
}

export interface WeeklyReviewInput {
  weekStart: string; answers: ReviewAnswers; carry: string[]; release: string[];
}

/**
 * Saves a weekly review on the week's Sunday and, in the same transaction, moves each `carry` commitment to the
 * next Monday and releases each `release` one (closed on that Sunday). Any failure leaves nothing written.
 */
export async function saveWeeklyReview(
  input: WeeklyReviewInput, at: Date = new Date(), database: AlmanacDB = defaultDb,
): Promise<Entry> {
  const sunday = addDays(input.weekStart, 6);
  const nextMonday = addDays(input.weekStart, 7);
  const entry = await buildEntry({
    type: 'review', text: '', day: sunday,
    extra: { period: 'week', weekStart: input.weekStart, answers: input.answers },
  }, [], at, database);
  return write(database, ['entries'], async () => {
    await database.entries.add(entry);
    await queue(database, 'entries', entry.id, at);
    for (const id of input.carry) {
      await changeEntry(id, (e) => ({ extra: { ...e.extra, dueDay: nextMonday, status: 'open', closedOn: null } }), at, database);
    }
    for (const id of input.release) {
      await changeEntry(id, (e) => ({ extra: { ...e.extra, status: 'released', closedOn: sunday } }), at, database);
    }
    return entry;
  });
}

/** Moves a commitment to a new due day and reopens it. */
export function moveCommitment(
  id: string, dueDay: string, at: Date = new Date(), database: AlmanacDB = defaultDb,
): Promise<void> {
  return mutateEntry(id, (e) => ({ extra: { ...e.extra, dueDay, status: 'open', closedOn: null } }), at, database)
    .then(() => undefined);
}

export async function softDeleteEntry(id: string, at: Date = new Date(), database: AlmanacDB = defaultDb): Promise<void> {
  await mutateEntry(id, () => ({ deletedAt: at.toISOString() }), at, database);
}

export async function undoDelete(id: string, at: Date = new Date(), database: AlmanacDB = defaultDb): Promise<void> {
  await mutateEntry(id, () => ({ deletedAt: null }), at, database);
}

/** Newest first; on equal `updatedAt` the larger id first, so every device picks the same survivor. */
function newestFirst(a: Entry, b: Entry): number {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt < b.updatedAt ? 1 : -1;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

/**
 * Sets (or with null, soft-deletes) the one live check for a habit and day. Every check it writes keeps the
 * habit's kind and target of that moment in `extra` (see `checkGoal`), so a later edit of the habit
 * leaves the days already logged as they were.
 */
export function setHabitValue(
  habitId: string, day: string, value: number | null, at: Date = new Date(), database: AlmanacDB = defaultDb,
): Promise<void> {
  return changeHabitValue(habitId, day, () => value, at, database);
}

/**
 * Adds `delta` to the day's live check, reading the stored value inside the write, so quick taps all land.
 * Never below 0: reaching 0 clears the check, and with nothing stored a negative delta does nothing.
 */
export function addToHabitValue(
  habitId: string, day: string, delta: number, at: Date = new Date(), database: AlmanacDB = defaultDb,
): Promise<void> {
  return changeHabitValue(habitId, day, (current) => {
    const next = Math.max(0, (current ?? 0) + delta);
    return next === 0 ? null : next;
  }, at, database);
}

async function changeHabitValue(
  habitId: string, day: string, compute: (current: number | null) => number | null, at: Date, database: AlmanacDB,
): Promise<void> {
  const tz = currentTz();
  await write(database, ['entries', 'habits'], async () => {
    const rows = await database.entries.where('[habitId+day]').equals([habitId, day]).toArray();
    const live = rows.filter((r) => r.type === 'habit_check' && r.deletedAt === null).sort(newestFirst)[0];
    const value = compute(live ? live.value : null);
    const habit = await database.habits.get(habitId);
    const goal = habit ? { kind: habit.kind, target: habit.target } : {};
    if (value === null) {
      if (!live) return;
      await database.entries.put({ ...live, deletedAt: at.toISOString(), updatedAt: stamp(at, live.updatedAt) });
      await queue(database, 'entries', live.id, at);
    } else if (live) {
      await database.entries.put({ ...live, value, extra: { ...live.extra, ...goal }, updatedAt: stamp(at, live.updatedAt) });
      await queue(database, 'entries', live.id, at);
    } else {
      const now = at.toISOString();
      const entry: Entry = {
        id: newId(), type: 'habit_check', day, time: localTime(at, tz), tz, text: '', tags: [], people: [],
        place: null, photoIds: [], goalIds: [], habitId, value, extra: { ...goal },
        createdAt: now, updatedAt: now, deletedAt: null,
      };
      await database.entries.add(entry);
      await queue(database, 'entries', entry.id, at);
    }
  });
}

/** A streak habit's day: held (check value 1), slipped (0), or null to clear the check. */
export function setStreakDay(
  habitId: string, day: string, held: boolean | null, at: Date = new Date(), database: AlmanacDB = defaultDb,
): Promise<void> {
  return setHabitValue(habitId, day, held === null ? null : held ? 1 : 0, at, database);
}

/**
 * Saves the day's check-in: one live `review` entry per day (`extra.period` 'day') with mood and energy, 1 to 5.
 * Saving again updates that entry; a soft-deleted one is not revived.
 */
export async function saveCheckin(
  day: string, v: { mood: number; energy: number }, at: Date = new Date(), database: AlmanacDB = defaultDb,
): Promise<Entry> {
  for (const n of [v.mood, v.energy]) {
    if (!Number.isInteger(n) || n < 1 || n > 5) throw new RangeError('Mood and energy are whole numbers from 1 to 5');
  }
  const fresh = await buildEntry({ type: 'review', text: '', day, extra: { period: 'day', mood: v.mood, energy: v.energy } }, [], at, database);
  return write(database, ['entries'], async () => {
    const rows = await database.entries.where('day').equals(day).toArray();
    const live = rows.filter((r) => r.type === 'review' && r.deletedAt === null && r.extra?.period === 'day').sort(newestFirst)[0];
    if (!live) {
      await database.entries.add(fresh);
      await queue(database, 'entries', fresh.id, at);
      return fresh;
    }
    return changeEntry(live.id, (e) => ({ extra: { ...e.extra, period: 'day', mood: v.mood, energy: v.energy } }), at, database);
  });
}

/**
 * Two devices that tick the same habit on the same day while offline leave two live checks once both
 * have synced. Keeps the newest live check per habit and day (see `newestFirst`) and soft-deletes the
 * others as ordinary stamped, queued writes, so the server converges too. `pairs` limits the scan to
 * those [habitId, day] pairs. Returns how many checks it removed. Called by sync after a pull; it does
 * not notify write listeners, because the sync run pushes the result itself.
 */
export async function healDuplicateChecks(
  database: AlmanacDB = defaultDb, at: Date = new Date(), pairs?: [string, string][],
): Promise<number> {
  return database.transaction('rw', [database.entries, database.outbox], async () => {
    const found = pairs
      ? (await Promise.all(pairs.map((p) => database.entries.where('[habitId+day]').equals(p).toArray()))).flat()
      : await database.entries.where('type').equals('habit_check').toArray();
    const groups = new Map<string, Map<string, Entry>>();
    for (const r of found) {
      if (r.type !== 'habit_check' || r.deletedAt !== null || r.habitId === null) continue;
      const key = `${r.habitId}\u0000${r.day}`;
      if (!groups.has(key)) groups.set(key, new Map());
      groups.get(key)!.set(r.id, r);
    }
    let removed = 0;
    for (const group of groups.values()) {
      for (const dup of [...group.values()].sort(newestFirst).slice(1)) {
        await database.entries.put({ ...dup, deletedAt: at.toISOString(), updatedAt: stamp(at, dup.updatedAt) });
        await queue(database, 'entries', dup.id, at);
        removed++;
      }
    }
    return removed;
  });
}

const isDayCheckin = (r: Entry) => r.type === 'review' && r.deletedAt === null && r.extra?.period === 'day';

/**
 * Two devices that save a day's check-in while offline leave two live check-ins once both have synced. Keeps the
 * newest per day (see `newestFirst`, as `checkinFor` and `saveCheckin` read it) and soft-deletes the others as
 * stamped, queued writes, like `healDuplicateChecks`. Weekly reviews are left alone. Returns how many it removed.
 * Called by sync after a pull with the days it touched; it does not notify write listeners.
 */
export async function healDuplicateCheckins(database: AlmanacDB = defaultDb, at: Date = new Date(), days: string[] = []): Promise<number> {
  return database.transaction('rw', [database.entries, database.outbox], async () => {
    let removed = 0;
    for (const day of new Set(days)) {
      const live = (await database.entries.where('day').equals(day).toArray()).filter(isDayCheckin).sort(newestFirst);
      for (const dup of live.slice(1)) {
        await database.entries.put({ ...dup, deletedAt: at.toISOString(), updatedAt: stamp(at, dup.updatedAt) });
        await queue(database, 'entries', dup.id, at);
        removed++;
      }
    }
    return removed;
  });
}

function byDayTime(a: Entry, b: Entry): number {
  return a.day.localeCompare(b.day) || (a.time ?? '').localeCompare(b.time ?? '') || a.id.localeCompare(b.id);
}

export async function entriesForDay(day: string, database: AlmanacDB = defaultDb): Promise<Entry[]> {
  return entriesBetween(day, day, database);
}

export async function entriesBetween(from: string, to: string, database: AlmanacDB = defaultDb): Promise<Entry[]> {
  const rows = await database.entries.where('day').between(from, to, true, true).toArray();
  return rows.filter((e) => e.deletedAt === null).sort(byDayTime);
}

/** Every live habit check, any day (streaks look back as far as they reach). */
export async function listHabitChecks(database: AlmanacDB = defaultDb): Promise<Entry[]> {
  const rows = await database.entries.where('type').equals('habit_check').toArray();
  return rows.filter((e) => e.deletedAt === null).sort(byDayTime);
}

/** The places of the newest live entries that have one, for the picker's quick list. */
export async function listRecentPlaces(limit = 5, database: AlmanacDB = defaultDb): Promise<Place[]> {
  const rows = await database.entries.orderBy('updatedAt').reverse().filter((e) => e.place !== null && e.deletedAt === null).limit(60).toArray();
  return recentPlaces(rows, limit);
}

/** Every live trip, any dates (a trip is filed on its first day, so day ranges can miss one that began earlier). */
export async function listTrips(database: AlmanacDB = defaultDb): Promise<Entry[]> {
  const rows = await database.entries.where('type').equals('trip').toArray();
  return rows.filter((e) => e.deletedAt === null).sort(byDayTime);
}

export interface TripInput {
  id?: string; name: string; startDay: string; endDay: string;
  /** Left out: a new trip is a plain 'trip' with no note or prep; an existing trip keeps what it has. */
  kind?: TripKind; note?: string; prep?: TripPrep[];
}

function cleanPrep(prep: TripPrep[]): TripPrep[] {
  const seen = new Set<string>();
  const out: TripPrep[] = [];
  for (const p of prep) {
    const text = typeof p?.text === 'string' ? p.text.trim() : '';
    if (typeof p?.id !== 'string' || p.id === '' || typeof p.done !== 'boolean') throw new TripError('A prep item is not readable.');
    if (text === '' || seen.has(p.id)) continue; // blank items drop out
    seen.add(p.id);
    out.push({ id: p.id, text, done: p.done });
  }
  return out;
}

/** Creates or updates a trip entry, computing its countries from the places dated inside the span. */
export async function saveTrip(input: TripInput, at: Date = new Date(), database: AlmanacDB = defaultDb): Promise<Entry> {
  const name = input.name.trim();
  if (name === '') throw new TripError('Give the trip a name.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDay) || !/^\d{4}-\d{2}-\d{2}$/.test(input.endDay)) {
    throw new TripError('Pick the first and last day.');
  }
  if (input.endDay < input.startDay) throw new TripError('The trip has to end on or after its first day.');
  if (input.kind !== undefined && !TRIP_KINDS.includes(input.kind)) throw new TripError('Pick work, home or trip.');
  if (input.note !== undefined && typeof input.note !== 'string') throw new TripError('The note is not readable.');
  const prep = input.prep === undefined ? undefined : cleanPrep(input.prep);
  const extra = {
    startDay: input.startDay, endDay: input.endDay, countries: [] as string[],
    kind: input.kind ?? 'trip', note: input.note?.trim() ?? '', prep: prep ?? [],
  };
  if (!input.id) {
    const entry = await buildEntry({ type: 'trip', text: name, day: input.startDay, extra }, [], at, database);
    return write(database, ['entries'], async () => {
      entry.extra = { ...extra, countries: tripCountries(input.startDay, input.endDay, await entriesBetween(input.startDay, input.endDay, database)) };
      await database.entries.add(entry);
      await queue(database, 'entries', entry.id, at);
      return entry;
    });
  }
  const id = input.id;
  return write(database, ['entries'], async () => {
    const countries = tripCountries(input.startDay, input.endDay, await entriesBetween(input.startDay, input.endDay, database));
    return changeEntry(id, (e) => {
      const was = tripDetails(e);
      return {
        text: name, day: input.startDay,
        extra: {
          ...e.extra, startDay: input.startDay, endDay: input.endDay, countries,
          kind: input.kind ?? was.kind, note: input.note === undefined ? was.note : input.note.trim(), prep: prep ?? was.prep,
        },
      };
    }, at, database);
  });
}

/**
 * Reads a trip's prep list inside the write, changes it and writes it with its outbox row, so quick ticks, adds,
 * removes and Undos never write a list from an older screen.
 */
function changePrep<T>(
  tripId: string, change: (prep: TripPrep[]) => { prep: TripPrep[]; result: T } | null, at: Date, database: AlmanacDB,
): Promise<T | null> {
  return write(database, ['entries'], async () => {
    const prev = await database.entries.get(tripId);
    if (!prev || prev.type !== 'trip' || prev.deletedAt !== null) throw new TripError(`Trip not found: ${tripId}`);
    const out = change(tripDetails(prev).prep);
    if (out === null) return null;
    await changeEntry(tripId, (e) => ({ extra: { ...e.extra, prep: out.prep } }), at, database);
    return out.result;
  });
}

/** Ticks or unticks one prep item; an item already removed (on another device) is left alone. */
export async function togglePrep(tripId: string, prepId: string, at: Date = new Date(), database: AlmanacDB = defaultDb): Promise<void> {
  await changePrep(tripId, (prep) => (prep.some((p) => p.id === prepId)
    ? { prep: prep.map((p) => (p.id === prepId ? { ...p, done: !p.done } : p)), result: undefined }
    : null), at, database);
}

/** Adds a prep item at the end of the list and returns it. */
export async function addPrep(tripId: string, text: string, at: Date = new Date(), database: AlmanacDB = defaultDb): Promise<TripPrep> {
  const t = text.trim();
  if (t === '') throw new TripError('Write the prep item first.');
  const item: TripPrep = { id: newId(), text: t, done: false };
  await changePrep(tripId, (prep) => ({ prep: [...prep, item], result: item }), at, database);
  return item;
}

/** Removes a prep item; returns it with its place for an Undo, or null when it was already gone. */
export function removePrep(
  tripId: string, prepId: string, at: Date = new Date(), database: AlmanacDB = defaultDb,
): Promise<{ item: TripPrep; index: number } | null> {
  return changePrep(tripId, (prep) => {
    const index = prep.findIndex((p) => p.id === prepId);
    return index < 0 ? null : { prep: prep.filter((p) => p.id !== prepId), result: { item: prep[index], index } };
  }, at, database);
}

/** Undoes `removePrep`: puts the item back at its place (or at the end) without touching the rest; a no-op if it is back already. */
export async function restorePrep(
  tripId: string, item: TripPrep, index: number, at: Date = new Date(), database: AlmanacDB = defaultDb,
): Promise<void> {
  await changePrep(tripId, (prep) => (prep.some((p) => p.id === item.id)
    ? null
    : { prep: [...prep.slice(0, index), item, ...prep.slice(index)], result: undefined }), at, database);
}

/** Every live commitment, any status and due day (the Day view filters with `commitmentsFor`). */
export async function listCommitments(database: AlmanacDB = defaultDb): Promise<Entry[]> {
  const rows = await database.entries.where('type').equals('commitment').toArray();
  return rows.filter((e) => e.deletedAt === null);
}

/** Every live weekly review. */
export async function listReviews(database: AlmanacDB = defaultDb): Promise<Entry[]> {
  const rows = await database.entries.where('type').equals('review').toArray();
  return rows.filter((e) => e.deletedAt === null);
}

/** The live entries on the days a moment can resurface from (7 days ago, a month ago). */
export async function resurfaceCandidates(today: string, database: AlmanacDB = defaultDb): Promise<Entry[]> {
  const lists = await Promise.all(resurfaceDays(today).map((d) => entriesForDay(d, database)));
  return lists.flat();
}

// ---------- habits ----------

export async function listHabits(includeArchived = false, database: AlmanacDB = defaultDb): Promise<Habit[]> {
  const rows = await database.habits.orderBy('sort').toArray();
  return rows.filter((h) => h.deletedAt === null && (includeArchived || h.archivedAt === null));
}

export async function allSchedules(database: AlmanacDB = defaultDb): Promise<HabitSchedule[]> {
  return (await database.habitSchedules.toArray()).filter((s) => s.deletedAt === null);
}

/** Must run inside a write() that includes habitSchedules. */
async function upsertSchedule(
  database: AlmanacDB, habitId: string, rule: ScheduleRule, effectiveFrom: string, at: Date,
): Promise<HabitSchedule> {
  const existing = await database.habitSchedules.where('[habitId+effectiveFrom]').equals([habitId, effectiveFrom]).first();
  const now = at.toISOString();
  const row: HabitSchedule = existing
    ? { ...existing, rule, deletedAt: null, updatedAt: stamp(at, existing.updatedAt) }
    : { id: newId(), habitId, effectiveFrom, rule, createdAt: now, updatedAt: now, deletedAt: null };
  await database.habitSchedules.put(row);
  await queue(database, 'habitSchedules', row.id, at);
  return row;
}

export async function saveHabit(input: HabitInput, at: Date = new Date(), database: AlmanacDB = defaultDb): Promise<Habit> {
  const hour = await rolloverHour(database);
  return write(database, ['habits', 'habitSchedules'], async () => {
    const today = localDay(at, currentTz(), hour);
    const now = at.toISOString();
    const prev = input.id ? await database.habits.get(input.id) : undefined;
    if (input.id && !prev) throw new Error(`Habit not found: ${input.id}`);
    let habit: Habit;
    if (prev) {
      habit = {
        ...prev, name: input.name, icon: input.icon, kind: input.kind, target: input.target, unit: input.unit,
        updatedAt: stamp(at, prev.updatedAt),
      };
    } else {
      const last = await database.habits.orderBy('sort').last();
      habit = {
        id: newId(), name: input.name, icon: input.icon, color: null, kind: input.kind, target: input.target,
        unit: input.unit, sort: (last?.sort ?? 0) + 1, archivedAt: null, createdAt: now, updatedAt: now, deletedAt: null,
      };
    }
    await database.habits.put(habit);
    await queue(database, 'habits', habit.id, at);
    if (!prev) await upsertSchedule(database, habit.id, input.rule ?? { type: 'daily' }, today, at);
    else if (input.rule) await upsertSchedule(database, habit.id, input.rule, input.scheduleFrom ?? today, at);
    return habit;
  });
}

export function setSchedule(
  habitId: string, rule: ScheduleRule, effectiveFrom: string, at: Date = new Date(), database: AlmanacDB = defaultDb,
): Promise<HabitSchedule> {
  return write(database, ['habitSchedules'], () => upsertSchedule(database, habitId, rule, effectiveFrom, at));
}

export function archiveHabit(habitId: string, day: string, at: Date = new Date(), database: AlmanacDB = defaultDb): Promise<void> {
  return write(database, ['habits', 'habitSchedules'], async () => {
    const prev = await database.habits.get(habitId);
    if (!prev) throw new Error(`Habit not found: ${habitId}`);
    await database.habits.put({ ...prev, archivedAt: at.toISOString(), updatedAt: stamp(at, prev.updatedAt) });
    await queue(database, 'habits', habitId, at);
    await upsertSchedule(database, habitId, { type: 'none' }, day, at);
  });
}

export function moveHabit(habitId: string, direction: -1 | 1, at: Date = new Date(), database: AlmanacDB = defaultDb): Promise<void> {
  return write(database, ['habits'], async () => {
    const list = (await database.habits.orderBy('sort').toArray()).filter((h) => h.deletedAt === null && h.archivedAt === null);
    const i = list.findIndex((h) => h.id === habitId);
    const j = i + direction;
    if (i < 0 || j < 0 || j >= list.length) return;
    const [a, b] = [list[i], list[j]];
    for (const [row, sort] of [[a, b.sort], [b, a.sort]] as const) {
      await database.habits.put({ ...row, sort, updatedAt: stamp(at, row.updatedAt) });
      await queue(database, 'habits', row.id, at);
    }
  });
}

/** Pin placement must not overwrite concurrent trip edits or prep checks. */
export function pinTrip(id:string,pin:[number,number],at=new Date(),database:AlmanacDB=defaultDb){
  return mutateEntry(id,e=>{
    if(e.type!=='trip'||e.deletedAt) throw Error('Trip unavailable');
    return {extra:{...e.extra,pin}};
  },at,database);
}

/** Keep the entry and all original photo IDs when adding an image to an existing memory. */
export async function editMoment(id:string,text:string,day:string,city:string,photo?:NewPhoto,at=new Date(),database:AlmanacDB=defaultDb){
  return write(database,['entries','photos','photoFull'],async()=>{
    const entry=await database.entries.get(id);
    if(!entry||entry.deletedAt||entry.type!=='moment')throw Error('Memory unavailable');
    const photoIds=[...entry.photoIds];
    if(photo){
      if(photoIds.length>=MAX_PHOTOS)throw Error('No room for another photo');
      const pid=newId();
      const {full,...details}=photo;
      await database.photos.add({...details,id:pid,entryId:id,createdAt:at.toISOString(),uploadedAt:null,deletedAt:null});
      await database.photoFull.add({id:pid,bytes:full});
      photoIds.push(pid);
    }
    return changeEntry(id,e=>({text,day,photoIds,extra:{...e.extra,city}}),at,database);
  });
}
