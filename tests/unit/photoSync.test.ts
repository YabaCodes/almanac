/** Photo bytes between the device and the private `photos` bucket: upload after rows, download on demand. */
import { readFileSync } from 'node:fs';
import { createClient, StorageApiError } from '@supabase/supabase-js';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AlmanacDB } from '../../src/data/db';
import { createMoment, pendingPhotos, saveHabit, setHabitValue } from '../../src/data/repo';
import {
  fullResync, getState, loadPhoto, pullAll, pushOutbox, startAutoSync, stopAutoSync, syncNow, useDepsForTests,
} from '../../src/sync/engine';
import { fetchPhoto, pushPhotos } from '../../src/sync/photos';
import {
  isObjectRefusal, RemoteError, REQUEST_TIMEOUT_MS, STORAGE_TIMEOUT_MS, SupabaseRemote, timeoutFetch, toRemoteError,
} from '../../src/sync/remote';
import { FakeRemote } from './fakeRemote';

let database: AlmanacDB;
let remote: FakeRemote;
let signedIn: boolean;
const at = new Date('2027-01-03T06:00:00Z');
const bytes = (...b: number[]) => new Uint8Array(b).buffer;
const list = (b: ArrayBuffer | null | undefined) => (b ? [...new Uint8Array(b)] : b);
const prepared = (n: number) => ({
  full: bytes(0xff, 0xd8, 0xf0, n), thumb: bytes(0xff, 0xd8, 0x70, n), width: 1600, height: 1200, takenAt: null,
});

/** A moment with one photo per number, as the capture sheet saves it. Returns the photo ids. */
async function moment(...ns: number[]): Promise<string[]> {
  return (await createMoment({ type: 'moment', text: 'walk' }, ns.map(prepared), at, database)).photoIds;
}

beforeEach(() => {
  database = new AlmanacDB('almanac-test-' + crypto.randomUUID());
  remote = new FakeRemote();
  signedIn = true;
  useDepsForTests({ database, remote, hasSession: async () => signedIn });
});

afterEach(() => {
  stopAutoSync();
  useDepsForTests(null);
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The server refusing a request with this HTTP status. */
const refusal = (status: number) => toRemoteError({ code: String(status), message: `HTTP ${status}` }, status);
const held = () => database.meta.where('key').startsWith('photo-held:').primaryKeys();

// ---------- the server side ----------

test('the storage migration makes a private JPEG-only bucket and four own-folder policies for signed-in users only', () => {
  const sql = readFileSync('supabase/migrations/20261220120000_photos_storage.sql', 'utf8')
    .replace(/--.*$/gm, '').replace(/\s+/g, ' ');
  expect(sql).toContain(
    "insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) "
    + "values ('photos', 'photos', false, 2097152, '{image/jpeg}')",
  );
  const own = "bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text";
  const policies = [...sql.matchAll(/create policy (\w+) on storage\.objects for (\w+) to (\w+) (.*?);/g)];
  expect(policies.map((p) => p[2]).sort()).toEqual(['delete', 'insert', 'select', 'update']);
  for (const [, , cmd, role, body] of policies) {
    expect(role).toBe('authenticated');
    if (cmd !== 'insert') expect(body).toContain(`using (${own})`);
    if (cmd === 'insert' || cmd === 'update') expect(body).toContain(`with check (${own})`);
  }
  expect(sql).not.toMatch(/\banon\b|\bto public\b/); // nothing for the public key
});

// ---------- upload ----------

test('pushPhotos uploads each waiting photo, thumbnail then full image, under the user folder, and marks it uploaded', async () => {
  const [a, b] = await moment(1, 2);
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 2, failed: 0, more: false });
  expect(remote.log).toEqual([
    `upload:u1/${a}/thumb.jpg`, `upload:u1/${a}/full.jpg`, `upload:u1/${b}/thumb.jpg`, `upload:u1/${b}/full.jpg`,
  ]);
  expect(list(remote.objects.get(`u1/${a}/thumb.jpg`))).toEqual([0xff, 0xd8, 0x70, 1]);
  expect(list(remote.objects.get(`u1/${a}/full.jpg`))).toEqual([0xff, 0xd8, 0xf0, 1]);
  expect(list(remote.objects.get(`u1/${b}/full.jpg`))).toEqual([0xff, 0xd8, 0xf0, 2]);
  for (const id of [a, b]) expect((await database.photos.get(id))!.uploadedAt).toEqual(expect.any(String));
  expect(await pendingPhotos(database)).toEqual([]);

  remote.log = [];
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 0, failed: 0, more: false });
  expect(remote.log).toEqual([]); // nothing is sent twice
});

