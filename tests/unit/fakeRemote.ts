/**
 * In-memory stand-in for the Supabase tables, mirroring supabase/migrations/20261220000000_init.sql and 20261220170000_plans_and_streaks.sql:
 * - push = upsert on id; an update whose updated_at is strictly older than the stored one is skipped
 *   silently (ties are accepted), exactly like the almanac_lww() trigger;
 * - every insert and accepted update gets a fresh, strictly increasing synced_at (microseconds);
 * - pull = rows with synced_at > since, ordered by synced_at then id, limited;
 * - rows come back the way PostgREST prints them: timestamps as `+00:00` with trailing zeros trimmed,
 *   plus user_id and synced_at.
 * It also rejects what PostgREST would reject: unknown columns, and user_id / synced_at sent by the client.
 *
 * Storage mirrors supabase/migrations/20261220120000_photos_storage.sql: one private bucket as a map of
 * path -> bytes; an upload replaces what is there (upsert); the signed-in user reads and writes only under
 * their own first folder (`<uid>/...`), and anything else reads as missing.
 */
import type { TableName } from '../../src/data/db';
import { RemoteError, toRemoteError, type Remote } from '../../src/sync/remote';

type Row = Record<string, unknown>;
interface Stored { row: Row; synced: number; visible: boolean }

const COLUMNS: Record<TableName, string[]> = {
  entries: ['id', 'type', 'day', 'time', 'tz', 'text', 'tags', 'people', 'place', 'photo_ids', 'goal_ids',
    'habit_id', 'value', 'extra', 'created_at', 'updated_at', 'deleted_at'],
  habits: ['id', 'name', 'icon', 'color', 'kind', 'target', 'unit', 'sort', 'archived_at', 'created_at',
    'updated_at', 'deleted_at'],
  habitSchedules: ['id', 'habit_id', 'effective_from', 'rule', 'created_at', 'updated_at', 'deleted_at'],
  plans: ['id', 'kind', 'title', 'data', 'sort', 'archived_at', 'created_at', 'updated_at', 'deleted_at'],
};
const TIMESTAMPS = new Set(['created_at', 'updated_at', 'deleted_at', 'archived_at']);
export const USER_ID = '00000000-0000-4000-8000-000000000001';

/** Microseconds since the epoch for any ISO / Postgres timestamp string. */
export function micros(ts: string): number {
  const m = /^(.*T\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})$/.exec(ts);
  if (!m) throw new Error(`FakeRemote: bad timestamp ${ts}`);
  return Date.parse(m[1] + m[3]) * 1000 + Number((m[2] ?? '').padEnd(6, '0').slice(0, 6));
}

/** Postgres/PostgREST output: `2027-01-01T01:00:00.12+00:00` (fraction trimmed, none if zero). */
export function pgTimestamp(us: number): string {
  const ms = Math.floor(us / 1000);
  const base = new Date(ms).toISOString().slice(0, 19);
  const frac = String(us % 1_000_000).padStart(6, '0').replace(/0+$/, '');
  return `${base}${frac ? '.' + frac : ''}+00:00`;
}

export class FakeRemote implements Remote {
  private tables: Record<TableName, Map<string, Stored>> = { entries: new Map(), habits: new Map(), habitSchedules: new Map(), plans: new Map() };
  private clock = micros('2027-01-01T00:00:00Z');
  private gate: Promise<void> | null = null;
  private hidden = false;
  /** Every pull's arguments, in order. */
  pulls: { table: TableName; since: string | null; limit: number }[] = [];
  /** Number of push calls (one per chunk). */
  pushCalls = 0;
  /** Thrown by the next push (or pull) once, then cleared. */
  failNextPush: unknown = null;
  failNextPull: unknown = null;
  /** Rows matching this are refused like a CHECK violation: the whole upsert fails with HTTP 400 / 23514. */
  rejectRow: ((table: TableName, row: Row) => boolean) | null = null;
  private frozen = false;
  private frozenStarted = false;
  /** Every call in order: `push:<table>`, `pull:<table>`, `upload:<path>`, `download:<path>`. */
  log: string[] = [];
  /** The signed-in user's id (the first folder of every photo path); null as if signed out. */
  uid: string | null = 'u1';
  /** Stored photo objects by path. */
  objects = new Map<string, ArrayBuffer>();
  /**
   * Uploads to a path matching this fail and store nothing: `true` fails like a dropped connection; an error
   * (e.g. a 413 refusal or a 503) is thrown as it is.
   */
  failUpload: ((path: string) => boolean | Error) | null = null;

