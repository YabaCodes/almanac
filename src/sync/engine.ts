/**
 * Sync engine and account. Loaded only through `loadSync()` (src/sync/index.ts), after first render,
 * so supabase-js never weighs on the launch.
 *
 * - push: every local write queued an outbox item in its own transaction; a push sends the current
 *   rows for the items queued so far and deletes only those items, so a write made meanwhile stays queued.
 * - pull: per table, rows whose `synced_at` is after the saved cursor minus a five-minute look-back
 *   (a row can commit after a later-stamped one is already visible); applied when newer or equal
 *   (`updatedAt`), without outbox items and without notifying write listeners.
 * - The server trigger applies the same last-writer-wins rule, so every device converges.
 * - photos: last in each run, after the rows went up and came down, waiting photo files are uploaded
 *   (src/sync/photos.ts), a few per run; a photo that fails waits for the next run and never fails this one.
 *   Photos this device lacks are downloaded on demand.
 */
import {
  createClient, isAuthError, isAuthRetryableFetchError, isAuthWeakPasswordError,
  type AuthError, type Session, type SupabaseClient,
} from '@supabase/supabase-js';
import { db as defaultDb, HELD_PREFIX, PHOTO_HELD_PREFIX, restoreGeneration, type AlmanacDB, type TableName } from '../data/db';
import { healDuplicateCheckins, healDuplicateChecks, subscribeWrites } from '../data/repo';
import type { Entry } from '../domain/types';
import { fromRow, SYNC_TABLES, toRow, type LocalRow } from './mapping';
import { fetchPhoto, pushPhotos, type PhotoVariant } from './photos';
import { isAccountRefusal, isRowRejection, RemoteError, SupabaseRemote, timeoutFetch, type Remote } from './remote';

const PUSH_CHUNK = 200;
const PAGE_SIZE = 500;
const LOOKBACK_MS = 5 * 60_000;
const DEBOUNCE_MS = 2_000;
const RETRY_MS = 60_000;
const STORAGE_KEY = 'almanac-auth';
const CURSOR_KEYS = SYNC_TABLES.map((t) => `cursor:${t}`);

const RETRY_MESSAGE = "Couldn't sync. Will retry.";
const REFUSED_MESSAGE = "The server refused this account's changes. Sign out and in again.";
const OFFLINE_MESSAGE = "You're offline. Connect and try again.";

// ---------- timestamps ----------

/**
 * Microseconds since the epoch for a server timestamp (`2027-01-01T01:00:00.123456+00:00`) or an ISO
 * string. `Date` keeps only milliseconds, so cursors are compared with this instead. NaN if unreadable.
 */
export function toMicros(ts: string): number {
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}(?::?\d{2})?)$/.exec(ts);
  if (!m) return NaN;
  const digits = m[4].slice(1).replace(':', ''); // '+08' / '+0800' / '+08:00' → '08' / '0800'
  const zone = m[4] === 'Z' ? 'Z' : `${m[4][0]}${digits.slice(0, 2)}:${digits.slice(2, 4) || '00'}`;
  const ms = Date.parse(`${m[1]}T${m[2]}${zone}`);
  return ms * 1000 + Number((m[3] ?? '').padEnd(6, '0').slice(0, 6));
}

/** The pull's lower bound: the cursor minus the look-back, as an ISO string. */
function lookback(cursor: string): string {
  return new Date(Math.floor(toMicros(cursor) / 1000) - LOOKBACK_MS).toISOString();
}

/** A backup was restored while this sync ran: what it fetched or sent describes rows that are gone. */
export class RestoredDuringSync extends Error {
  constructor() {
    super('A backup was restored during this sync');
    this.name = 'RestoredDuringSync';
  }
}

/** Throws if a restore committed since `gen` was read. Call inside the transaction that would write. */
async function assertNotRestored(database: AlmanacDB, gen: number): Promise<void> {
  if ((await restoreGeneration(database)) !== gen) throw new RestoredDuringSync();
}

async function readCursor(database: AlmanacDB, key: string): Promise<string | null> {
  const v = (await database.meta.get(key))?.value;
  return typeof v === 'string' && !Number.isNaN(toMicros(v)) ? v : null;
}

// ---------- push ----------

/** A row the server refused: its outbox items up to `seq` stay queued but are not sent again. */
interface Held { seq: number; code: string }
const heldKey = (table: TableName, id: string) => `${HELD_PREFIX}${table}:${id}`;

