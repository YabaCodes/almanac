import Dexie, { type Table } from 'dexie';
import type { Entry, Habit, HabitSchedule } from '../domain/types';

export type TableName = 'entries' | 'habits' | 'habitSchedules';
export interface OutboxItem { seq?: number; table: TableName; rowId: string; queuedAt: string }
export interface MetaRow { key: string; value: unknown }
/** `meta` keys `sync-held:<table>:<id>` mark rows the server refused; value `{ seq, code }` (sync engine). */
export const HELD_PREFIX = 'sync-held:';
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
  outbox!: Table<OutboxItem, number>;
  meta!: Table<MetaRow, string>;

  constructor(name = 'almanac') {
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

export const db = new AlmanacDB();
