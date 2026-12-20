/** Builds minimal JPEG byte streams with an EXIF block, for the EXIF and photo tests. */

export interface ExifSpec {
  order?: 'II' | 'MM';
  /** Tag 0x0132 in IFD0, e.g. '2026:12:19 18:42:07'. */
  dateTime?: string;
  /** Tag 0x9003 in the Exif IFD. */
  dateTimeOriginal?: string;
  /** Put a JFIF APP0 segment before the EXIF APP1, as many cameras and editors do. */
  app0?: boolean;
}

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

/** The TIFF structure inside the EXIF APP1 segment. */
export function tiff({ order = 'II', dateTime, dateTimeOriginal }: ExifSpec): Uint8Array {
  const le = order === 'II';
  const n0 = (dateTime ? 1 : 0) + (dateTimeOriginal ? 1 : 0);
  const ifd0 = 8;
  const exifIfd = ifd0 + 2 + 12 * n0 + 4;
  const data = exifIfd + (dateTimeOriginal ? 2 + 12 + 4 : 0);
  const dtAt = data;
  const dtoAt = data + (dateTime ? 20 : 0);
  const size = dtoAt + (dateTimeOriginal ? 20 : 0);
  const buf = new Uint8Array(size);
  const v = new DataView(buf.buffer);
  buf.set(ascii(order), 0);
  v.setUint16(2, 42, le);
  v.setUint32(4, ifd0, le);

  const entry = (at: number, tag: number, type: number, count: number, value: number) => {
    v.setUint16(at, tag, le);
    v.setUint16(at + 2, type, le);
    v.setUint32(at + 4, count, le);
    v.setUint32(at + 8, value, le);
  };
  v.setUint16(ifd0, n0, le);
  let e = ifd0 + 2;
  if (dateTime) { entry(e, 0x0132, 2, 20, dtAt); e += 12; }
  if (dateTimeOriginal) { entry(e, 0x8769, 4, 1, exifIfd); e += 12; }
  v.setUint32(e, 0, le);
  if (dateTimeOriginal) {
    v.setUint16(exifIfd, 1, le);
    entry(exifIfd + 2, 0x9003, 2, 20, dtoAt);
    v.setUint32(exifIfd + 14, 0, le);
    buf.set([...ascii(dateTimeOriginal), 0], dtoAt);
  }
  if (dateTime) buf.set([...ascii(dateTime), 0], dtAt);
  return buf;
}

/** A JPEG: SOI, optional APP0, APP1 with `Exif\0\0` + TIFF, a tiny SOS, EOI. */
export function jpegWithExif(spec: ExifSpec): ArrayBuffer {
  const t = tiff(spec);
  const app1Len = 2 + 6 + t.length;
  const parts: number[] = [0xff, 0xd8];
  if (spec.app0) parts.push(0xff, 0xe0, 0x00, 0x10, ...ascii('JFIF'), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0);
  parts.push(0xff, 0xe1, app1Len >> 8, app1Len & 0xff, ...ascii('Exif'), 0, 0, ...t);
  parts.push(0xff, 0xda, 0x00, 0x04, 0x00, 0x00, 0x12, 0x34, 0xff, 0xd9);
  return new Uint8Array(parts).buffer;
}