/**
 * Sends one chunk. If the server refuses the rows themselves, retries them one at a time so a single
 * bad row cannot block the rest. Network, server and session failures still throw (whole outbox kept).
 */
async function pushChunk(
  remote: Pick<Remote, 'push'>, table: TableName, rows: LocalRow[],
): Promise<{ accepted: LocalRow[]; refused: [LocalRow, string][] }> {
  const code = (e: RemoteError) => e.code || String(e.status ?? '');
  try {
    await remote.push(table, rows.map((r) => toRow(table, r)));
    return { accepted: rows, refused: [] };
  } catch (err) {
    if (!isRowRejection(err)) throw err;
    if (rows.length === 1) return { accepted: [], refused: [[rows[0], code(err)]] };
  }
  const accepted: LocalRow[] = [];
  const refused: [LocalRow, string][] = [];
  for (const row of rows) {
    try {
      await remote.push(table, [toRow(table, row)]);
      accepted.push(row);
    } catch (err) {
      if (!isRowRejection(err)) throw err;
      refused.push([row, code(err)]);
    }
  }
  return { accepted, refused };
}

/**
 * Pushes the current rows for every queued item, in chunks of 200, then deletes those items.
 * A row the server refuses is held (`sync-held:<table>:<id>`): its items stay, and it is not sent
 * again until a later local edit queues a newer item; once accepted, the hold is cleared.
 */
export async function pushOutbox(database: AlmanacDB, remote: Pick<Remote, 'push'>): Promise<number> {
  const gen = await restoreGeneration(database);
  const last = await database.outbox.orderBy('seq').last();
  if (last?.seq === undefined) return 0;
  const maxSeq = last.seq;
  const items = await database.outbox.where('seq').belowOrEqual(maxSeq).toArray();
  const holds = new Map((await database.meta.where('key').startsWith(HELD_PREFIX).toArray())
    .map((m) => [m.key, m.value as Held]));
  const latest = new Map<TableName, Map<string, number>>(SYNC_TABLES.map((t) => [t, new Map<string, number>()]));
  for (const item of items) {
    const seqs = latest.get(item.table);
    if (seqs) seqs.set(item.rowId, Math.max(seqs.get(item.rowId) ?? 0, item.seq!));
  }

  const keep = new Set<string>(); // held keys whose items stay queued
  const release: string[] = [];
  const hold: { key: string; value: Held }[] = [];
  let pushed = 0;
  for (const table of SYNC_TABLES) {
    const wanted: string[] = [];
    for (const [id, seq] of latest.get(table)!) {
      const h = holds.get(heldKey(table, id));
      if (h && seq <= h.seq) keep.add(heldKey(table, id)); // refused before, unchanged since
      else wanted.push(id);
    }
    if (wanted.length === 0) continue;
    const rows = (await database.table<LocalRow, string>(table).bulkGet(wanted))
      .filter((r): r is LocalRow => r !== undefined);
    for (let i = 0; i < rows.length; i += PUSH_CHUNK) {
      const { accepted, refused } = await pushChunk(remote, table, rows.slice(i, i + PUSH_CHUNK));
      pushed += accepted.length;
      for (const r of accepted) if (holds.has(heldKey(table, r.id))) release.push(heldKey(table, r.id));
      for (const [r, code] of refused) {
        keep.add(heldKey(table, r.id));
        hold.push({ key: heldKey(table, r.id), value: { seq: latest.get(table)!.get(r.id)!, code } });
      }
    }
  }
  // Only what this push covered: items queued while it ran have larger seq numbers and stay.
  await database.transaction('rw', [database.outbox, database.meta], async () => {
    // A restore meanwhile replaced the outbox: keep what it queued and record no holds for old rows.
    await assertNotRestored(database, gen);
    const done = items.filter((i) => !keep.has(heldKey(i.table, i.rowId))).map((i) => i.seq!);
    await database.outbox.bulkDelete(done);
    await database.meta.bulkDelete(release);
    await database.meta.bulkPut(hold);
  });
  return pushed;
}

// ---------- pull ----------

function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  const keys = Object.keys(ra);
  return keys.length === Object.keys(rb).length && keys.every((k) => sameValue(ra[k], rb[k]));
}

/** True when the local row already holds every field of the server row. */
function alreadyHas(local: LocalRow, remote: LocalRow): boolean {
  const l = local as unknown as Record<string, unknown>;
  return Object.entries(remote).every(([k, v]) => sameValue(v, l[k]));
}