  /** While frozen, every stamp after the next one reuses it: rows share one synced_at (a tie). */
  freezeClock(on: boolean): void {
    this.frozen = on;
    this.frozenStarted = false;
  }

  private tick(): number {
    if (!this.frozen || !this.frozenStarted) this.clock += 7; // odd step so fractions vary and get trimmed
    if (this.frozen) this.frozenStarted = true;
    return this.clock;
  }

  /** Moves the server clock forward, e.g. past the pull look-back. */
  advanceClock(ms: number): void {
    this.clock += ms * 1000;
  }

  /** Holds the next push open until the returned function is called. */
  blockNextPush(): () => void {
    let release!: () => void;
    this.gate = new Promise<void>((r) => { release = r; });
    return release;
  }

  /**
   * Rows written by the next push are stamped now but stay invisible to pulls until the returned
   * function is called, like a transaction that commits after a later-stamped one is already visible.
   */
  hideNextPush(): () => void {
    this.hidden = true;
    return () => {
      for (const t of Object.values(this.tables)) for (const s of t.values()) s.visible = true;
    };
  }

  async push(table: TableName, rows: Row[]): Promise<void> {
    const gate = this.gate;
    this.gate = null;
    if (gate) await gate;
    this.pushCalls++;
    this.log.push(`push:${table}`);
    if (this.failNextPush) { const e = this.failNextPush; this.failNextPush = null; throw e; }
    const hide = this.hidden;
    this.hidden = false;
    const ids = new Set<string>();
    for (const row of rows) {
      for (const k of Object.keys(row)) {
        if (!COLUMNS[table].includes(k)) throw new Error(`FakeRemote: column ${k} does not exist on ${table}`);
      }
      for (const k of COLUMNS[table]) {
        if (row[k] === undefined) throw new Error(`FakeRemote: ${table}.${k} missing`);
      }
      const id = row.id as string;
      if (ids.has(id)) throw new Error('ON CONFLICT DO UPDATE command cannot affect row a second time');
      ids.add(id);
    }
    if (this.rejectRow && rows.some((r) => this.rejectRow!(table, r))) {
      // One bad row fails the whole statement; nothing in the batch is stored.
      throw toRemoteError({ code: '23514', message: `new row for relation "${table}" violates check constraint` }, 400);
    }
    for (const row of rows) {
      const map = this.tables[table];
      const prev = map.get(row.id as string);
      if (prev && Date.parse(row.updated_at as string) < Date.parse(prev.row.updated_at as string)) continue;
      map.set(row.id as string, { row: structuredClone(row), synced: this.tick(), visible: !hide });
    }
  }

  async pull(table: TableName, since: string | null, limit: number): Promise<Row[]> {
    this.pulls.push({ table, since, limit });
    this.log.push(`pull:${table}`);
    if (this.failNextPull) { const e = this.failNextPull; this.failNextPull = null; throw e; }
    const floor = since === null ? -Infinity : micros(since);
    return [...this.tables[table].values()]
      .filter((s) => s.visible && s.synced > floor)
      .sort((a, b) => a.synced - b.synced || String(a.row.id).localeCompare(String(b.row.id)))
      .slice(0, limit)
      .map((s) => this.out(s));
  }

  private out(s: Stored): Row {
    const row: Row = structuredClone(s.row);
    for (const k of TIMESTAMPS) {
      if (typeof row[k] === 'string') row[k] = pgTimestamp(micros(row[k] as string));
    }
    return { ...row, user_id: USER_ID, synced_at: pgTimestamp(s.synced) };
  }

  async userId(): Promise<string | null> {
    return this.uid;
  }

  private ownPath(path: string): boolean {
    return this.uid !== null && path.split('/')[0] === this.uid;
  }

  async uploadPhoto(path: string, bytes: ArrayBuffer): Promise<void> {
    this.log.push(`upload:${path}`);
    const failure = this.failUpload?.(path);
    if (failure instanceof Error) throw failure;
    if (failure) throw new RemoteError('TypeError: Load failed', false);
    if (!this.ownPath(path)) {
      throw toRemoteError({ code: '42501', message: 'new row violates row-level security policy' }, 403);
    }
    this.objects.set(path, bytes.slice(0));
  }

  async downloadPhoto(path: string): Promise<ArrayBuffer | null> {
    this.log.push(`download:${path}`);
    const bytes = this.ownPath(path) ? this.objects.get(path) : undefined;
    return bytes ? bytes.slice(0) : null;
  }

  /** Server rows of a table as the server would return them, in synced_at order. */
  rows(table: TableName): Row[] {
    return [...this.tables[table].values()].sort((a, b) => a.synced - b.synced).map((s) => this.out(s));
  }
}
