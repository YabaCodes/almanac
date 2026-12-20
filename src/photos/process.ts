/**
 * Turns a picked file into the two JPEGs Almanac keeps: the full image (long edge at most 1600 px) and a
 * thumbnail (long edge at most 320 px). One photo at a time: the decoded original of a 12 MP photo is
 * about 48 MB, so it is released as soon as the full-size canvas holds its pixels.
 */
import { readCaptureDate } from './exif';

export const MAX_PHOTOS = 4;
const FULL_EDGE = 1600;
const FULL_QUALITY = 0.8;
const THUMB_EDGE = 320;
const THUMB_QUALITY = 0.7;
/** EXIF sits in the first segments of a JPEG; an APP1 segment is at most 64 KB. */
const EXIF_SCAN_BYTES = 128 * 1024;

export type PhotoErrorReason = 'not-an-image' | 'too-large-to-decode';

export class PhotoError extends Error {
  reason: PhotoErrorReason;
  constructor(reason: PhotoErrorReason) {
    super(reason);
    this.name = 'PhotoError';
    this.reason = reason;
  }
}

export interface PreparedPhoto { full: ArrayBuffer; thumb: ArrayBuffer; width: number; height: number; takenAt: string | null }

/** `width`×`height` scaled so the long edge is at most `edge`; never enlarged. */
function fit(width: number, height: number, edge: number): { width: number; height: number } {
  const scale = Math.min(1, edge / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

function draw(source: CanvasImageSource, size: { width: number; height: number }): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new PhotoError('too-large-to-decode');
  ctx.fillStyle = '#fff'; // JPEG has no transparency: a see-through PNG lands on white, not black
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, size.width, size.height);
  return canvas;
}

async function encode(canvas: HTMLCanvasElement, quality: number): Promise<ArrayBuffer> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  // Safari answers null when the canvas is past its memory limit.
  if (!blob) throw new PhotoError('too-large-to-decode');
  return blob.arrayBuffer();
}

/** Zero-sized canvases hand their backing memory back at once (Safari otherwise waits for GC). */
function release(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}

/** Decodes `file` upright. */
async function decode(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (err) {
    // A TypeError means the options were refused before any decoding (a browser that does not know
    // 'from-image'): decode with its defaults rather than refuse every photo. A bad image is not a TypeError.
    if (err instanceof TypeError) {
      try {
        return await createImageBitmap(file);
      } catch { /* not decodable either way */ }
    }
    throw new PhotoError('not-an-image');
  }
}

/** Resizes `file` upright (EXIF orientation honoured) and reads its capture date. */
export async function preparePhoto(file: Blob): Promise<PreparedPhoto> {
  if (file.type !== '' && !file.type.startsWith('image/')) throw new PhotoError('not-an-image');
  const takenAt = readCaptureDate(await file.slice(0, EXIF_SCAN_BYTES).arrayBuffer());

  const bitmap = await decode(file);
  let full: HTMLCanvasElement | null = null;
  let thumb: HTMLCanvasElement | null = null;
  try {
    if (!bitmap.width || !bitmap.height) throw new PhotoError('not-an-image');
    const size = fit(bitmap.width, bitmap.height, FULL_EDGE);
    full = draw(bitmap, size);
    bitmap.close();
    thumb = draw(full, fit(size.width, size.height, THUMB_EDGE));
    const fullBytes = await encode(full, FULL_QUALITY);
    release(full);
    const thumbBytes = await encode(thumb, THUMB_QUALITY);
    return { full: fullBytes, thumb: thumbBytes, width: size.width, height: size.height, takenAt };
  } finally {
    bitmap.close(); // a no-op when already closed
    release(full);
    release(thumb);
  }
}