/**
 * Applies one page in one transaction and moves the cursor forward. Returns the rows written.
 * If a restore committed since `gen` was read, nothing is applied and no cursor is written.
 */
async function applyPage(
  database: AlmanacDB, table: TableName, rows: Record<string, unknown>[], gen: number,
): Promise<number> {
  const lastSeen = rows[rows.length - 1].synced_at;
  if (typeof lastSeen !== 'string' || Number.isNaN(toMicros(lastSeen))) {
    throw new Error(`Server row in ${table} has no readable synced_at`);
  }
  const incoming = rows.map((r) => fromRow(table, r));
  const store = database.table<LocalRow, string>(table);
  const key = `cursor:${table}`;
  return database.transaction('rw', [store, database.outbox, database.meta], async () => {
    await assertNotRestored(database, gen);
    const locals = await store.bulkGet(incoming.map((r) => r.id));
    // Newer or equal wins: on a tie the server's version is the one every device converges on.
    const changed = incoming.filter((r, i) => {
      const local = locals[i];
      return !local || (r.updatedAt >= local.updatedAt && !alreadyHas(local, r));
    });
    if (changed.length > 0) await store.bulkPut(changed);
    await releaseOvertaken(database, table, changed);
    if (table === 'entries') {
      const pairs = (changed as Entry[])
        .filter((e) => e.type === 'habit_check' && e.deletedAt === null && e.habitId !== null)
        .map((e) => [e.habitId!, e.day] as [string, string]);
      if (pairs.length > 0) await healDuplicateChecks(database, new Date(), pairs);
      const checkinDays = (changed as Entry[])
        .filter((e) => e.type === 'review' && e.deletedAt === null && e.extra?.period === 'day').map((e) => e.day);
      if (checkinDays.length > 0) await healDuplicateCheckins(database, new Date(), checkinDays);
    }
    const saved = await readCursor(database, key);
    if (saved === null || toMicros(lastSeen) > toMicros(saved)) await database.meta.put({ key, value: lastSeen });
    return changed.length;
  });
}

/**
 * A refused local change that a newer server version has now replaced is moot: drop its hold and
 * its held outbox items (newer edits, with larger seq numbers, stay queued).
 */
async function releaseOvertaken(database: AlmanacDB, table: TableName, applied: LocalRow[]): Promise<void> {
  if (applied.length === 0) return;
  const keys = applied.map((r) => heldKey(table, r.id));
  const found = await database.meta.bulkGet(keys);
  for (let i = 0; i < applied.length; i++) {
    const h = found[i]?.value as Held | undefined;
    if (!h) continue;
    await database.outbox.where('rowId').equals(applied[i].id)
      .filter((o) => o.table === table && o.seq! <= h.seq).delete();
    await database.meta.delete(keys[i]);
  }
}

/**
 * Where the next page starts: just before the last `synced_at` of a full page, so rows that share
 * that `synced_at` but didn't fit are not skipped (the rows seen twice are no-ops).
 */
function nextSince(rows: Record<string, unknown>[]): string {
  const last = rows[rows.length - 1].synced_at as string;
  const lastUs = toMicros(last);
  for (let i = rows.length - 2; i >= 0; i--) {
    const s = rows[i].synced_at as string;
    if (toMicros(s) < lastUs) return s;
  }
  return last;
}

/** Pulls every table from its cursor, page by page. Returns how many local rows changed. */
export async function pullAll(database: AlmanacDB, remote: Pick<Remote, 'pull'>, pageSize = PAGE_SIZE): Promise<number> {
  const gen = await restoreGeneration(database);
  let applied = 0;
  for (const table of SYNC_TABLES) {
    const saved = await readCursor(database, `cursor:${table}`);
    let since = saved === null ? null : lookback(saved);
    for (;;) {
      const rows = await remote.pull(table, since, pageSize);
      if (rows.length === 0) break;
      applied += await applyPage(database, table, rows, gen);
      if (rows.length < pageSize) break;
      since = nextSince(rows);
    }
  }
  return applied;
}

/** Forgets how far each table was pulled, so the next pull starts from the beginning. */
export async function resetCursors(database: AlmanacDB): Promise<void> {
  await database.meta.bulkDelete(CURSOR_KEYS);
}

/** Forgets which rows and photos the server refused, so the next push sends them again. */
async function clearHolds(database: AlmanacDB): Promise<void> {
  await database.meta.where('key').startsWith(HELD_PREFIX).delete();
  await database.meta.where('key').startsWith(PHOTO_HELD_PREFIX).delete();
}

