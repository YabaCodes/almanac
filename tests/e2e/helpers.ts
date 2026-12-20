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

/** Creates a daily count or minutes habit through the Habits screen (`unit` only for counts). */
export async function createCountHabit(page: Page, name: string, kind: 'Count' | 'Minutes', target: string, unit = ''): Promise<void> {
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByRole('radio', { name: kind }).check();
  await page.getByLabel('Target').fill(target);
  if (unit) await page.getByLabel('Unit').fill(unit);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: name })).toBeVisible();
}

/** Creates a daily streak habit (held / slipped) through the Habits screen. */
export async function createStreakHabit(page: Page, name: string): Promise<void> {
  await page.goto('/almanac/#/habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByRole('radio', { name: /^Streak/ }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: name })).toBeVisible();
}

/** The app's day `offset` days from today, by the browser's clock and zone and the 04:00 rollover. */
export function appDay(page: Page, offset = 0): Promise<string> {
  return page.evaluate((n) => {
    const d = new Date(Date.now() - 4 * 3_600_000);
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, offset);
}

/** A habit's id, read from the app's database by its name. */
export function habitId(page: Page, name: string): Promise<string> {
  return page.evaluate((n) => new Promise<string>((resolve, reject) => {
    const open = indexedDB.open('almanac');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const req = open.result.transaction('habits').objectStore('habits').getAll();
      req.onsuccess = () => {
        open.result.close();
        const h = (req.result as { id: string; name: string }[]).find((x) => x.name === n);
        if (h) resolve(h.id); else reject(new Error(`no habit ${n}`));
      };
    };
  }), name);
}

/**
 * Puts rows straight into the app's database, each with an outbox row, as the app's own writes do (for things
 * with no editor yet, such as rhythm blocks and money goals). Reload afterwards: the app does not see these writes.
 */
export async function seedRows(page: Page, table: 'plans' | 'entries' | 'habits' | 'habitSchedules', rows: Record<string, unknown>[]): Promise<void> {
  await expect.poll(() => page.evaluate(async () => (await indexedDB.databases()).some((d) => d.name === 'almanac' && (d.version ?? 0) >= 30))).toBe(true);
  await page.evaluate(({ table: t, rows: list }) => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('almanac');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const idb = open.result;
      const tx = idb.transaction([t, 'outbox'], 'readwrite');
      const now = new Date().toISOString();
      for (const r of list) {
        tx.objectStore(t).put({ createdAt: now, updatedAt: now, deletedAt: null, ...r });
        tx.objectStore('outbox').add({ table: t, rowId: r.id, queuedAt: now });
      }
      tx.oncomplete = () => { idb.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }), { table, rows });
}

/** A plan row (rhythm block, money goal, …) for `seedRows`. */
export function planRow(id: string, kind: string, title: string, data: Record<string, unknown>, sort = 1): Record<string, unknown> {
  return { id, kind, title, data, sort, archivedAt: null };
}

/** Opens the + menu (the tab bar's, or the rail's on a wide screen) and returns its sheet. */
export async function openAddMenu(page: Page) {
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  const menu = page.getByRole('dialog', { name: 'Add', exact: true });
  await expect(menu).toBeVisible();
  return menu;
}

/** + → Note: opens the quick-capture sheet and returns its text box. */
export async function openCapture(page: Page) {
  const menu = await openAddMenu(page);
  await menu.getByRole('button', { name: /^Note/ }).click();
  return page.getByLabel('What happened?');
}
