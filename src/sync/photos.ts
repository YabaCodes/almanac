/**
 * Photo files between this device and the private `photos` bucket. Photos never ride in the row outbox:
 * after each row push, every photo whose `uploadedAt` is still null goes up (thumbnail, then full image);
 * a photo this device doesn't have is downloaded when a screen shows it.
 * Paths: `<user id>/<photo id>/thumb.jpg` and `<user id>/<photo id>/full.jpg`.
 */
import type { AlmanacDB } from '../data/db';
import { pendingPhotos } from '../data/repo';
import { RemoteError, type Remote } from './remote';

export type PhotoVariant = 'thumb' | 'full';

export function photoPath(userId: string, photoId: string, variant: PhotoVariant): string {
  return `${userId}/${photoId}/${variant}.jpg`;
}

/**
 * Uploads every waiting photo that has both its thumbnail and its full image on this device, then marks it
 * uploaded. A photo that fails stays waiting for the next run; the rest still go.
 */
export async function pushPhotos(database: AlmanacDB, remote: Remote): Promise<{ uploaded: number; failed: number }> {
  const waiting = await pendingPhotos(database);
  if (waiting.length === 0) return { uploaded: 0, failed: 0 };
  const userId = await remote.userId();
  if (userId === null) throw new RemoteError('No signed-in user to upload photos for', true);
  let uploaded = 0;
  let failed = 0;
  for (const photo of waiting) {
    const full = await database.photoFull.get(photo.id);
    if (photo.thumb === null || !full) continue; // nothing complete to send from this device
    try {
      await remote.uploadPhoto(photoPath(userId, photo.id, 'thumb'), photo.thumb);
      await remote.uploadPhoto(photoPath(userId, photo.id, 'full'), full.bytes);
      await database.photos.update(photo.id, { uploadedAt: new Date().toISOString() });
      uploaded++;
    } catch (err) {
      console.warn('Almanac photo upload failed; it will retry', photo.id, err);
      failed++;
    }
  }
  return { uploaded, failed };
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