test.each([
  ['a dropped connection', () => true],
  ['a server error', () => refusal(503)],
  ['an expired session', () => refusal(401)],
  ['a refusal of the whole account', () => toRemoteError({ code: '42501', message: 'row-level security' }, 403)],
] as [string, () => boolean | Error][])('%s stops the run at that photo: the ones after it wait for the next run and nothing is held', async (_name, fail) => {
  const [a, b, c] = await moment(1, 2, 3);
  remote.failUpload = (path) => path.startsWith(`u1/${b}/`) && fail();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 1, failed: 1, more: false });
  expect(remote.log).toEqual([`upload:u1/${a}/thumb.jpg`, `upload:u1/${a}/full.jpg`, `upload:u1/${b}/thumb.jpg`]);
  expect((await pendingPhotos(database)).map((p) => p.id)).toEqual([b, c]);
  expect(await held()).toEqual([]);

  remote.failUpload = null; // the connection is back: the next run sends both
  remote.log = [];
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 2, failed: 0, more: false });
  expect(remote.log).toEqual([
    `upload:u1/${b}/thumb.jpg`, `upload:u1/${b}/full.jpg`, `upload:u1/${c}/thumb.jpg`, `upload:u1/${c}/full.jpg`,
  ]);
});

test.each([400, 413, 415])('a photo the server refuses with HTTP %i is held: the others still go, and later runs skip it', async (status) => {
  const [bad, good] = await moment(1, 2);
  remote.failUpload = (path) => path.startsWith(`u1/${bad}/`) && refusal(status);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 1, failed: 1, more: false });
  expect((await database.photos.get(good))!.uploadedAt).toEqual(expect.any(String));
  expect((await database.photos.get(bad))!.uploadedAt).toBeNull();
  expect(await database.meta.get(`photo-held:${bad}`)).toEqual({ key: `photo-held:${bad}`, value: { code: String(status) } });

  remote.failUpload = null;
  remote.log = [];
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 0, failed: 0, more: false });
  expect(remote.log).toEqual([]); // not sent again on every run
  expect((await pendingPhotos(database)).map((p) => p.id)).toEqual([bad]); // still not on the server
});

test('a photo whose full image fails after its thumbnail went up stays waiting', async () => {
  const [a] = await moment(1);
  remote.failUpload = (path) => path.endsWith('/full.jpg');
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 0, failed: 1, more: false });
  expect((await database.photos.get(a))!.uploadedAt).toBeNull();
});

test('one run sends at most 8 photos; the rest go on the next', async () => {
  const ids = [...await moment(1, 2, 3, 4), ...await moment(5, 6, 7, 8), ...await moment(9, 10)];
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 8, failed: 0, more: true });
  expect((await pendingPhotos(database)).map((p) => p.id)).toEqual(ids.slice(8));
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 2, failed: 0, more: false });
  expect(await pendingPhotos(database)).toEqual([]);
});

