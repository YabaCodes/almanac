import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AlmanacDB } from '../../src/data/db';
import { createEntry, notifyWrites } from '../../src/data/repo';
import {
  fullResync, getState, isConfigured, startAutoSync, stopAutoSync, syncNow, useDepsForTests,
} from '../../src/sync/engine';
import { createClient } from '@supabase/supabase-js';
import { RemoteError, SupabaseRemote, timeoutFetch, toRemoteError } from '../../src/sync/remote';
import { FakeRemote } from './fakeRemote';

let database: AlmanacDB;
let remote: FakeRemote;
let signedIn: boolean;
let attempts: number;
const at = new Date('2027-01-03T06:00:00Z');

/** Lets fake-indexeddb and pending promises run (it schedules with setImmediate, which stays real). */
async function settle(turns = 40): Promise<void> {
  for (let i = 0; i < turns; i++) await new Promise((r) => setImmediate(r));
}

beforeEach(() => {
  database = new AlmanacDB('almanac-test-' + crypto.randomUUID());
  remote = new FakeRemote();
  signedIn = true;
  attempts = 0;
  useDepsForTests({ database, remote, hasSession: async () => { attempts++; return signedIn; } });
});

afterEach(() => {
  stopAutoSync();
  useDepsForTests(null);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('a build without Supabase settings is not configured and skips as signed out', async () => {
  useDepsForTests(null);
  expect(isConfigured()).toBe(false);
  expect(await syncNow()).toEqual({ skipped: 'signed-out' });
});

test('syncNow pushes, then pulls, and records when it last synced', async () => {
  await createEntry({ type: 'note', text: 'a' }, at, database);
  const result = await syncNow();
  expect(result).toMatchObject({ pushed: 1, pulled: 0 });
  expect(remote.rows('entries')).toHaveLength(1);
  const { at: when } = result as { at: string };
  expect((await database.meta.get('lastSyncedAt'))!.value).toBe(when);
  expect(getState().phase).toBe('idle');
});

test('with no session nothing is sent and the outbox is kept', async () => {
  signedIn = false;
  await createEntry({ type: 'note', text: 'a' }, at, database);
  expect(await syncNow()).toEqual({ skipped: 'signed-out' });
  expect(remote.pushCalls).toBe(0);
  expect(remote.pulls).toHaveLength(0);
  expect(await database.outbox.count()).toBe(1);
});

test('offline skips without touching the server', async () => {
  vi.stubGlobal('navigator', { onLine: false });
  await createEntry({ type: 'note', text: 'a' }, at, database);
  expect(await syncNow()).toEqual({ skipped: 'offline' });
  expect(attempts).toBe(0);
  expect(await database.outbox.count()).toBe(1);
});

test.each([
  ['HTTP 401 (expired session)', { code: 'PGRST301', message: 'JWT expired' }, 401],
  ['HTTP 401 with Postgres 42501 (no session reached the server)', { code: '42501', message: 'permission denied for table entries' }, 401],
])('a push refused with %s counts as signed out and keeps the outbox', async (_name, error, status) => {
  await createEntry({ type: 'note', text: 'a' }, at, database);
  remote.failNextPush = toRemoteError(error, status);
  expect(await syncNow()).toEqual({ skipped: 'signed-out' });
  expect(await database.outbox.count()).toBe(1);
  expect(getState().message).toBeNull();
});

const REFUSED = "The server refused this account's changes. Sign out and in again.";

test.each([
  ['HTTP 403', { code: '', message: 'forbidden' }, 403],
  ['Postgres 42501 (row-level security)', { code: '42501', message: 'new row violates row-level security policy for table "entries"' }, 403],
])('a push refused with %s under a live session is an error with its own message, not a sign-out', async (_name, error, status) => {
  await createEntry({ type: 'note', text: 'a' }, at, database);
  remote.failNextPush = toRemoteError(error, status);
  expect(await syncNow()).toEqual({ error: REFUSED });
  expect(getState()).toMatchObject({ phase: 'error', message: REFUSED });
  expect(await database.outbox.count()).toBe(1);
  expect(await database.meta.get('lastSyncedAt')).toBeUndefined();

  expect(await syncNow()).toMatchObject({ pushed: 1 }); // kept, and retried
  expect(getState()).toMatchObject({ phase: 'idle', message: null });
});

test('a pull refused with 42501 under a live session is an error with its own message', async () => {
  remote.failNextPull = toRemoteError({ code: '42501', message: 'new row violates row-level security policy' }, 403);
  expect(await syncNow()).toEqual({ error: REFUSED });
  expect(getState()).toMatchObject({ phase: 'error', message: REFUSED });
});

test('any other failure keeps the outbox and says it will retry', async () => {
  await createEntry({ type: 'note', text: 'a' }, at, database);
  remote.failNextPush = toRemoteError({ code: '', message: 'TypeError: Failed to fetch' }, 0);
  const result = await syncNow();
  expect(result).toEqual({ error: "Couldn't sync. Will retry." });
  expect(getState()).toMatchObject({ phase: 'error', message: "Couldn't sync. Will retry." });
  expect(await database.outbox.count()).toBe(1);
  expect(await database.meta.get('lastSyncedAt')).toBeUndefined();

  expect(await syncNow()).toMatchObject({ pushed: 1 });
  expect(getState()).toMatchObject({ phase: 'idle', message: null });
  expect(await database.outbox.count()).toBe(0);
});

async function rowFromOtherDevice(text: string): Promise<void> {
  const other = new AlmanacDB('almanac-test-' + crypto.randomUUID());
  await createEntry({ type: 'note', text }, at, other);
  const { pushOutbox } = await import('../../src/sync/engine');
  await pushOutbox(other, remote);
}

test('a refused row does not stop sync: the good row is pushed, the pull runs, the row is held', async () => {
  await rowFromOtherDevice('from the Mac');
  await createEntry({ type: 'note', text: 'good' }, at, database);
  const bad = await createEntry({ type: 'note', text: 'poison' }, at, database);
  remote.rejectRow = (_t, r) => r.text === 'poison';
  const result = await syncNow();
  expect(result).toMatchObject({ pushed: 1, pulled: 1 });
  expect(getState()).toMatchObject({ phase: 'idle', message: null });
  expect((await database.entries.toArray()).map((e) => e.text).sort()).toEqual(['from the Mac', 'good', 'poison']);
  expect(remote.rows('entries').map((r) => r.text).sort()).toEqual(['from the Mac', 'good']);
  expect((await database.meta.get(`sync-held:entries:${bad.id}`))!.value).toMatchObject({ code: '23514' });
  expect((await database.outbox.toArray()).map((o) => o.rowId)).toEqual([bad.id]);
});

test('a push that fails for another reason still pulls, keeps the outbox and reports the error', async () => {
  await rowFromOtherDevice('from the Mac');
  await createEntry({ type: 'note', text: 'mine' }, at, database);
  remote.failNextPush = toRemoteError({ code: '', message: 'upstream error' }, 503);
  expect(await syncNow()).toEqual({ error: "Couldn't sync. Will retry." });
  expect((await database.entries.toArray()).map((e) => e.text).sort()).toEqual(['from the Mac', 'mine']);
  expect(await database.outbox.count()).toBe(1);
  expect(await database.meta.get('lastSyncedAt')).toBeUndefined();
});

test('a request that never answers fails the run after its timeout instead of hanging it', async () => {
  // A real supabase-js client whose pushes get no answer at all (a dead connection); reads answer at once.
  vi.stubGlobal('fetch', (_input: unknown, init?: RequestInit) => {
    if (init?.method === 'GET') {
      return Promise.resolve(new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } }));
    }
    return new Promise((_ok, fail) => init?.signal?.addEventListener('abort', () => fail(init.signal!.reason)));
  });
  const client = createClient('https://example.supabase.co', 'sb_publishable_test', {
    auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: timeoutFetch(50) },
  });
  useDepsForTests({ database, remote: new SupabaseRemote(client), hasSession: async () => true });
  await createEntry({ type: 'note', text: 'a' }, at, database);
  expect(await syncNow()).toEqual({ error: "Couldn't sync. Will retry." });
  expect(await database.outbox.count()).toBe(1);
});