// ---------- client and dependencies ----------

let client: SupabaseClient | null | undefined;
let realRemote: Remote | null = null;

export function getClient(): SupabaseClient | null {
  if (client === undefined) {
    const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined;
    client = url && key
      ? createClient(url, key, {
          auth: { storageKey: STORAGE_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
          global: { fetch: timeoutFetch() }, // a request that never answers becomes a run error, not a hang
        })
      : null;
    if (client) {
      realRemote = new SupabaseRemote(client);
      client.auth.onAuthStateChange((event) => {
        // Never await auth calls inside this callback (supabase-js holds a lock); defer instead.
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
          setTimeout(() => { void refreshAccount(); }, 0);
        }
      });
    }
  }
  return client;
}

async function clientHasSession(c: SupabaseClient): Promise<boolean> {
  const { data, error } = await c.auth.getSession();
  if (data.session) return true;
  // A refresh that failed for network reasons is not a sign-out.
  if (error && isAuthRetryableFetchError(error)) throw new RemoteError(error.message, false);
  return false;
}

export interface SyncDeps { database: AlmanacDB; remote: Remote | null; hasSession(): Promise<boolean> }
let override: Partial<SyncDeps> | null = null;

/** Tests only: replace the database, the server or the session check. `null` restores the real ones. */
export function useDepsForTests(deps: Partial<SyncDeps> | null): void {
  override = deps;
}

function deps(): SyncDeps {
  const c = getClient();
  return {
    database: defaultDb,
    remote: realRemote,
    hasSession: c ? () => clientHasSession(c) : async () => false,
    ...override,
  };
}

/** False in builds made without VITE_SUPABASE_URL / VITE_SUPABASE_KEY: the app then stays fully offline. */
export function isConfigured(): boolean {
  return deps().remote !== null;
}

const online = () => typeof navigator === 'undefined' || navigator.onLine !== false;

// ---------- state for the Account card ----------

export type SyncPhase = 'idle' | 'syncing' | 'error';
export interface SyncState {
  phase: SyncPhase;
  /** Plain words for the last failure, if the last run failed. */
  message: string | null;
  email: string | null;
  /** False until the account has been looked up once. */
  accountChecked: boolean;
}

let state: SyncState = { phase: 'idle', message: null, email: null, accountChecked: false };
const stateListeners = new Set<() => void>();

function setState(patch: Partial<SyncState>): void {
  state = { ...state, ...patch };
  for (const l of [...stateListeners]) l();
}

export function getState(): SyncState {
  return state;
}

/** Calls `cb` whenever the sync phase or the account changes. Returns an unsubscribe function. */
export function subscribe(cb: () => void): () => void {
  stateListeners.add(cb);
  return () => { stateListeners.delete(cb); };
}

/** Looks the signed-in email up again and publishes it. */
export async function refreshAccount(): Promise<void> {
  setState({ email: await currentEmail(), accountChecked: true });
}

// ---------- running a sync ----------

export type SyncResult =
  | { pushed: number; pulled: number; at: string }
  | { skipped: 'offline' | 'signed-out' | 'busy' }
  | { error: string };

let current: Promise<SyncResult> | null = null;
let rerun = false;

async function run(full: boolean): Promise<SyncResult> {
  const d = deps();
  if (!d.remote) return { skipped: 'signed-out' };
  if (!online()) return { skipped: 'offline' };
  try {
    if (!(await d.hasSession())) {
      setState({ phase: 'idle', message: null });
      return { skipped: 'signed-out' };
    }
    setState({ phase: 'syncing' });
    if (full) {
      // "Full resync" starts over: every table from the beginning, and refused rows get another try.
      await resetCursors(d.database);
      await clearHolds(d.database);
    }
    let pushed = 0;
    let pushFailure: unknown = null;
    try {
      pushed = await pushOutbox(d.database, d.remote);
    } catch (err) {
      if (err instanceof RemoteError && err.signedOut) throw err;
      pushFailure = err; // still bring this device up to date, then report it
    }
    const pulled = await pullAll(d.database, d.remote);
    if (pushFailure) throw pushFailure;
    // Duplicate checks healed during the pull (and anything written meanwhile) go up now, not next time.
    if ((await d.database.outbox.count()) > 0) pushed += await pushOutbox(d.database, d.remote);
    // Photo files last: their entries are on the server, and slow uploads never hold back the other devices' changes.
    if (await uploadPhotos(d.database, d.remote)) rerun = true; // more than one run's worth: go on right after
    const at = new Date().toISOString();
    await d.database.meta.put({ key: 'lastSyncedAt', value: at });
    setState({ phase: 'idle', message: null });
    return { pushed, pulled, at };
  } catch (err) {
    if (err instanceof RemoteError && err.signedOut) {
      setState({ phase: 'idle', message: null });
      return { skipped: 'signed-out' };
    }
    console.warn('Almanac sync failed', err);
    const message = isAccountRefusal(err) ? REFUSED_MESSAGE : RETRY_MESSAGE;
    setState({ phase: 'error', message });
    return { error: message };
  }
}

