import Dexie, { type Table } from 'dexie';
import type { Entry, Habit, HabitSchedule, Plan } from '../domain/types';

export type TableName = 'entries' | 'habits' | 'habitSchedules' | 'plans';
export interface OutboxItem { seq?: number; table: TableName; rowId: string; queuedAt: string }
export interface MetaRow { key: string; value: unknown }
/**
 * A photo on this device: its details and thumbnail JPEG. The full JPEG lives apart in `photoFull` (same id),
 * so reading thumbnails never copies full images out of IndexedDB. Never in the outbox or the JSON backup:
 * sync uploads rows whose `uploadedAt` is null on its own. `thumb` is null on a device that has not downloaded it.
 * A row made by downloading another device's photo has `uploadedAt` set, `width`/`height` 0 and `takenAt` null.
 */
export interface PhotoRow {
  id: string; entryId: string; thumb: ArrayBuffer | null; width: number; height: number;
  /** Local capture time from EXIF, `YYYY-MM-DDTHH:MM:SS`. */
  takenAt: string | null; createdAt: string; uploadedAt: string | null; deletedAt: string | null;
}
/** A photo's full JPEG (long edge at most 1600 px), keyed by the photo's id; absent until it is on this device. */
export interface PhotoFullRow { id: string; bytes: ArrayBuffer }
/** `meta` keys `sync-held:<table>:<id>` mark rows the server refused; value `{ seq, code }` (sync engine). */
export const HELD_PREFIX = 'sync-held:';
/** `meta` keys `photo-held:<photo id>` mark photo files the server refused; value `{ code }` (src/sync/photos.ts). */
export const PHOTO_HELD_PREFIX = 'photo-held:';
/**
 * `meta` key counting restores (a number, absent = 0). A restore bumps it in its own transaction; a sync
 * that started before the bump drops what it fetched instead of applying it over the restored rows.
 */
export const RESTORE_GEN_KEY = 'restore-gen';

export async function restoreGeneration(database: AlmanacDB): Promise<number> {
  const v = (await database.meta.get(RESTORE_GEN_KEY))?.value;
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

export class AlmanacDB extends Dexie {
  entries!: Table<Entry, string>;
  habits!: Table<Habit, string>;
  habitSchedules!: Table<HabitSchedule, string>;
  plans!: Table<Plan, string>;
  outbox!: Table<OutboxItem, number>;
  meta!: Table<MetaRow, string>;
  photos!: Table<PhotoRow, string>;
  photoFull!: Table<PhotoFullRow, string>;

  constructor(name = 'almanac') {
    super(name);
    this.version(1).stores({
      entries: 'id, day, type, [habitId+day], updatedAt',
      habits: 'id, sort',
      habitSchedules: 'id, habitId, [habitId+effectiveFrom]',
      outbox: '++seq, table, rowId',
      meta: 'key',
    });
    // v0.2. Version 1 above is what v0.1 shipped: never change it; new stores arrive in new versions.
    this.version(2).stores({ photos: 'id, entryId, uploadedAt', photoFull: 'id' });
    // v0.3: things defined once (rhythm, pillars, goals, obligations). Additive: versions 1 and 2 stay as shipped.
    this.version(3).stores({ plans: 'id, kind, sort' });
  }
}

export const db = new AlmanacDB(import.meta.env.MODE === 'showcase' ? 'almanac-five-preview' : undefined);
