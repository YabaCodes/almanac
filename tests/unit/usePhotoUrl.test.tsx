// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { db, type PhotoRow } from '../../src/data/db';
import { usePhotoUrl } from '../../src/ui/photos/usePhotoUrl';

// The download path goes through the lazy sync chunk; here it is a spy.
const sync = vi.hoisted(() => ({
  loadPhoto: vi.fn<(photoId: string, entryId: string, variant: 'thumb' | 'full') => Promise<ArrayBuffer | null>>(),
}));
vi.mock('../../src/sync', () => ({ loadPhoto: sync.loadPhoto, loadSync: () => Promise.reject(new Error('not in this test')) }));

const T = '2026-12-19T10:42:07.000Z';
const row = (id: string, thumb: number[]): PhotoRow => ({
  id, entryId: 'e1', thumb: new Uint8Array(thumb).buffer, width: 1600, height: 1200, takenAt: null,
  createdAt: T, uploadedAt: null, deletedAt: null,
});

let made: Map<string, Blob>;
let revoked: string[];
let root: HTMLElement;
const seen: Array<string | null> = [];

function Probe({ id, entryId = 'e1', variant }: { id: string; entryId?: string; variant: 'thumb' | 'full' }) {
  const url = usePhotoUrl(id, entryId, variant);
  seen.push(url);
  return <i data-url={url ?? ''} />;
}

const current = () => root.querySelector('i')!.getAttribute('data-url') ?? '';
const bytesOf = async (url: string) => [...new Uint8Array(await made.get(url)!.arrayBuffer())];

beforeEach(async () => {
  await db.photos.clear();
  await db.photoFull.clear();
  await db.meta.clear();
  sync.loadPhoto.mockReset();
  sync.loadPhoto.mockResolvedValue(null);
  made = new Map();
  revoked = [];
  seen.length = 0;
  let n = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob: Blob | MediaSource) => {
    const url = `blob:test/${n++}`;
    made.set(url, blob as Blob);
    return url;
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url: string) => { revoked.push(url); });
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(async () => {
  await act(() => { render(null, root); });
  root.remove();
  vi.restoreAllMocks();
});

async function settle(check: () => boolean | Promise<boolean>) {
  await vi.waitFor(async () => {
    await act(async () => { await new Promise((r) => setTimeout(r, 5)); });
    expect(await check()).toBe(true);
  });
}

test('changing the photo on the same instance shows the new photo, never the old bytes under the new id', async () => {
  await db.photos.bulkAdd([row('A', [0xaa]), row('B', [0xbb])]);
  await act(() => { render(<Probe id="A" variant="thumb" />, root); });
  await settle(() => current() !== '');
  const urlA = current();
  expect(await bytesOf(urlA)).toEqual([0xaa]);

  seen.length = 0;
  await act(() => { render(<Probe id="B" variant="thumb" />, root); });
  await settle(async () => current() !== '' && current() !== urlA && (await bytesOf(current()))[0] === 0xbb);
  // Not once, after the switch, did the probe show A's URL or a URL made from A's bytes.
  for (const url of seen) {
    if (url) expect(await bytesOf(url)).toEqual([0xbb]);
  }
  expect(revoked).toContain(urlA);
  // Exactly one URL per picture: nothing was made from A's bytes under B.
  const all = await Promise.all([...made.keys()].map(bytesOf));
  expect(all).toEqual([[0xaa], [0xbb]]);
  expect(sync.loadPhoto).not.toHaveBeenCalled(); // both were on this device
});

test('the URL is revoked when the component unmounts', async () => {
  await db.photos.add(row('A', [0xaa]));
  await act(() => { render(<Probe id="A" variant="thumb" />, root); });
  await settle(() => current() !== '');
  const url = current();
  expect(revoked).not.toContain(url);
  await act(() => { render(null, root); });
  expect(revoked).toContain(url);
});

test('a thumbnail never reads the full image, and the full image comes from its own store', async () => {
  await db.photos.add(row('A', [0xaa]));
  await db.photoFull.add({ id: 'A', bytes: new Uint8Array([0xf1, 0xf2]).buffer });
  const fullGet = vi.spyOn(db.photoFull, 'get');
  await act(() => { render(<Probe id="A" variant="thumb" />, root); });
  await settle(() => current() !== '');
  expect(await bytesOf(current())).toEqual([0xaa]);
  expect(fullGet).not.toHaveBeenCalled();

  const thumbGet = vi.spyOn(db.photos, 'get');
  await act(() => { render(<Probe id="A" variant="full" />, root); });
  await settle(async () => current() !== '' && (await bytesOf(current()))[0] === 0xf1);
  expect(await bytesOf(current())).toEqual([0xf1, 0xf2]);
  expect(thumbGet).not.toHaveBeenCalled();
});

test('a photo with no local bytes has no URL', async () => {
  await db.photos.add({ ...row('A', []), thumb: null });
  await act(() => { render(<Probe id="A" variant="thumb" />, root); });
  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
  await act(() => { render(<Probe id="A" variant="full" />, root); });
  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
  expect(current()).toBe('');
  expect(made.size).toBe(0);
});

test('a thumbnail missing here is downloaded for its entry, and shows once it is stored', async () => {
  sync.loadPhoto.mockImplementation(async (id) => {
    await db.photos.add(row(id, [0xcc]));
    return new Uint8Array([0xcc]).buffer;
  });
  await act(() => { render(<Probe id="A" entryId="E9" variant="thumb" />, root); });
  await settle(async () => current() !== '' && (await bytesOf(current()))[0] === 0xcc);
  expect(sync.loadPhoto.mock.calls).toEqual([['A', 'E9', 'thumb']]);
});

test('a full image missing here is downloaded as the full variant', async () => {
  await db.photos.add(row('A', [0xaa]));
  sync.loadPhoto.mockImplementation(async (id) => {
    await db.photoFull.add({ id, bytes: new Uint8Array([0xf1]).buffer });
    return new Uint8Array([0xf1]).buffer;
  });
  await act(() => { render(<Probe id="A" entryId="E9" variant="full" />, root); });
  await settle(async () => current() !== '' && (await bytesOf(current()))[0] === 0xf1);
  expect(sync.loadPhoto.mock.calls).toEqual([['A', 'E9', 'full']]);
});

test('a photo the server could not give is asked for again after the next sync, not on every render', async () => {
  await act(() => { render(<Probe id="A" entryId="E9" variant="thumb" />, root); });
  await settle(() => sync.loadPhoto.mock.calls.length === 1);
  await act(() => { render(<Probe id="A" entryId="E9" variant="thumb" />, root); });
  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
  expect(sync.loadPhoto).toHaveBeenCalledTimes(1);
  expect(current()).toBe('');

  await db.meta.put({ key: 'lastSyncedAt', value: '2027-01-03T06:00:00.000Z' }); // a sync finished
  await settle(() => sync.loadPhoto.mock.calls.length === 2);
  expect(sync.loadPhoto.mock.calls[1]).toEqual(['A', 'E9', 'thumb']);
});

test('a download that cannot start leaves no URL and no unhandled error', async () => {
  sync.loadPhoto.mockRejectedValue(new Error('chunk failed to load'));
  await act(() => { render(<Probe id="A" variant="thumb" />, root); });
  await settle(() => sync.loadPhoto.mock.calls.length === 1);
  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
  expect(current()).toBe('');
});