test('timeoutFetch gives up after its time with a TimeoutError, and keeps the caller\'s own signal', async () => {
  vi.stubGlobal('fetch', (_input: unknown, init?: RequestInit) =>
    new Promise((_ok, fail) => init?.signal?.addEventListener('abort', () => fail(init.signal!.reason))));
  await expect(timeoutFetch(20)('https://example.supabase.co/rest/v1/entries')).rejects.toMatchObject({ name: 'TimeoutError' });
  const own = new AbortController();
  const pending = timeoutFetch(60_000)('https://example.supabase.co/rest/v1/entries', { signal: own.signal });
  own.abort(new DOMException('stop', 'AbortError'));
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
});

test('syncNow is single-flight', async () => {
  await createEntry({ type: 'note', text: 'a' }, at, database);
  const release = remote.blockNextPush();
  const first = syncNow();
  await settle();
  expect(getState().phase).toBe('syncing');
  expect(await syncNow()).toEqual({ skipped: 'busy' });
  expect(await fullResync()).toEqual({ skipped: 'busy' });
  release();
  expect(await first).toMatchObject({ pushed: 1 });
  expect(remote.pushCalls).toBe(1);
});

test('fullResync clears the cursors and pulls everything again', async () => {
  await createEntry({ type: 'note', text: 'a' }, at, database);
  await syncNow();
  expect((await database.meta.get('cursor:entries'))?.value).toBeTruthy();
  remote.pulls = [];
  expect(await fullResync()).toMatchObject({ pushed: 0, pulled: 0 });
  expect(remote.pulls.map((p) => p.since)).toEqual([null, null, null, null]);
});

