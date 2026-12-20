/** Auth wiring and the Supabase query shapes, against a mocked supabase-js client (no network). */
import { AuthApiError, AuthRetryableFetchError, AuthWeakPasswordError } from '@supabase/supabase-js';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AlmanacDB } from '../../src/data/db';
import { SupabaseRemote } from '../../src/sync/remote';

const mock = vi.hoisted(() => {
  const auth = {
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    signOut: vi.fn(async () => ({ error: null })),
    getSession: vi.fn(async () => ({ data: { session: null as unknown }, error: null as unknown })),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe() {} } } })),
  };
  const client = { auth, from: vi.fn() };
  return { auth, client, createClient: vi.fn(() => client) };
});

vi.mock('@supabase/supabase-js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@supabase/supabase-js')>()),
  createClient: mock.createClient,
}));

const session = (email: string) => ({ access_token: 'a', refresh_token: 'r', expires_at: 4102444800, user: { id: 'u', email } });

let engine: typeof import('../../src/sync/engine');
let database: AlmanacDB;

beforeEach(async () => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('VITE_SUPABASE_KEY', 'sb_publishable_test');
  vi.resetModules();
  engine = await import('../../src/sync/engine');
  database = new AlmanacDB('almanac-test-' + crypto.randomUUID());
  engine.useDepsForTests({ database });
  for (const f of Object.values(mock.auth)) (f as ReturnType<typeof vi.fn>).mockClear();
  mock.createClient.mockClear();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test('the client is created once, with the almanac storage key and no URL session detection', async () => {
  expect(engine.isConfigured()).toBe(true);
  await engine.currentEmail();
  await engine.currentEmail();
  expect(mock.createClient).toHaveBeenCalledTimes(1);
  expect(mock.createClient).toHaveBeenCalledWith('https://example.supabase.co', 'sb_publishable_test', {
    auth: { storageKey: 'almanac-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    global: { fetch: expect.any(Function) },
  });
});

test('every Supabase request, auth included, carries a 30 s timeout', async () => {
  engine.isConfigured();
  const options = (mock.createClient.mock.calls[0] as unknown[])[2] as { global: { fetch: typeof fetch } };
  const seen: (RequestInit | undefined)[] = [];
  vi.stubGlobal('fetch', async (_input: unknown, init?: RequestInit) => { seen.push(init); return new Response('{}'); });
  const timeout = vi.spyOn(AbortSignal, 'timeout');
  await options.global.fetch('https://example.supabase.co/auth/v1/token', { method: 'POST', headers: { a: 'b' } });
  expect(timeout).toHaveBeenCalledWith(30_000);
  expect(seen[0]).toMatchObject({ method: 'POST', headers: { a: 'b' } });
  expect(seen[0]!.signal).toBeInstanceOf(AbortSignal);
  timeout.mockRestore();
});

test('signIn uses email and password', async () => {
  mock.auth.signInWithPassword.mockResolvedValue({ data: { session: session('y@example.com'), user: {} }, error: null });
  expect(await engine.signIn(' y@example.com ', 'secret-pass')).toEqual({ ok: true });
  expect(mock.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'y@example.com', password: 'secret-pass' });
});

test('signUp creates the account with email and password', async () => {
  mock.auth.signUp.mockResolvedValue({ data: { session: session('y@example.com'), user: {} }, error: null });
  expect(await engine.signUp('y@example.com', 'secret-pass')).toEqual({ ok: true });
  expect(mock.auth.signUp).toHaveBeenCalledWith({ email: 'y@example.com', password: 'secret-pass' });
});

test('signUp without a session (email confirmation on) says what to do', async () => {
  mock.auth.signUp.mockResolvedValue({ data: { session: null, user: {} }, error: null });
  expect(await engine.signUp('y@example.com', 'secret-pass')).toEqual({ ok: false, message: 'Check your email to confirm the account, then sign in.' });
});

test.each([
  [new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'), "That email and password don't match."],
  [new AuthApiError('User already registered', 422, 'user_already_exists'), 'An account with this email already exists. Sign in instead.'],
  [new AuthApiError('exists', 422, 'email_exists'), 'An account with this email already exists. Sign in instead.'],
  [new AuthWeakPasswordError('weak', 422, ['length']), 'That password is too short. Try a longer one.'],
  [new AuthWeakPasswordError('weak', 422, ['characters']), 'That password needs a mix of letters, numbers and symbols.'],
  [new AuthWeakPasswordError('weak', 422, ['pwned']), 'That password has appeared in a data leak. Choose another.'],
  [new AuthApiError('Signups not allowed for this instance', 422, 'signup_disabled'), "New accounts can't be created here. Sign in instead."],
  [new AuthApiError('bad', 400, 'email_address_invalid'), "That email address doesn't look right."],
  [new AuthApiError('slow down', 429, 'over_request_rate_limit'), 'Too many tries. Wait a minute and try again.'],
  [new AuthRetryableFetchError('Failed to fetch', 0), "You're offline. Connect and try again."],
  [new AuthApiError('???', 500, 'unexpected_failure'), "Couldn't sign in. Try again."],
])('auth errors read in plain words: %s', async (error, message) => {
  mock.auth.signInWithPassword.mockResolvedValue({ data: { session: null, user: null }, error });
  expect(await engine.signIn('y@example.com', 'secret-pass')).toEqual({ ok: false, message });
});

test('signing in while offline says so without calling the server', async () => {
  vi.stubGlobal('navigator', { onLine: false });
  expect(await engine.signIn('y@example.com', 'secret-pass')).toEqual({ ok: false, message: "You're offline. Connect and try again." });
  expect(mock.auth.signInWithPassword).not.toHaveBeenCalled();
});

test('currentEmail reads the session, and falls back to the stored one when a refresh fails offline', async () => {
  mock.auth.getSession.mockResolvedValueOnce({ data: { session: session('y@example.com') }, error: null });
  expect(await engine.currentEmail()).toBe('y@example.com');

  vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'almanac-auth' ? JSON.stringify(session('stored@example.com')) : null) });
  mock.auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: new AuthRetryableFetchError('Failed to fetch', 0) });
  expect(await engine.currentEmail()).toBe('stored@example.com');

  mock.auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
  expect(await engine.currentEmail()).toBeNull();
});