test('the first upload that times out stops the run: no other photo is tried', async () => {
  await moment(1, 2);
  // A real supabase-js client on a connection that never answers; storage gives up after 50 ms here.
  const sent: string[] = [];
  vi.stubGlobal('fetch', (input: unknown, init?: RequestInit) => {
    sent.push(String(input));
    return new Promise((_ok, fail) => init?.signal?.addEventListener('abort', () => fail(init.signal!.reason)));
  });
  const client = createClient('https://example.supabase.co', 'sb_publishable_test', {
    auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: timeoutFetch(30_000, 50) },
  });
  const auth = { getSession: async () => ({ data: { session: { user: { id: 'u1' } } }, error: null }) };
  const real = new SupabaseRemote({ from: client.from.bind(client), storage: client.storage, auth } as never);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(await pushPhotos(database, real)).toEqual({ uploaded: 0, failed: 1, more: false });
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatch(/\/storage\/v1\/object\/photos\/u1\/\w+\/thumb\.jpg$/);
  expect(await pendingPhotos(database)).toHaveLength(2);
  expect(await held()).toEqual([]);
  expect(warn).toHaveBeenCalled();
});

test('a deleted photo, or one whose bytes are not on this device, is not sent', async () => {
  const [a, b, c] = await moment(1, 2, 3);
  await database.photos.update(b, { deletedAt: at.toISOString() });
  await database.photoFull.delete(c);
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 1, failed: 0, more: false });
  expect(remote.log).toEqual([`upload:u1/${a}/thumb.jpg`, `upload:u1/${a}/full.jpg`]);
  expect((await database.photos.get(b))!.uploadedAt).toBeNull();
  expect((await database.photos.get(c))!.uploadedAt).toBeNull();
});

test('pendingPhotos lists photos not yet uploaded and not deleted, in the order they were added', async () => {
  const [a, b, c, d] = await moment(1, 2, 3, 4);
  await database.photos.update(b, { uploadedAt: at.toISOString() });
  await database.photos.update(c, { deletedAt: at.toISOString() });
  expect((await pendingPhotos(database)).map((p) => p.id)).toEqual([a, d]);
});

// ---------- inside a sync run ----------

test('a sync run pushes rows, pulls, pushes what the pull healed, and only then uploads waiting photos', async () => {
  // Another device ticks the same habit on the same day, so the pull heals a duplicate check and pushes again.
  const other = new AlmanacDB('almanac-test-' + crypto.randomUUID());
  const h = await saveHabit({ name: 'Run', icon: 'footprints', kind: 'done', target: null, unit: null }, at, other);
  await pushOutbox(other, remote);
  await pullAll(database, remote);
  await setHabitValue(h.id, '2027-01-03', 1, new Date('2027-01-03T06:01:00Z'), other);
  await pushOutbox(other, remote);
  await setHabitValue(h.id, '2027-01-03', 1, new Date('2027-01-03T06:02:00Z'), database);
  const [a] = await moment(1);
  remote.log = [];
  expect(await syncNow()).toMatchObject({ pushed: 3, pulled: 1 });
  expect(remote.log).toEqual([
    'push:entries', 'pull:habits', 'pull:habitSchedules', 'pull:plans', 'pull:entries', 'push:entries',
    `upload:u1/${a}/thumb.jpg`, `upload:u1/${a}/full.jpg`,
  ]);
  expect(await pendingPhotos(database)).toEqual([]);
});

test('a full resync gives a held photo another try', async () => {
  const [a] = await moment(1);
  remote.failUpload = () => refusal(413);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  await syncNow();
  expect(await held()).toEqual([`photo-held:${a}`]);
  remote.failUpload = null; // say, the bucket's size limit was raised
  remote.log = [];
  await syncNow();
  expect(remote.log.some((l) => l.startsWith('upload:'))).toBe(false); // a normal sync leaves it held
  await fullResync();
  expect(await pendingPhotos(database)).toEqual([]);
  expect(await held()).toEqual([]);
});

/** Lets fake-indexeddb and pending promises run (it schedules with setImmediate, which stays real). */
async function settle(turns = 40): Promise<void> {
  for (let i = 0; i < turns; i++) await new Promise((r) => setImmediate(r));
}

