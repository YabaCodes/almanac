/** Export and all-or-nothing restore. Validation finishes before anything is written. */
import { db as defaultDb, type AlmanacDB, type OutboxItem, type TableName } from './db';
import { notifyWrites } from './repo';
import { APP_VERSION } from '../version';

export type BackupReason = 'not-json' | 'not-almanac' | 'newer-format' | 'invalid-row';

export class BackupError extends Error {
  reason: BackupReason;
  constructor(reason: BackupReason) {
    super(reason);
    this.name = 'BackupError';
    this.reason = reason;
  }
}

const TABLES: TableName[] = ['entries', 'habits', 'habitSchedules'];
const ENTRY_TYPES = ['habit_check', 'moment', 'commitment', 'milestone', 'trip', 'note', 'review'];
const RULE_TYPES = ['daily', 'weekdays', 'perWeek', 'none'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

type Row = Record<string, unknown>;
const isObj = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isStrOrNull = (v: unknown): boolean => v === null || isStr(v);
const isNumOrNull = (v: unknown): boolean => v === null || (typeof v === 'number' && Number.isFinite(v));
const isStrArr = (v: unknown): boolean => Array.isArray(v) && v.every(isStr);
const isDay = (v: unknown): boolean => isStr(v) && DAY.test(v);

function validEntry(r: Row): boolean {
  return isStr(r.id) && r.id !== '' && isStr(r.type) && ENTRY_TYPES.includes(r.type) && isDay(r.day)
    && isStr(r.tz) && isStr(r.text)
    && isStrArr(r.tags) && isStrArr(r.people) && isStrArr(r.photoIds) && isStrArr(r.goalIds)
    && isStr(r.createdAt) && isStr(r.updatedAt) && isStrOrNull(r.deletedAt)
    && isStrOrNull(r.time) && isStrOrNull(r.habitId) && isNumOrNull(r.value)
    && isObj(r.extra) && (r.place === null || isObj(r.place));
}

function validHabit(r: Row): boolean {
  return isStr(r.id) && r.id !== '' && isStr(r.name) && isStr(r.icon) && isStr(r.kind)
    && typeof r.sort === 'number' && Number.isFinite(r.sort)
    && isStr(r.createdAt) && isStr(r.updatedAt) && isStrOrNull(r.deletedAt) && isStrOrNull(r.archivedAt)
    && isNumOrNull(r.target) && isStrOrNull(r.unit) && isStrOrNull(r.color);
}

function validSchedule(r: Row): boolean {
  return isStr(r.id) && r.id !== '' && isStr(r.habitId) && isDay(r.effectiveFrom)
    && isObj(r.rule) && isStr(r.rule.type) && RULE_TYPES.includes(r.rule.type)
    && isStr(r.createdAt) && isStr(r.updatedAt) && isStrOrNull(r.deletedAt);
}

const VALIDATORS: Record<TableName, (r: Row) => boolean> = {
  entries: validEntry, habits: validHabit, habitSchedules: validSchedule,
};

export async function exportBackup(database: AlmanacDB = defaultDb): Promise<Blob> {
  const [entries, habits, habitSchedules] = await Promise.all([
    database.entries.toArray(), database.habits.toArray(), database.habitSchedules.toArray(),
  ]);
  const payload = {
    app: 'almanac', format: 1, exportedAt: new Date().toISOString(), appVersion: APP_VERSION,
    tables: { entries, habits, habitSchedules },
  };
  return new Blob([JSON.stringify(payload)], { type: 'application/json' });
}

function parse(text: string): Record<TableName, Row[]> {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new BackupError('not-json'); }
  if (!isObj(data) || data.app !== 'almanac') throw new BackupError('not-almanac');
  if (typeof data.format !== 'number' || data.format > 1) throw new BackupError('newer-format');
  if (data.format !== 1) throw new BackupError('not-almanac');
  if (!isObj(data.tables)) throw new BackupError('invalid-row');
  const out = {} as Record<TableName, Row[]>;
  for (const t of TABLES) {
    const rows = data.tables[t];
    if (!Array.isArray(rows)) throw new BackupError('invalid-row');
    const ids = new Set<string>();
    for (const r of rows) {
      if (!isObj(r) || !VALIDATORS[t](r) || ids.has(r.id as string)) throw new BackupError('invalid-row');
      ids.add(r.id as string);
    }
    out[t] = rows as Row[];
  }
  return out;
}

export async function restoreBackup(
  source: Blob | string, database: AlmanacDB = defaultDb,
): Promise<{ counts: Record<TableName, number> }> {
  const text = typeof source === 'string' ? source : await source.text();
  const tables = parse(text);
  const at = new Date().toISOString();
  await database.transaction('rw', [database.entries, database.habits, database.habitSchedules, database.outbox], async () => {
    // Pending items describe rows that are about to be replaced; every restored row is queued afresh below.
    await database.outbox.clear();
    for (const t of TABLES) {
      await database[t].clear();
      await (database[t] as unknown as { bulkPut(rows: Row[]): Promise<unknown> }).bulkPut(tables[t]);
    }
    const items: OutboxItem[] = TABLES.flatMap((t) => tables[t].map((r) => ({ table: t, rowId: r.id as string, queuedAt: at })));
    await database.outbox.bulkAdd(items);
  });
  notifyWrites();
  return { counts: { entries: tables.entries.length, habits: tables.habits.length, habitSchedules: tables.habitSchedules.length } };
}
