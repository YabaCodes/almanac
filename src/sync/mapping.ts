/** Local rows (camelCase) <-> server rows (snake_case). Only known columns cross the wire. */
import type { TableName } from '../data/db';
import type { Entry, Habit, HabitSchedule, Plan } from '../domain/types';

export type LocalRow = Entry | Habit | HabitSchedule | Plan;

/** Push and pull order: habits (and plans, which name habits) before the rows that point at them. */
export const SYNC_TABLES: TableName[] = ['habits', 'habitSchedules', 'plans', 'entries'];

export const SERVER_TABLE: Record<TableName, string> = {
  entries: 'entries', habits: 'habits', habitSchedules: 'habit_schedules', plans: 'plans',
};

const FIELDS: Record<TableName, string[]> = {
  entries: ['id', 'type', 'day', 'time', 'tz', 'text', 'tags', 'people', 'place', 'photoIds', 'goalIds',
    'habitId', 'value', 'extra', 'createdAt', 'updatedAt', 'deletedAt'],
  habits: ['id', 'name', 'icon', 'color', 'kind', 'target', 'unit', 'sort', 'archivedAt', 'createdAt',
    'updatedAt', 'deletedAt'],
  habitSchedules: ['id', 'habitId', 'effectiveFrom', 'rule', 'createdAt', 'updatedAt', 'deletedAt'],
  plans: ['id', 'kind', 'title', 'data', 'sort', 'archivedAt', 'createdAt', 'updatedAt', 'deletedAt'],
};

/** Instants. Calendar dates (`day`, `effectiveFrom`) are not in this list and pass through untouched. */
const TIMESTAMPS = new Set(['createdAt', 'updatedAt', 'deletedAt', 'archivedAt']);

const snake = (f: string) => f.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/**
 * Server row for a local row. Never includes `user_id` (the server fills it from the session)
 * or `synced_at` (the trigger stamps it); fields the server doesn't know are left out.
 */
export function toRow(table: TableName, row: LocalRow): Record<string, unknown> {
  const src = row as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const f of FIELDS[table]) out[snake(f)] = src[f] ?? null;
  return out;
}

/** Local row for a server row: drops `user_id` / `synced_at`, timestamps back to `toISOString()` form. */
export function fromRow(table: TableName, row: Record<string, unknown>): LocalRow {
  const out: Record<string, unknown> = {};
  for (const f of FIELDS[table]) {
    const v = row[snake(f)];
    out[f] = TIMESTAMPS.has(f) && v != null ? new Date(v as string).toISOString() : (v ?? null);
  }
  return out as unknown as LocalRow;
}