test('with auto-sync on, a backlog bigger than one run goes on in follow-up runs, each pulling first', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
  const ids = [...await moment(1, 2, 3, 4), ...await moment(5, 6, 7, 8), ...await moment(9, 10)];
  startAutoSync();
  for (let i = 0; i < 100 && (await pendingPhotos(database)).length > 0; i++) {
    await settle();
    await vi.advanceTimersByTimeAsync(0);
  }
  expect(await pendingPhotos(database)).toEqual([]);
  const pulls = remote.log.flatMap((l, i) => (l === 'pull:entries' ? [i] : []));
  expect(pulls).toHaveLength(2);
  expect(pulls[1]).toBeLessThan(remote.log.indexOf(`upload:u1/${ids[8]}/thumb.jpg`));
});

test('a photo added before sign-in uploads on the first sync after it', async () => {
  signedIn = false;
  const [a] = await moment(1);
  expect(await syncNow()).toEqual({ skipped: 'signed-out' });
  expect(remote.objects.size).toBe(0);
  signedIn = true;
  expect(await syncNow()).toMatchObject({ pushed: 1 });
  expect([...remote.objects.keys()]).toEqual([`u1/${a}/thumb.jpg`, `u1/${a}/full.jpg`]);
});

test.each([
  ['the user lookup fails', (r: FakeRemote) => { r.userId = async () => { throw new RemoteError('TypeError: Load failed', false); }; }],
  ['every upload fails', (r: FakeRemote) => { r.failUpload = () => true; }],
])('when %s, the run still reports the row sync as successful and the photo waits', async (_name, breakIt) => {
  await moment(1);
  breakIt(remote);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const result = await syncNow();
  expect(result).toMatchObject({ pushed: 1, pulled: 0 });
  expect(getState()).toMatchObject({ phase: 'idle', message: null });
  expect(remote.rows('entries')).toHaveLength(1);
  expect(remote.pulls).toHaveLength(4);
  expect((await database.meta.get('lastSyncedAt'))!.value).toBe((result as { at: string }).at);
  expect(await pendingPhotos(database)).toHaveLength(1);
  expect(warn).toHaveBeenCalled();
});

test('when the row push fails, photos wait for the next run instead of going first', async () => {
  const [a] = await moment(1);
  remote.failNextPush = new RemoteError('HTTP 503', false, 503);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(await syncNow()).toHaveProperty('error');
  expect(remote.log.some((l) => l.startsWith('upload:'))).toBe(false);
  expect(await syncNow()).toMatchObject({ pushed: 1 });
  expect([...remote.objects.keys()]).toEqual([`u1/${a}/thumb.jpg`, `u1/${a}/full.jpg`]);
});

// ---------- download ----------

test('fetchPhoto stores a thumbnail that is only on the server as an uploaded photo of its entry, and returns it', async () => {
  remote.objects.set('u1/P1/thumb.jpg', bytes(0xff, 0xd8, 7));
  expect(list(await fetchPhoto(database, remote, 'P1', 'E1', 'thumb'))).toEqual([0xff, 0xd8, 7]);
  const row = (await database.photos.get('P1'))!;
  expect(row).toMatchObject({ id: 'P1', entryId: 'E1', deletedAt: null, uploadedAt: expect.any(String) });
  expect(list(row.thumb)).toEqual([0xff, 0xd8, 7]);
  expect(await database.photoFull.count()).toBe(0);
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 0, failed: 0, more: false }); // never sent back
});

test('fetchPhoto stores a full image in photoFull only', async () => {
  remote.objects.set('u1/P1/full.jpg', bytes(0xff, 0xd8, 9));
  expect(list(await fetchPhoto(database, remote, 'P1', 'E1', 'full'))).toEqual([0xff, 0xd8, 9]);
  expect(list((await database.photoFull.get('P1'))!.bytes)).toEqual([0xff, 0xd8, 9]);
  expect(await database.photos.count()).toBe(0);
});

test('fetchPhoto fills in the thumbnail of a photo row that has none and keeps its details', async () => {
  await database.photos.add({
    id: 'P1', entryId: 'E1', thumb: null, width: 1600, height: 1200, takenAt: '2026-12-19T18:42:07',
    createdAt: at.toISOString(), uploadedAt: at.toISOString(), deletedAt: null,
  });
  remote.objects.set('u1/P1/thumb.jpg', bytes(0xff, 0xd8, 7));
  await fetchPhoto(database, remote, 'P1', 'E1', 'thumb');
  const row = (await database.photos.get('P1'))!;
  expect(row).toMatchObject({ width: 1600, takenAt: '2026-12-19T18:42:07', uploadedAt: at.toISOString() });
  expect(list(row.thumb)).toEqual([0xff, 0xd8, 7]);
});

