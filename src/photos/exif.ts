/**
 * The capture date of a JPEG from its EXIF block. Hand-written and bounds-checked: any byte stream,
 * however short or broken, gives a date or null and never throws.
 */

const DATE_TIME = 0x0132;
const EXIF_IFD = 0x8769;
const DATE_TIME_ORIGINAL = 0x9003;
const ASCII = 2;
const EXIF_DATE = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;

/**
 * EXIF `DateTimeOriginal` (falling back to `DateTime`) as local `'YYYY-MM-DDTHH:MM:SS'`; null for anything
 * that is not a JPEG, has no EXIF, or holds no valid date. Works on the first part of a file too: an EXIF
 * block cut off after its date still answers.
 */
export function readCaptureDate(bytes: ArrayBuffer): string | null {
  try {
    return fromJpeg(new DataView(bytes));
  } catch {
    return null;
  }
}

function fromJpeg(v: DataView): string | null {
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null;
  let p = 2;
  while (p + 4 <= v.byteLength) {
    if (v.getUint8(p) !== 0xff) return null;
    const marker = v.getUint8(p + 1);
    if (marker === 0xff) { p += 1; continue; } // fill byte
    if (marker === 0xda || marker === 0xd9) return null; // image data or end: metadata comes before these
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) { p += 2; continue; } // no length field
    const length = v.getUint16(p + 2);
    if (length < 2) return null;
    const start = p + 4;
    const end = p + 2 + length;
    if (marker === 0xe1 && isExifHeader(v, start)) {
      const tiffStart = start + 6;
      const stop = Math.min(end, v.byteLength);
      return tiffStart < stop ? fromTiff(new DataView(v.buffer, v.byteOffset + tiffStart, stop - tiffStart)) : null;
    }
    p = end;
  }
  return null;
}

/** `Exif\0\0` at `at`. */
function isExifHeader(v: DataView, at: number): boolean {
  if (at + 6 > v.byteLength) return false;
  return v.getUint32(at) === 0x45786966 && v.getUint16(at + 4) === 0;
}

function fromTiff(t: DataView): string | null {
  if (t.byteLength < 8) return null;
  const order = t.getUint16(0);
  if (order !== 0x4949 && order !== 0x4d4d) return null;
  const le = order === 0x4949;
  if (t.getUint16(2, le) !== 42) return null;
  const ifd0 = t.getUint32(4, le);

  const exifPointer = findTag(t, ifd0, EXIF_IFD, le);
  if (exifPointer !== null && exifPointer + 12 <= t.byteLength) {
    const exifIfd = t.getUint32(exifPointer + 8, le);
    const original = findTag(t, exifIfd, DATE_TIME_ORIGINAL, le);
    const date = original === null ? null : readDate(t, original, le);
    if (date) return date;
  }
  const plain = findTag(t, ifd0, DATE_TIME, le);
  return plain === null ? null : readDate(t, plain, le);
}

/** Offset of the 12-byte IFD entry for `tag` in the IFD at `ifd`, or null. */
function findTag(t: DataView, ifd: number, tag: number, le: boolean): number | null {
  if (ifd < 8 || ifd + 2 > t.byteLength) return null;
  const count = t.getUint16(ifd, le);
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > t.byteLength) return null;
    if (t.getUint16(entry, le) === tag) return entry;
  }
  return null;
}

/** An ASCII `YYYY:MM:DD HH:MM:SS` value that names a real moment, as `YYYY-MM-DDTHH:MM:SS`. */
function readDate(t: DataView, entry: number, le: boolean): string | null {
  if (t.getUint16(entry + 2, le) !== ASCII) return null;
  const count = t.getUint32(entry + 4, le);
  if (count < 19) return null;
  const at = t.getUint32(entry + 8, le); // 19+ bytes never fit inline, so this is an offset
  if (at + 19 > t.byteLength) return null;
  let s = '';
  for (let i = 0; i < 19; i++) s += String.fromCharCode(t.getUint8(at + i));
  const m = EXIF_DATE.exec(s);
  if (!m) return null;
  const [y, mo, d, h, mi, se] = m.slice(1).map(Number);
  if (y < 1 || h > 23 || mi > 59 || se > 59) return null;
  const date = new Date(0);
  date.setUTCFullYear(y, mo - 1, d);
  if (date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`;
}
