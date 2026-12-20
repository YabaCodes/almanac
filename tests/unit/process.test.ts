// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { PhotoError, preparePhoto } from '../../src/photos/process';
import { jpegWithExif } from './jpegBytes';

// happy-dom has no real decoder or canvas: the bitmap reports a size, the canvas records what it was asked for.
interface Encoded { width: number; height: number; type: string | undefined; quality: unknown }
let encoded: Encoded[];
let drawn: Array<{ width: number; height: number }>;
let bitmap: { width: number; height: number; close: ReturnType<typeof vi.fn> };
let blobResult: (canvas: HTMLCanvasElement) => Blob | null;

function stubBitmap(width: number, height: number) {
  bitmap = { width, height, close: vi.fn() };
  const create = vi.fn(async () => bitmap);
  vi.stubGlobal('createImageBitmap', create);
  return create;
}

beforeEach(() => {
  encoded = [];
  drawn = [];
  blobResult = (c) => new Blob([new Uint8Array([0xff, 0xd8, c.width & 0xff, 0xff, 0xd9])], { type: 'image/jpeg' });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    const canvas = this;
    return {
      fillStyle: '', imageSmoothingEnabled: false, imageSmoothingQuality: 'low',
      fillRect: vi.fn(),
      drawImage: vi.fn((_src: unknown, _x: number, _y: number, w: number, h: number) => {
        drawn.push({ width: w, height: h });
        expect([canvas.width, canvas.height]).toEqual([w, h]);
      }),
    } as unknown as CanvasRenderingContext2D;
  } as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
    this: HTMLCanvasElement, cb: BlobCallback, type?: string, quality?: unknown,
  ) {
    encoded.push({ width: this.width, height: this.height, type, quality });
    const blob = blobResult(this);
    setTimeout(() => cb(blob), 0);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const photo = (bytes: ArrayBuffer = jpegWithExif({ dateTimeOriginal: '2026:12:19 18:42:07' })) =>
  new Blob([bytes], { type: 'image/jpeg' });

test('a 12 MP landscape photo becomes a 1600 px JPEG at 0.8 and a 320 px thumbnail at 0.7', async () => {
  const create = stubBitmap(4032, 3024);
  const file = photo();
  const out = await preparePhoto(file);
  expect(create).toHaveBeenCalledTimes(1);
  expect(create).toHaveBeenCalledWith(file, { imageOrientation: 'from-image' });
  expect(encoded).toEqual([
    { width: 1600, height: 1200, type: 'image/jpeg', quality: 0.8 },
    { width: 320, height: 240, type: 'image/jpeg', quality: 0.7 },
  ]);
  expect([out.width, out.height]).toEqual([1600, 1200]);
  expect(out.full).toBeInstanceOf(ArrayBuffer);
  expect(out.thumb).toBeInstanceOf(ArrayBuffer);
  expect(new Uint8Array(out.full)[2]).toBe(1600 & 0xff);
  expect(new Uint8Array(out.thumb)[2]).toBe(320 & 0xff);
  expect(out.takenAt).toBe('2026-12-19T18:42:07');
  expect(bitmap.close).toHaveBeenCalled();
});

test('a portrait photo (already turned upright by the decoder) keeps its long edge at 1600', async () => {
  stubBitmap(3024, 4032);
  const out = await preparePhoto(photo());
  expect(encoded.map((e) => [e.width, e.height])).toEqual([[1200, 1600], [240, 320]]);
  expect([out.width, out.height]).toEqual([1200, 1600]);
});

test('a small image is never enlarged; a photo without EXIF has no capture date', async () => {
  stubBitmap(800, 600);
  const out = await preparePhoto(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' }));
  expect(encoded.map((e) => [e.width, e.height])).toEqual([[800, 600], [320, 240]]);
  expect(out.takenAt).toBeNull();
});

test('the decoded original is released before the JPEGs are encoded', async () => {
  stubBitmap(4032, 3024);
  let closedBeforeEncode = false;
  blobResult = (c) => { if (encoded.length === 1) closedBeforeEncode = bitmap.close.mock.calls.length > 0; return new Blob([String(c.width)]); };
  await preparePhoto(photo());
  expect(closedBeforeEncode).toBe(true);
});

test('a non-image Blob rejects with not-an-image without decoding', async () => {
  const create = stubBitmap(10, 10);
  const err = await preparePhoto(new Blob(['hello'], { type: 'text/plain' })).catch((e: unknown) => e);
  expect(err).toBeInstanceOf(PhotoError);
  expect((err as PhotoError).reason).toBe('not-an-image');
  expect(create).not.toHaveBeenCalled();
});

test('a file the decoder refuses rejects with not-an-image, without a second decode', async () => {
  const create = vi.fn(async () => { throw new DOMException('bad', 'InvalidStateError'); });
  vi.stubGlobal('createImageBitmap', create);
  const err = await preparePhoto(photo()).catch((e: unknown) => e);
  expect((err as PhotoError).reason).toBe('not-an-image');
  expect(create).toHaveBeenCalledTimes(1);
});

test('a browser that refuses the orientation option still gets the photo, decoded with its defaults', async () => {
  bitmap = { width: 4032, height: 3024, close: vi.fn() };
  const create = vi.fn(async (_file: Blob, options?: ImageBitmapOptions) => {
    if (options) throw new TypeError("The provided value 'from-image' is not a valid enum value");
    return bitmap;
  });
  vi.stubGlobal('createImageBitmap', create);
  const file = photo();
  const out = await preparePhoto(file);
  expect(create.mock.calls).toEqual([[file, { imageOrientation: 'from-image' }], [file]]);
  expect([out.width, out.height]).toEqual([1600, 1200]);
});

test('a canvas that cannot encode rejects with too-large-to-decode and still releases the bitmap', async () => {
  stubBitmap(4032, 3024);
  blobResult = () => null;
  const err = await preparePhoto(photo()).catch((e: unknown) => e);
  expect(err).toBeInstanceOf(PhotoError);
  expect((err as PhotoError).reason).toBe('too-large-to-decode');
  expect(bitmap.close).toHaveBeenCalled();
});
