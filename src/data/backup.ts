/** Export and all-or-nothing restore. Validation finishes before anything is written. */
import {
  db as defaultDb, HELD_PREFIX, RESTORE_GEN_KEY, restoreGeneration, type AlmanacDB, type OutboxItem, type TableName,
} from './db';
import { notifyWrites } from './repo';
import { PLAN_KINDS, validatePlanData } from './plans';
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

const TABLES: TableName[] = ['entries', 'habits', 'habitSchedules', 'plans'];
/** Backups written before v0.3 (format 1) have no `plans`: they restore as an empty table. */
const OPTIONAL_TABLES: TableName[] = ['plans'];
const FORMAT = 2;
const ENTRY_TYPES = ['habit_check', 'moment', 'commitment', 'milestone', 'trip', 'note', 'review'];
const HABIT_KINDS = ['done', 'count', 'minutes', 'streak'];
const RULE_TYPES = ['daily', 'weekdays', 'perWeek', 'none'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMPS = ['createdAt', 'updatedAt', 'deletedAt', 'archivedAt'];

type Row = Record<string, unknown>;
const isObj = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isStrOrNull = (v: unknown): boolean => v === null || isStr(v);
const isNumOrNull = (v: unknown): boolean => v === null || (typeof v === 'number' && Number.isFinite(v));
const isFiniteNum = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v);
const isStrArr = (v: unknown): boolean => Array.isArray(v) && v.every(isStr);