test.each(['thumb', 'full'] as const)('fetchPhoto for a %s that is not on the server returns null and stores nothing', async (variant) => {
  expect(await fetchPhoto(database, remote, 'P1', 'E1', variant)).toBeNull();
  expect(remote.log).toEqual([`download:u1/P1/${variant}.jpg`]);
  expect(await database.photos.count()).toBe(0);
  expect(await database.photoFull.count()).toBe(0);
});

test('loadPhoto downloads only when signed in, one download per photo at a time', async () => {
  remote.objects.set('u1/P1/thumb.jpg', bytes(1));
  signedIn = false;
  expect(await loadPhoto('P1', 'E1', 'thumb')).toBeNull();
  expect(remote.log).toEqual([]);

  signedIn = true;
  const [x, y] = await Promise.all([loadPhoto('P1', 'E1', 'thumb'), loadPhoto('P1', 'E1', 'thumb')]);
  expect(list(x)).toEqual([1]);
  expect(list(y)).toEqual([1]);
  expect(remote.log).toEqual(['download:u1/P1/thumb.jpg']);
  expect(list((await database.photos.get('P1'))!.thumb)).toEqual([1]);
});

test('loadPhoto answers null offline, and when the download fails', async () => {
  remote.objects.set('u1/P1/thumb.jpg', bytes(1));
  vi.stubGlobal('navigator', { onLine: false });
  expect(await loadPhoto('P1', 'E1', 'thumb')).toBeNull();
  expect(remote.log).toEqual([]);
  vi.unstubAllGlobals();

  remote.downloadPhoto = async () => { throw new RemoteError('TypeError: Load failed', false); };
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(await loadPhoto('P1', 'E1', 'thumb')).toBeNull();
  expect(warn).toHaveBeenCalled();
  expect(await database.photos.count()).toBe(0);
});

// ---------- the Supabase storage calls ----------

function storageClient(reply: { data: unknown; error: unknown }, userId: string | null = 'u1') {
  const calls: unknown[][] = [];
  const bucket = {
    upload: async (...args: unknown[]) => { calls.push(['upload', ...args]); return reply; },
    download: async (...args: unknown[]) => { calls.push(['download', ...args]); return reply; },
  };
  const client = {
    storage: { from: (name: string) => { calls.push(['from', name]); return bucket; } },
    auth: { getSession: async () => ({ data: { session: userId ? { user: { id: userId } } : null }, error: null }) },
  };
  return { client, calls };
}

test('SupabaseRemote uploads a JPEG into the photos bucket, replacing what is there', async () => {
  const { client, calls } = storageClient({ data: { path: 'u1/P1/thumb.jpg' }, error: null });
  const b = bytes(0xff, 0xd8);
  await new SupabaseRemote(client as never).uploadPhoto('u1/P1/thumb.jpg', b);
  expect(calls).toEqual([['from', 'photos'], ['upload', 'u1/P1/thumb.jpg', b, { upsert: true, contentType: 'image/jpeg' }]]);

  const refused = storageClient({ data: null, error: new StorageApiError('new row violates row-level security policy', 403, '403') });
  await expect(new SupabaseRemote(refused.client as never).uploadPhoto('u2/P1/thumb.jpg', b))
    .rejects.toMatchObject({ name: 'RemoteError', signedOut: false, status: 403 });
});

