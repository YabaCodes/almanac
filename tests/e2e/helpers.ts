import { expect, type Page } from '@playwright/test';

/** Creates a daily, done-kind habit through the Habits screen. */
export async function createHabitViaUi(page: Page, name: string, icon = 'Dumbbell'): Promise<void> {
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByRole('radio', { name: icon }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: name })).toBeVisible();
}

/**
 * Puts a moment with one photo straight into the app's database (capture no longer takes photos, but moments that
 * already have them must still show). The page must have been opened once so the database exists.
 */
export async function seedPhotoMoment(page: Page, jpeg: number[], opts: { text: string; day: string; time?: string }): Promise<void> {
  // Opening the database before the app has created it would create an empty one: wait until it is there.
  await expect.poll(() => page.evaluate(async () => (await indexedDB.databases()).some((d) => d.name === 'almanac' && (d.version ?? 0) > 1))).toBe(true);
  await page.evaluate(async ({ bytes, text, day, time }) => {
    // A small real JPEG for the thumbnail, so it is smaller than the full image.
    const canvas = document.createElement('canvas');
    canvas.width = 12; canvas.height = 16;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#c33'; ctx.fillRect(0, 0, 12, 16);
    const thumbBlob = await new Promise<Blob>((ok) => canvas.toBlob((b) => ok(b!), 'image/jpeg', 0.5));
    const thumb = await thumbBlob.arrayBuffer();
    await new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('almanac');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const idb = open.result;
      const tx = idb.transaction(['entries', 'photos', 'photoFull', 'outbox'], 'readwrite');
      const buf = new Uint8Array(bytes).buffer;
      const now = new Date().toISOString();
      const entryId = `seed-entry-${text.replace(/\W/g, '')}`;
      const photoId = `seed-photo-${text.replace(/\W/g, '')}`;
      tx.objectStore('entries').add({
        id: entryId, type: 'moment', day, time: time ?? '12:00', tz: 'Asia/Taipei', text, tags: [], people: [], place: null,
        photoIds: [photoId], goalIds: [], habitId: null, value: null, extra: {}, createdAt: now, updatedAt: now, deletedAt: null,
      });
      tx.objectStore('photos').add({
        id: photoId, entryId, thumb, width: 300, height: 400, takenAt: null, createdAt: now, uploadedAt: null, deletedAt: null,
      });
      tx.objectStore('photoFull').add({ id: photoId, bytes: buf });
      tx.objectStore('outbox').add({ table: 'entries', rowId: entryId, queuedAt: now });
      tx.oncomplete = () => { idb.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
    });
  }, { bytes: jpeg, ...opts });
}