/**
 * Uploads waiting photos. Never fails the run: a photo that didn't go up waits for the next one. True when
 * photos are still waiting only because this run reached its limit.
 */
async function uploadPhotos(database: AlmanacDB, remote: Remote): Promise<boolean> {
  try {
    return (await pushPhotos(database, remote)).more;
  } catch (err) {
    console.warn('Almanac photo upload skipped; it will retry', err);
    return false;
  }
}

async function exclusive(full: boolean): Promise<SyncResult> {
  if (current) {
    rerun = true;
    return { skipped: 'busy' };
  }
  const running = run(full);
  current = running;
  let result: SyncResult;
  try {
    result = await running;
  } finally {
    current = null;
  }
  afterRun(result);
  return result;
}

/** Push, then pull. One run at a time: a call during a run returns `{ skipped: 'busy' }`. */
export function syncNow(): Promise<SyncResult> {
  return exclusive(false);
}

/** "Full resync": forget the cursors and the held rows, and sync, as one run. */
export function fullResync(): Promise<SyncResult> {
  return exclusive(true);
}

// ---------- photos on demand ----------

const downloads = new Map<string, Promise<ArrayBuffer | null>>();

/**
 * Downloads a photo this device doesn't have and keeps it here (see `fetchPhoto`). Null when signed out,
 * offline, not on the server yet, or the download failed: the caller may ask again later. One download per
 * photo and variant at a time; callers asking meanwhile share it.
 */
export function loadPhoto(photoId: string, entryId: string, variant: PhotoVariant): Promise<ArrayBuffer | null> {
  const key = `${photoId}:${variant}`;
  let download = downloads.get(key);
  if (!download) {
    download = downloadPhoto(photoId, entryId, variant).finally(() => downloads.delete(key));
    downloads.set(key, download);
  }
  return download;
}

async function downloadPhoto(photoId: string, entryId: string, variant: PhotoVariant): Promise<ArrayBuffer | null> {
  const d = deps();
  if (!d.remote || !online()) return null;
  try {
    if (!(await d.hasSession())) return null;
    return await fetchPhoto(d.database, d.remote, photoId, entryId, variant);
  } catch (err) {
    console.warn('Almanac photo download failed', photoId, variant, err);
    return null;
  }
}

// ---------- auto-sync ----------

interface Auto { trigger(): void; stop(): void }
let auto: Auto | null = null;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let rerunTimer: ReturnType<typeof setTimeout> | undefined;

function afterRun(result: SyncResult): void {
  const again = rerun;
  rerun = false;
  if (!auto) return;
  clearTimeout(retryTimer);
  retryTimer = undefined;
  if ('error' in result) {
    // At most one timed retry a minute; triggers (online, visible, writes) may still run sooner.
    const a = auto;
    retryTimer = setTimeout(() => { if (document.visibilityState !== 'hidden') a.trigger(); }, RETRY_MS);
  } else if (again) {
    // Something asked for a sync while this one ran (a write, or a sign-in after this run found no
    // session), or photos are left past the run's limit: run once more. Only calls made during a run and
    // runs that sent or held a full batch of photos set this, so it cannot loop.
    rerunTimer = setTimeout(auto.trigger, 0);
  }
}

/** Syncs on start, when back online, when the app becomes visible, and 2 s after the last local write. */
export function startAutoSync(): void {
  if (auto || typeof window === 'undefined' || !isConfigured()) return;
  let debounce: ReturnType<typeof setTimeout> | undefined;
  const trigger = () => { void syncNow(); };
  const onVisible = () => { if (document.visibilityState === 'visible') trigger(); };
  window.addEventListener('online', trigger);
  document.addEventListener('visibilitychange', onVisible);
  const unsubscribe = subscribeWrites(() => {
    clearTimeout(debounce);
    debounce = setTimeout(trigger, DEBOUNCE_MS);
  });
  auto = {
    trigger,
    stop() {
      window.removeEventListener('online', trigger);
      document.removeEventListener('visibilitychange', onVisible);
      unsubscribe();
      clearTimeout(debounce);
    },
  };
  trigger();
}