test('signOut signs this device out locally and forgets the sync position and held rows', async () => {
  await database.meta.bulkPut([
    { key: 'cursor:entries', value: 'x' }, { key: 'cursor:habits', value: 'x' },
    { key: 'cursor:habitSchedules', value: 'x' }, { key: 'lastSyncedAt', value: 'x' }, { key: 'rolloverHour', value: 3 },
    { key: 'sync-held:entries:e1', value: { seq: 1, code: '23514' } }, { key: 'sync-held:habits:h1', value: { seq: 2, code: '42501' } },
  ]);
  await engine.signOut();
  expect(mock.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  expect((await database.meta.toArray()).map((m) => m.key)).toEqual(['rolloverHour']);
});

// ---------- SupabaseRemote query shapes ----------

function recordingClient(result: { data?: unknown; error: unknown; status: number }) {
  const calls: [string, ...unknown[]][] = [];
  const builder: Record<string, unknown> = {};
  for (const m of ['select', 'upsert', 'gt', 'order', 'limit']) {
    builder[m] = (...args: unknown[]) => { calls.push([m, ...args]); return builder; };
  }
  builder.then = (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) => Promise.resolve(result).then(ok, bad);
  const client = { from: (t: string) => { calls.push(['from', t]); return builder; } };
  return { client, calls };
}

test('push upserts on id into the snake_case table', async () => {
  const { client, calls } = recordingClient({ error: null, status: 201 });
  const rows = [{ id: 'x' }];
  await new SupabaseRemote(client as never).push('habitSchedules', rows);
  expect(calls).toEqual([['from', 'habit_schedules'], ['upsert', rows, { onConflict: 'id' }]]);
});

test('pull orders by synced_at then id, filters by since only when there is one', async () => {
  const first = recordingClient({ data: [{ id: 'a' }], error: null, status: 200 });
  expect(await new SupabaseRemote(first.client as never).pull('entries', null, 500)).toEqual([{ id: 'a' }]);
  expect(first.calls).toEqual([
    ['from', 'entries'], ['select', '*'],
    ['order', 'synced_at', { ascending: true }], ['order', 'id', { ascending: true }], ['limit', 500],
  ]);
  const next = recordingClient({ data: [], error: null, status: 200 });
  await new SupabaseRemote(next.client as never).pull('habits', '2027-01-01T00:00:00.123456+00:00', 500);
  expect(next.calls).toContainEqual(['gt', 'synced_at', '2027-01-01T00:00:00.123456+00:00']);
  expect(next.calls[0]).toEqual(['from', 'habits']);
});

test('remote errors carry whether they mean signed out', async () => {
  const denied = recordingClient({ error: { code: '42501', message: 'permission denied' }, status: 401 });
  await expect(new SupabaseRemote(denied.client as never).push('entries', [])).rejects.toMatchObject({ signedOut: true });
  const down = recordingClient({ error: { code: '', message: 'FetchError: Failed to fetch' }, status: 0 });
  await expect(new SupabaseRemote(down.client as never).pull('entries', null, 500)).rejects.toMatchObject({ signedOut: false });
});
