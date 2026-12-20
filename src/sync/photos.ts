/**
 * Photo files between this device and the private `photos` bucket. Photos never ride in the row outbox:
 * at the end of each sync run, photos whose `uploadedAt` is still null go up (thumbnail, then full image), at most
 * `PHOTOS_PER_RUN` a run; a photo this device doesn't have is downloaded when a screen shows it.
 * Paths: `<user id>/<photo id>/thumb.jpg` and `<user id>/<photo id>/full.jpg`.
 */
import { PHOTO_HELD_PREFIX, type AlmanacDB } from '../data/db';
import { pendingPhotos } from '../data/repo';
import { isObjectRefusal, RemoteError, type Remote } from './remote';

export type PhotoVariant = 'thumb' | 'full';

/** At most this many photos are tried in one sync run; the rest wait for the next run. */
export const PHOTOS_PER_RUN = 8;

/** How a run's uploads went. `more`: photos are still waiting because this run reached its limit. */
export interface PhotoPush { uploaded: number; failed: number; more: boolean }

export function photoPath(userId: string, photoId: string, variant: PhotoVariant): string {
  return `${userId}/${photoId}/${variant}.jpg`;
}

/**
 * Uploads waiting photos that have both their thumbnail and their full image on this device, in the order they
 * were added, at most `limit` of them, and marks each one uploaded.
 * - The server refusing one file (HTTP 400 / 413 / 415) holds that photo (`photo-held:<id>`), so it isn't sent on
 *   every run (a full resync or signing out gives it another try), and the next photo goes.
 * - Any other failure (no connection, a timeout, a server error, the session) stops the run there: the photos
 *   left wait for the next run instead of each failing in turn.
 */
export async function pushPhotos(database: AlmanacDB, remote: Remote, limit = PHOTOS_PER_RUN): Promise<PhotoPush> {
  const held = new Set((await database.meta.where('key').startsWith(PHOTO_HELD_PREFIX).primaryKeys())
    .map((key) => key.slice(PHOTO_HELD_PREFIX.length)));
  const waiting = (await pendingPhotos(database)).filter((p) => !held.has(p.id) && p.thumb !== null);
  if (waiting.length === 0) return { uploaded: 0, failed: 0, more: false };
  const userId = await remote.userId();
  if (userId === null) throw new RemoteError('No signed-in user to upload photos for', true);
  let uploaded = 0;
  let failed = 0;
  let tried = 0;
  for (const photo of waiting) {
    if (tried === limit) return { uploaded, failed, more: true };
    const full = await database.photoFull.get(photo.id);
    if (photo.thumb === null || !full) continue; // nothing complete to send from this device
    tried++;
    try {
      await remote.uploadPhoto(photoPath(userId, photo.id, 'thumb'), photo.thumb);
      await remote.uploadPhoto(photoPath(userId, photo.id, 'full'), full.bytes);
      await database.photos.update(photo.id, { uploadedAt: new Date().toISOString() });
      uploaded++;
    } catch (err) {
      failed++;
      if (!isObjectRefusal(err)) {
        console.warn('Almanac photo upload stopped; the photos left wait for the next sync', photo.id, err);
        return { uploaded, failed, more: false };
      }
      console.warn('Almanac photo refused by the server; held until a full resync', photo.id, err);
      await database.meta.put({ key: `${PHOTO_HELD_PREFIX}${photo.id}`, value: { code: err.code || String(err.status) } });
    }
  }
  return { uploaded, failed, more: false };
}

/**
 * Downloads one photo's thumbnail or full image and keeps it on this device: the thumbnail on its `photos` row
 * (created, already uploaded, if this device has none), the full image in `photoFull`. Bytes already here are
 * kept. Returns the downloaded bytes, or null when the server has none (stored nothing).
 */
export async function fetchPhoto(
  database: AlmanacDB, remote: Remote, photoId: string, entryId: string, variant: PhotoVariant,
): Promise<ArrayBuffer | null> {
  const userId = await remote.userId();
  if (userId === null) return null;
  const bytes = await remote.downloadPhoto(photoPath(userId, photoId, variant));
  if (bytes === null) return null;
  if (variant === 'full') {
    await database.transaction('rw', database.photoFull, async () => {
      if (!(await database.photoFull.get(photoId))) await database.photoFull.add({ id: photoId, bytes });
    });
    return bytes;
  }
  await database.transaction('rw', database.photos, async () => {
    const row = await database.photos.get(photoId);
    if (row) {
      if (row.thumb === null) await database.photos.update(photoId, { thumb: bytes });
      return;
    }
    const now = new Date().toISOString();
    await database.photos.add({
      // Only the files sync: width, height and capture time stay with the device that took the photo.
      id: photoId, entryId, thumb: bytes, width: 0, height: 0, takenAt: null,
      createdAt: now, uploadedAt: now, deletedAt: null,
    });
  });
  return bytes;
}