/** Stops auto-sync and its timers (tests; a running sync finishes on its own). */
export function stopAutoSync(): void {
  auto?.stop();
  auto = null;
  clearTimeout(retryTimer);
  clearTimeout(rerunTimer);
  retryTimer = rerunTimer = undefined;
  rerun = false;
}

// ---------- account: email + password ----------

export type AuthResult = { ok: true } | { ok: false; message: string };

/** Supabase auth errors in plain words. */
export function authMessage(err: unknown): string {
  if (isAuthWeakPasswordError(err)) {
    if (err.reasons.includes('pwned')) return 'That password has appeared in a data leak. Choose another.';
    if (err.reasons.includes('characters')) return 'That password needs a mix of letters, numbers and symbols.';
    return 'That password is too short. Try a longer one.';
  }
  if (isAuthRetryableFetchError(err)) return OFFLINE_MESSAGE;
  if (!isAuthError(err)) return "Couldn't sign in. Try again.";
  switch (err.code) {
    case 'invalid_credentials': return "That email and password don't match.";
    case 'user_already_exists':
    case 'email_exists': return 'An account with this email already exists. Sign in instead.';
    case 'weak_password': return 'That password is too short. Try a longer one.';
    case 'signup_disabled': return "New accounts can't be created here. Sign in instead.";
    case 'email_address_invalid':
    case 'validation_failed': return "That email address doesn't look right.";
    case 'email_not_confirmed': return 'Confirm your email first, then sign in.';
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit': return 'Too many tries. Wait a minute and try again.';
  }
  if (err.status === 429) return 'Too many tries. Wait a minute and try again.';
  return "Couldn't sign in. Try again.";
}

async function authenticate(
  call: (c: SupabaseClient) => Promise<{ data: { session: Session | null }; error: AuthError | null }>,
  noSession: string,
): Promise<AuthResult> {
  const c = getClient();
  if (!c) return { ok: false, message: "Sync isn't set up in this build." };
  if (!online()) return { ok: false, message: OFFLINE_MESSAGE };
  try {
    const { data, error } = await call(c);
    if (error) return { ok: false, message: authMessage(error) };
    if (!data.session) return { ok: false, message: noSession };
    setState({ email: data.session.user.email ?? null, accountChecked: true, phase: 'idle', message: null });
    void syncNow();
    return { ok: true };
  } catch (err) {
    return { ok: false, message: authMessage(err) };
  }
}

export function signIn(email: string, password: string): Promise<AuthResult> {
  return authenticate((c) => c.auth.signInWithPassword({ email: email.trim(), password }), "Couldn't sign in. Try again.");
}

export function signUp(email: string, password: string): Promise<AuthResult> {
  return authenticate(
    (c) => c.auth.signUp({ email: email.trim(), password }),
    'Check your email to confirm the account, then sign in.',
  );
}

/** Signs this device out (works offline). Local data stays; the next sign-in pulls everything again. */
export async function signOut(): Promise<void> {
  const c = getClient();
  if (c) {
    try {
      await c.auth.signOut({ scope: 'local' });
    } catch (err) {
      console.warn('Almanac sign-out', err);
    }
  }
  if (current) await current; // a run in flight must not save a cursor after the reset
  const database = deps().database;
  await database.meta.bulkDelete([...CURSOR_KEYS, 'lastSyncedAt']);
  await clearHolds(database); // a refusal was for this account; the next one gets a fresh try
  setState({ email: null, accountChecked: true, phase: 'idle', message: null });
}

function storedEmail(): string | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const email = raw ? (JSON.parse(raw) as { user?: { email?: unknown } }).user?.email : null;
    return typeof email === 'string' ? email : null;
  } catch {
    return null;
  }
}

/** The signed-in email, or null. Offline with an expired token it still answers from storage. */
export async function currentEmail(): Promise<string | null> {
  const c = getClient();
  if (!c) return null;
  try {
    const { data, error } = await c.auth.getSession();
    if (data.session) return data.session.user.email ?? null;
    if (error && isAuthRetryableFetchError(error)) return storedEmail();
    return null;
  } catch {
    return storedEmail();
  }
}