/** A real calendar date `YYYY-MM-DD` from year 1 on (the server refuses 2027-02-30 and year 0). */
function isDay(v: unknown): boolean {
  if (!isStr(v) || !DAY.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const date = new Date(0);
  date.setUTCFullYear(y, m - 1, d);
  return y >= 1 && date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** A parseable instant in years 1–9999, which `toISOString()` writes as `YYYY-…Z`. */
function isInstant(v: unknown): boolean {
  if (!isStr(v)) return false;
  const t = Date.parse(v);
  if (Number.isNaN(t)) return false;
  const iso = new Date(t).toISOString();
  return /^\d{4}-/.test(iso) && !iso.startsWith('0000');
}
const isInstantOrNull = (v: unknown): boolean => v === null || isInstant(v);

/** Postgres text and jsonb cannot hold U+0000, so a row carrying it could never sync. */
function hasNul(v: unknown): boolean {
  if (typeof v === 'string') return v.includes('\u0000');
  if (Array.isArray(v)) return v.some(hasNul);
  if (isObj(v)) return Object.entries(v).some(([k, x]) => k.includes('\u0000') || hasNul(x));
  return false;
}

function validPlace(p: unknown): boolean {
  return isObj(p) && isStr(p.name) && isStr(p.country) && isFiniteNum(p.lat) && isFiniteNum(p.lng)
    && (p.city === undefined || p.city === null || isStr(p.city)); // rows from before v0.3 have no city
}

function validEntry(r: Row): boolean {
  return isStr(r.id) && r.id !== '' && isStr(r.type) && ENTRY_TYPES.includes(r.type) && isDay(r.day)
    && isStr(r.tz) && isStr(r.text)
    && isStrArr(r.tags) && isStrArr(r.people) && isStrArr(r.photoIds) && isStrArr(r.goalIds)
    && isInstant(r.createdAt) && isInstant(r.updatedAt) && isInstantOrNull(r.deletedAt)
    && isStrOrNull(r.time) && isStrOrNull(r.habitId) && isNumOrNull(r.value)
    && isObj(r.extra) && (r.place === null || validPlace(r.place));
}

function validHabit(r: Row): boolean {
  return isStr(r.id) && r.id !== '' && isStr(r.name) && isStr(r.icon) && isStr(r.kind) && HABIT_KINDS.includes(r.kind)
    && typeof r.sort === 'number' && Number.isFinite(r.sort)
    && isInstant(r.createdAt) && isInstant(r.updatedAt) && isInstantOrNull(r.deletedAt) && isInstantOrNull(r.archivedAt)
    && isNumOrNull(r.target) && isStrOrNull(r.unit) && isStrOrNull(r.color);
}

const isWholeIn = (v: unknown, min: number, max: number): boolean =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

/** A rule `isScheduled` and Today can read: weekdays need `days` (0–6), perWeek needs `times` (1–7). */
function validRule(rule: unknown): boolean {
  if (!isObj(rule) || !isStr(rule.type) || !RULE_TYPES.includes(rule.type)) return false;
  if (rule.type === 'weekdays') return Array.isArray(rule.days) && rule.days.every((d) => isWholeIn(d, 0, 6));
  if (rule.type === 'perWeek') return isWholeIn(rule.times, 1, 7)
    && (rule.minimum === undefined || isWholeIn(rule.minimum, 1, Number(rule.times)))
    && (rule.goalId === undefined || isStr(rule.goalId))
    && (rule.note === undefined || isStr(rule.note));
  return true;
}

function validSchedule(r: Row): boolean {
  return isStr(r.id) && r.id !== '' && isStr(r.habitId) && isDay(r.effectiveFrom) && validRule(r.rule)
    && isInstant(r.createdAt) && isInstant(r.updatedAt) && isInstantOrNull(r.deletedAt);
}

function validPlan(r: Row): boolean {
  if (!isStr(r.id) || r.id === '' || !isStr(r.kind) || !PLAN_KINDS.includes(r.kind as never)
    || !isStr(r.title) || !isFiniteNum(r.sort)
    || !isInstant(r.createdAt) || !isInstant(r.updatedAt) || !isInstantOrNull(r.deletedAt) || !isInstantOrNull(r.archivedAt)) return false;
  try { validatePlanData(r.kind as never, r.data); return true; } catch { return false; }
}

const VALIDATORS: Record<TableName, (r: Row) => boolean> = {
  entries: validEntry, habits: validHabit, habitSchedules: validSchedule, plans: validPlan,
};

export async function exportBackup(database: AlmanacDB = defaultDb): Promise<Blob> {
  const [entries, habits, habitSchedules, plans] = await Promise.all([
    database.entries.toArray(), database.habits.toArray(), database.habitSchedules.toArray(), database.plans.toArray(),
  ]);
  const payload = {
    app: 'almanac', format: FORMAT, exportedAt: new Date().toISOString(), appVersion: APP_VERSION,
    tables: { entries, habits, habitSchedules, plans },
  };
  return new Blob([JSON.stringify(payload)], { type: 'application/json' });
}

function parse(text: string): Record<TableName, Row[]> {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new BackupError('not-json'); }
  if (!isObj(data) || data.app !== 'almanac') throw new BackupError('not-almanac');
  if (typeof data.format !== 'number' || data.format > FORMAT) throw new BackupError('newer-format');
  if (data.format !== 1 && data.format !== FORMAT) throw new BackupError('not-almanac');
  if (!isObj(data.tables)) throw new BackupError('invalid-row');
  const out = {} as Record<TableName, Row[]>;
  for (const t of TABLES) {
    // Only a format 1 file (from before plans) may leave them out.
    const rows = data.tables[t] === undefined && data.format === 1 && OPTIONAL_TABLES.includes(t) ? [] : data.tables[t];
    if (!Array.isArray(rows)) throw new BackupError('invalid-row');
    const ids = new Set<string>();
    for (const r of rows) {
      if (!isObj(r) || !VALIDATORS[t](r) || hasNul(r) || ids.has(r.id as string)) throw new BackupError('invalid-row');
      ids.add(r.id as string);
    }
    out[t] = (rows as Row[]).map(normalise);
  }
  return out;
}

/** Timestamps in the app's own `toISOString()` form, which sync and `stamp()` compare as strings. */
function normalise(r: Row): Row {
  const out = { ...r };
  for (const f of TIMESTAMPS) if (isStr(out[f])) out[f] = new Date(out[f] as string).toISOString();
  return out;
}

export async function restoreBackup(
  source: Blob | string, database: AlmanacDB = defaultDb,
): Promise<{ counts: Record<TableName, number> }> {
  const text = typeof source === 'string' ? source : await source.text();
  const tables = parse(text);
  const at = new Date().toISOString();
  const stores = [database.entries, database.habits, database.habitSchedules, database.plans, database.outbox, database.meta];
  await database.transaction('rw', stores, async () => {
    // Pending items describe rows that are about to be replaced; every restored row is queued afresh below.
    await database.outbox.clear();
    // The sync position described the replaced rows: forget it, so the next sync pulls everything and
    // last-writer-wins brings back whatever changed elsewhere after this backup was made.
    await database.meta.where('key').startsWith('cursor:').delete();
    await database.meta.where('key').startsWith(HELD_PREFIX).delete();
    await database.meta.delete('lastSyncedAt');
    // A sync already running fetched data for the rows replaced here: this tells it to drop that.
    await database.meta.put({ key: RESTORE_GEN_KEY, value: (await restoreGeneration(database)) + 1 });
    for (const t of TABLES) {
      await database[t].clear();
      await (database[t] as unknown as { bulkPut(rows: Row[]): Promise<unknown> }).bulkPut(tables[t]);
    }
    const items: OutboxItem[] = TABLES.flatMap((t) => tables[t].map((r) => ({ table: t, rowId: r.id as string, queuedAt: at })));
    await database.outbox.bulkAdd(items);
  });
  notifyWrites();
  return {
    counts: {
      entries: tables.entries.length, habits: tables.habits.length,
      habitSchedules: tables.habitSchedules.length, plans: tables.plans.length,
    },
  };
}
