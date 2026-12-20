import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { readCaptureDate } from '../../src/photos/exif';
import { jpegWithExif } from './jpegBytes';

const SHOT = '2026:12:19 18:42:07';

test('reads DateTimeOriginal from a little-endian (II) EXIF block', () => {
  expect(readCaptureDate(jpegWithExif({ order: 'II', dateTimeOriginal: SHOT }))).toBe('2026-12-19T18:42:07');
});

test('reads DateTimeOriginal from a big-endian (MM) EXIF block', () => {
  expect(readCaptureDate(jpegWithExif({ order: 'MM', dateTimeOriginal: SHOT }))).toBe('2026-12-19T18:42:07');
});

test('walks past an APP0 segment to the EXIF block', () => {
  expect(readCaptureDate(jpegWithExif({ app0: true, dateTimeOriginal: SHOT }))).toBe('2026-12-19T18:42:07');
});

test('DateTimeOriginal wins over DateTime; DateTime is the fallback', () => {
  const both = jpegWithExif({ order: 'MM', dateTime: '2027:01:02 09:00:00', dateTimeOriginal: SHOT });
  expect(readCaptureDate(both)).toBe('2026-12-19T18:42:07');
  expect(readCaptureDate(jpegWithExif({ dateTime: '2027:01:02 09:00:00' }))).toBe('2027-01-02T09:00:00');
});

test('no date, a blank date or an impossible date is null', () => {
  expect(readCaptureDate(jpegWithExif({}))).toBeNull();
  expect(readCaptureDate(jpegWithExif({ dateTimeOriginal: '0000:00:00 00:00:00' }))).toBeNull();
  expect(readCaptureDate(jpegWithExif({ dateTimeOriginal: '2026:02:30 10:00:00' }))).toBeNull();
  expect(readCaptureDate(jpegWithExif({ dateTimeOriginal: '2026:12:19 25:00:00' }))).toBeNull();
});

test('a PNG header is null', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  expect(readCaptureDate(png.buffer)).toBeNull();
});

test('empty and random bytes are null and never throw', () => {
  expect(readCaptureDate(new ArrayBuffer(0))).toBeNull();
  let seed = 12345;
  const next = () => { seed = (seed * 1103515245 + 12345) % 2 ** 31; return seed & 0xff; };
  for (let i = 0; i < 300; i++) {
    const bytes = new Uint8Array(4 + (i % 97)).map(next);
    if (i % 2 === 0) bytes.set([0xff, 0xd8, 0xff, 0xe1]); // looks like a JPEG with EXIF, then noise
    expect(() => readCaptureDate(bytes.buffer)).not.toThrow();
    expect(readCaptureDate(bytes.buffer)).toBeNull();
  }
});

test('an EXIF block cut short at any point is null, never a throw or a partial date', () => {
  for (const order of ['II', 'MM'] as const) {
    const whole = new Uint8Array(jpegWithExif({ order, dateTimeOriginal: SHOT }));
    // The date's last digit sits just before its NUL; any cut before it must give null.
    const lastDigit = whole.lastIndexOf('7'.charCodeAt(0));
    for (let n = 0; n < whole.length; n++) {
      const cut = whole.slice(0, n).buffer;
      expect(() => readCaptureDate(cut)).not.toThrow();
      expect(readCaptureDate(cut)).toBe(n > lastDigit ? '2026-12-19T18:42:07' : null);
    }
  }
});

test('reads the date from a real encoder-written JPEG (the e2e fixture)', () => {
  const file = readFileSync('tests/fixtures/photo.jpg');
  const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  expect(readCaptureDate(bytes)).toBe('2026-12-19T18:42:07');
});
