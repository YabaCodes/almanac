// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { db, type PhotoRow } from '../../src/data/db';
import { usePhotoUrl } from '../../src/ui/photos/usePhotoUrl';

const T = '2026-12-19T10:42:07.000Z';
const row = (id: string, thumb: number[]): PhotoRow => ({
  id, entryId: 'e1', thumb: new Uint8Array(thumb).buffer, width: 1600, height: 1200, takenAt: null,
  createdAt: T, uploadedAt: null, deletedAt: null,
});

let made: Map<string, Blob>;
let revoked: string[];
let root: HTMLElement;
const seen: Array<string | null> = [];

function Probe({ id, variant }: { id: string; variant: 'thumb' | 'full' }) {
  const url = usePhotoUrl(id, variant);
  seen.push(url);
  return <i data-url={url ?? ''} />;
}

const current = () => root.querySelector('i')!.getAttribute('data-url') ?? '';
const bytesOf = async (url: string) => [...new Uint8Array(await made.get(url)!.arrayBuffer())];

beforeEach(async () => {
  await db.photos.clear();
  await db.photoFull.clear();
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
