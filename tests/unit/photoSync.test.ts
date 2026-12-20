/** Photo bytes between the device and the private `photos` bucket: upload after rows, download on demand. */
import { readFileSync } from 'node:fs';
import { StorageApiError } from '@supabase/supabase-js';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AlmanacDB } from '../../src/data/db';
import { createMoment, pendingPhotos } from '../../src/data/repo';
import { getState, loadPhoto, syncNow, useDepsForTests } from '../../src/sync/engine';
import { fetchPhoto, pushPhotos } from '../../src/sync/photos';
import { RemoteError, SupabaseRemote } from '../../src/sync/remote';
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
  useDepsForTests(null);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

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
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 2, failed: 0 });
  expect(remote.log).toEqual([
    `upload:u1/${a}/thumb.jpg`, `upload:u1/${a}/full.jpg`, `upload:u1/${b}/thumb.jpg`, `upload:u1/${b}/full.jpg`,
  ]);
  expect(list(remote.objects.get(`u1/${a}/thumb.jpg`))).toEqual([0xff, 0xd8, 0x70, 1]);
  expect(list(remote.objects.get(`u1/${a}/full.jpg`))).toEqual([0xff, 0xd8, 0xf0, 1]);
  expect(list(remote.objects.get(`u1/${b}/full.jpg`))).toEqual([0xff, 0xd8, 0xf0, 2]);
  for (const id of [a, b]) expect((await database.photos.get(id))!.uploadedAt).toEqual(expect.any(String));
  expect(await pendingPhotos(database)).toEqual([]);

  remote.log = [];
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 0, failed: 0 });
  expect(remote.log).toEqual([]); // nothing is sent twice
});

test.each([
  ['the first photo', 0],
  ['the second photo', 1],
])('when %s fails to upload, it stays waiting and the other still goes', async (_name, failing) => {
  const ids = await moment(1, 2);
  const bad = ids[failing];
  const good = ids[1 - failing];
  remote.failUpload = (path) => path.startsWith(`u1/${bad}/`);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 1, failed: 1 });
  expect((await database.photos.get(good))!.uploadedAt).toEqual(expect.any(String));
  expect((await database.photos.get(bad))!.uploadedAt).toBeNull();
  expect((await pendingPhotos(database)).map((p) => p.id)).toEqual([bad]);

  remote.failUpload = null; // the connection is back: the next push sends only the one still waiting
  remote.log = [];
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 1, failed: 0 });
  expect(remote.log).toEqual([`upload:u1/${bad}/thumb.jpg`, `upload:u1/${bad}/full.jpg`]);
});

test('a photo whose full image fails after its thumbnail went up stays waiting', async () => {
  const [a] = await moment(1);
  remote.failUpload = (path) => path.endsWith('/full.jpg');
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 0, failed: 1 });
  expect((await database.photos.get(a))!.uploadedAt).toBeNull();
});

test('a deleted photo, or one whose bytes are not on this device, is not sent', async () => {
  const [a, b, c] = await moment(1, 2, 3);
  await database.photos.update(b, { deletedAt: at.toISOString() });
  await database.photoFull.delete(c);
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 1, failed: 0 });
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

test('a sync run pushes rows, then uploads waiting photos, then pulls', async () => {
  const [a] = await moment(1);
  expect(await syncNow()).toMatchObject({ pushed: 1, pulled: 0 });
  expect(remote.log).toEqual([
    'push:entries', `upload:u1/${a}/thumb.jpg`, `upload:u1/${a}/full.jpg`,
    'pull:habits', 'pull:habitSchedules', 'pull:entries',
  ]);
  expect(await pendingPhotos(database)).toEqual([]);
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
  expect(remote.pulls).toHaveLength(3);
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
  expect(await pushPhotos(database, remote)).toEqual({ uploaded: 0, failed: 0 }); // never sent back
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

test('SupabaseRemote.userId is the signed-in user, or null', async () => {
  expect(await new SupabaseRemote(storageClient({ data: null, error: null }, 'u9').client as never).userId()).toBe('u9');
  expect(await new SupabaseRemote(storageClient({ data: null, error: null }, null).client as never).userId()).toBeNull();
});