test('SupabaseRemote downloads the bytes, or null when the object does not exist', async () => {
  const found = storageClient({ data: new Blob([new Uint8Array([0xff, 0xd8, 1])]), error: null });
  expect(list(await new SupabaseRemote(found.client as never).downloadPhoto('u1/P1/full.jpg'))).toEqual([0xff, 0xd8, 1]);
  expect(found.calls).toEqual([['from', 'photos'], ['download', 'u1/P1/full.jpg']]);

  for (const missing of [
    new StorageApiError('Object not found', 400, '404'), // older servers: HTTP 400, statusCode 404
    new StorageApiError('The specified key does not exist.', 404, 'NoSuchKey', 'storage', 'NoSuchKey'),
    new StorageApiError('Object not found', 404, 'not_found', 'storage', 'not_found'),
  ]) {
    const { client } = storageClient({ data: null, error: missing });
    expect(await new SupabaseRemote(client as never).downloadPhoto('u1/P1/full.jpg')).toBeNull();
  }

  const down = storageClient({ data: null, error: new StorageApiError('Internal Server Error', 500, '500') });
  await expect(new SupabaseRemote(down.client as never).downloadPhoto('u1/P1/full.jpg'))
    .rejects.toMatchObject({ name: 'RemoteError', signedOut: false, status: 500 });
  const expired = storageClient({ data: null, error: new StorageApiError('jwt expired', 401, '401') });
  await expect(new SupabaseRemote(expired.client as never).downloadPhoto('u1/P1/full.jpg'))
    .rejects.toMatchObject({ signedOut: true });
});

test('SupabaseRemote reads the real status behind an older storage server\'s HTTP 400, so only a refusal of the file itself counts as one', async () => {
  const b = bytes(0xff, 0xd8);
  const upload = async (error: StorageApiError) => {
    const { client } = storageClient({ data: null, error });
    return new SupabaseRemote(client as never).uploadPhoto('u1/P1/full.jpg', b).then(() => null, (e: unknown) => e);
  };
  for (const refused of [
    new StorageApiError('The object exceeded the maximum allowed size', 413, '413'),
    new StorageApiError('mime type image/png is not supported', 415, '415', 'storage', 'InvalidMimeType'),
    new StorageApiError('Payload too large', 400, '413'), // older servers: HTTP 400, the status in the body
    new StorageApiError('Invalid key', 400, 'InvalidKey', 'storage', 'InvalidKey'),
  ]) expect(isObjectRefusal(await upload(refused))).toBe(true);

  const rls = await upload(new StorageApiError('new row violates row-level security policy', 400, '403'));
  expect(rls).toMatchObject({ name: 'RemoteError', status: 403, signedOut: false });
  expect(isObjectRefusal(rls)).toBe(false);
  expect(await upload(new StorageApiError('jwt expired', 400, '401'))).toMatchObject({ signedOut: true });
  expect(isObjectRefusal(await upload(new StorageApiError('Internal Server Error', 500, '500')))).toBe(false);
  expect(isObjectRefusal(new RemoteError('TypeError: Load failed', false))).toBe(false);
});

test('timeoutFetch gives storage requests longer than everything else: 120 s against 30 s', async () => {
  expect([REQUEST_TIMEOUT_MS, STORAGE_TIMEOUT_MS]).toEqual([30_000, 120_000]);
  vi.stubGlobal('fetch', (_input: unknown, init?: RequestInit) =>
    new Promise((_ok, fail) => init?.signal?.addEventListener('abort', () => fail(init.signal!.reason))));
  const f = timeoutFetch(20, 300);
  const row = f('https://example.supabase.co/rest/v1/entries');
  const file = f(new URL('https://example.supabase.co/storage/v1/object/photos/u1/P1/full.jpg'), { method: 'POST' });
  const state = file.then(() => 'answered', () => 'gave up');
  await expect(row).rejects.toMatchObject({ name: 'TimeoutError' });
  expect(await Promise.race([state, new Promise((r) => setTimeout(r, 80, 'still waiting'))])).toBe('still waiting');
  await expect(file).rejects.toMatchObject({ name: 'TimeoutError' });
});

test('SupabaseRemote.userId is the signed-in user, or null', async () => {
  expect(await new SupabaseRemote(storageClient({ data: null, error: null }, 'u9').client as never).userId()).toBe('u9');
  expect(await new SupabaseRemote(storageClient({ data: null, error: null }, null).client as never).userId()).toBeNull();
});