test('fullResync clears held rows, so a row the server refused before is sent again', async () => {
  const bad = await createEntry({ type: 'note', text: 'refused once' }, at, database);
  remote.rejectRow = (_t, r) => r.text === 'refused once';
  await syncNow();
  expect(await database.meta.get(`sync-held:entries:${bad.id}`)).toBeDefined();
  remote.rejectRow = null; // the server side was fixed
  expect(await syncNow()).toMatchObject({ pushed: 0 }); // held and unchanged: not resent by a normal sync
  expect(await fullResync()).toMatchObject({ pushed: 1 });
  expect(await database.meta.where('key').startsWith('sync-held:').count()).toBe(0);
  expect(await database.outbox.count()).toBe(0);
  expect(remote.rows('entries').map((r) => r.text)).toEqual(['refused once']);
});

test('RemoteError knows which failures mean signed out: only HTTP 401', () => {
  expect(toRemoteError({ code: '42501', message: 'x' }, 403).signedOut).toBe(false);
  expect(toRemoteError({ code: 'PGRST303', message: 'x' }, 401).signedOut).toBe(true);
  expect(toRemoteError({ code: '42501', message: 'x' }, 401).signedOut).toBe(true);
  expect(toRemoteError({ code: '', message: 'x' }, 403).signedOut).toBe(false);
  expect(toRemoteError({ code: '', message: 'FetchError' }, 0).signedOut).toBe(false);
  expect(toRemoteError({ code: '23502', message: 'not null' }, 400).signedOut).toBe(false);
  expect(toRemoteError({ code: '', message: 'x' }, 500)).toBeInstanceOf(RemoteError);
});

// ---------- auto-sync ----------

function fakePage() {
  const win = new EventTarget();
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' as 'visible' | 'hidden' });
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  return { win, doc };
}

test('auto-sync runs on start, when back online and when the app becomes visible', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  const { win, doc } = fakePage();
  startAutoSync();
  await settle();
  expect(attempts).toBe(1);

  win.dispatchEvent(new Event('online'));
  await settle();
  expect(attempts).toBe(2);

  doc.visibilityState = 'hidden';
  doc.dispatchEvent(new Event('visibilitychange'));
  await settle();
  expect(attempts).toBe(2);
  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  await settle();
  expect(attempts).toBe(3);
});

test('auto-sync runs once, 2 s after the last of several writes', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  fakePage();
  startAutoSync();
  await settle();
  expect(attempts).toBe(1);
  for (let i = 0; i < 3; i++) {
    await createEntry({ type: 'note', text: String(i) }, at, database);
    await vi.advanceTimersByTimeAsync(1500);
    await settle();
  }
  expect(attempts).toBe(1);
  await vi.advanceTimersByTimeAsync(500);
  await settle();
  expect(attempts).toBe(2);
  expect(remote.rows('entries')).toHaveLength(3);
  await vi.advanceTimersByTimeAsync(10_000);
  await settle();
  expect(attempts).toBe(2); // pulled rows and the sync's own bookkeeping do not trigger another run
});

test('a write during a run gets a follow-up run instead of being left waiting', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  fakePage();
  await createEntry({ type: 'note', text: 'first' }, at, database);
  const release = remote.blockNextPush();
  startAutoSync();
  await settle();
  await createEntry({ type: 'note', text: 'during' }, at, database);
  await vi.advanceTimersByTimeAsync(2000); // debounced trigger fires while the first run is busy
  await settle();
  expect(attempts).toBe(1);
  release();
  await settle();
  await vi.advanceTimersByTimeAsync(0);
  await settle();
  expect(attempts).toBe(2);
  expect(remote.rows('entries').map((r) => r.text).sort()).toEqual(['during', 'first']);
  expect(await database.outbox.count()).toBe(0);
});

test('a sync asked for during a signed-out run still happens (as right after signing in)', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  fakePage();
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  signedIn = false;
  useDepsForTests({ database, remote, hasSession: async () => { attempts++; const now = signedIn; await gate; return now; } });
  await createEntry({ type: 'note', text: 'made before signing in' }, at, database);
  startAutoSync(); // checks the session while signed out, slowly
  await settle();
  signedIn = true; // the user signs in meanwhile; sign-in asks for a sync
  expect(await syncNow()).toEqual({ skipped: 'busy' });
  release();
  await settle();
  await vi.advanceTimersByTimeAsync(0);
  await settle();
  expect(attempts).toBe(2);
  expect(remote.rows('entries')).toHaveLength(1);
});

test('after a failure auto-sync waits at least 60 s before trying again, with no tight loop', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  fakePage();
  await createEntry({ type: 'note', text: 'a' }, at, database);
  remote.failNextPush = toRemoteError({ code: '', message: 'server error' }, 500);
  startAutoSync();
  await settle();
  expect(attempts).toBe(1);
  expect(getState().phase).toBe('error');
  await vi.advanceTimersByTimeAsync(59_000);
  await settle();
  expect(attempts).toBe(1);
  await vi.advanceTimersByTimeAsync(1_000);
  await settle();
  expect(attempts).toBe(2);
  expect(getState().phase).toBe('idle');
  await vi.advanceTimersByTimeAsync(600_000);
  await settle();
  expect(attempts).toBe(2); // success: no more timed retries
});

test('notifyWrites alone (as restore uses) schedules a sync', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  fakePage();
  startAutoSync();
  await settle();
  notifyWrites();
  await vi.advanceTimersByTimeAsync(2000);
  await settle();
  expect(attempts).toBe(2);
});
