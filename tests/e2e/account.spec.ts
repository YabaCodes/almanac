/**
 * Settings › Account. Nothing here reaches the real Supabase project: every request that leaves
 * localhost is intercepted, answered from a stub (auth and REST) or aborted.
 */
import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { createHabitViaUi } from './helpers';

test.use({ serviceWorkers: 'block' });

/** `raw` is the request body's bytes (uploads); `body` the same parsed as JSON where it is JSON. */
interface Call { method: string; url: URL; headers: Record<string, string>; body: unknown; raw: Buffer | null }
/** `body` (with `contentType`) answers with bytes instead of `json`. */
interface Reply { status: number; json?: unknown; body?: Buffer; contentType?: string; headers?: Record<string, string> }
type Handler = (call: Call) => Reply | undefined | Promise<Reply | undefined>;

/** Intercepts every off-machine request; Supabase calls go to `handle`, anything else is aborted. */
async function stubServer(page: Page, handle: Handler = () => undefined): Promise<Call[]> {
  const calls: Call[] = [];
  await page.route((url) => url.hostname !== 'localhost', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (!url.hostname.endsWith('.supabase.co')) return route.abort();
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'access-control-allow-headers': req.headers()['access-control-request-headers'] ?? '*',
      'access-control-expose-headers': '*',
    };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    let body: unknown = null;
    try { body = req.postDataJSON(); } catch { body = req.postData(); }
    const call = { method: req.method(), url, headers: req.headers(), body, raw: req.postDataBuffer() };
    calls.push(call);
    const reply = (await handle(call)) ?? { status: 500, json: { message: 'unexpected request in test' } };
    return route.fulfill({
      status: reply.status, headers: { ...cors, ...reply.headers }, contentType: reply.contentType ?? 'application/json',
      body: reply.body ?? (reply.json === undefined ? '' : JSON.stringify(reply.json)),
    });
  });
  return calls;
}

const b64url = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const USER = { id: '11111111-2222-4333-8444-555555555555', aud: 'authenticated', role: 'authenticated', email: 'yaba@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-12-20T00:00:00Z' };
function sessionReply(): Reply {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const token = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ sub: USER.id, role: 'authenticated', exp, email: USER.email })}.c2ln`;
  return { status: 200, json: { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'refresh-1', user: USER } };
}
const authError = (status: number, code: string, msg: string): Reply =>
  ({ status, json: { code, msg }, headers: { 'x-supabase-api-version': '2024-01-01' } });

/** Signs in on the Account card against the stub and waits for the first sync to finish. */
async function signIn(card: Locator) {
  await card.getByLabel('Email').fill('yaba@example.com');
  await card.getByLabel('Password').fill('the-password');
  await card.getByRole('button', { name: 'Sign in' }).click();
  await expect(card.getByText('yaba@example.com')).toBeVisible();
  await expect(card.getByRole('status')).toHaveText('Last synced just now');
}

async function openAccount(page: Page) {
  await page.goto('/almanac/#/settings');
  const card = page.getByRole('region', { name: 'Account' });
  await expect(card.getByLabel('Email')).toBeVisible();
  return card;
}

async function openAccountSignedIn(page: Page) {
  await page.goto('/almanac/#/settings');
  const card = page.getByRole('region', { name: 'Account' });
  await expect(card.getByText('yaba@example.com')).toBeVisible();
  return card;
}

test('signed out, the Account card offers email and password, and loading it calls no server', async ({ page }) => {
  const calls = await stubServer(page);
  const card = await openAccount(page);
  const email = card.getByLabel('Email');
  const password = card.getByLabel('Password');
  await expect(email).toHaveAttribute('type', 'email');
  await expect(email).toHaveAttribute('autocomplete', 'username');
  await expect(password).toHaveAttribute('type', 'password');
  await expect(password).toHaveAttribute('autocomplete', 'current-password');
  await expect(card.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Create account' })).toBeVisible();
  for (const control of [email, password, card.getByRole('button', { name: 'Sign in' }), card.getByRole('button', { name: 'Create account' })]) {
    expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await page.waitForTimeout(1500); // auto-sync has started by now
  expect(calls).toEqual([]);
});

test('missing email or password is named in plain words', async ({ page }) => {
  await stubServer(page);
  const card = await openAccount(page);
  await card.getByRole('button', { name: 'Sign in' }).click();
  await expect(card.getByRole('alert')).toHaveText('Enter your email.');
  await card.getByLabel('Email').fill('yaba@example.com');
  await card.getByRole('button', { name: 'Sign in' }).click();
  await expect(card.getByRole('alert')).toHaveText('Enter your password.');
});

test('a wrong password reads in plain words', async ({ page }) => {
  await stubServer(page, (c) => (c.url.pathname === '/auth/v1/token'
    ? authError(400, 'invalid_credentials', 'Invalid login credentials') : undefined));
  const card = await openAccount(page);
  await card.getByLabel('Email').fill('yaba@example.com');
  await card.getByLabel('Password').fill('not-the-password');
  await card.getByLabel('Password').press('Enter');
  await expect(card.getByRole('alert')).toHaveText("That email and password don't match.");
  await expect(card.getByLabel('Email')).toHaveValue('yaba@example.com');
});

test('Create account asks for a new password while creating; an existing account reads in plain words', async ({ page }) => {
  let answer!: () => void;
  const answered = new Promise<void>((r) => { answer = r; });
  const calls = await stubServer(page, async (c) => {
    if (c.url.pathname !== '/auth/v1/signup') return undefined;
    await answered;
    return authError(422, 'user_already_exists', 'User already registered');
  });
  const card = await openAccount(page);
  await card.getByLabel('Email').fill('yaba@example.com');
  await card.getByLabel('Password').fill('a-long-new-password');
  await card.getByRole('button', { name: 'Create account' }).click();
  await expect(card.getByLabel('Password')).toHaveAttribute('autocomplete', 'new-password');
  await expect(card.getByRole('button', { name: 'Create account' })).toBeDisabled();
  answer();
  await expect(card.getByRole('alert')).toHaveText('An account with this email already exists. Sign in instead.');
  await expect(card.getByLabel('Password')).toHaveAttribute('autocomplete', 'current-password');
  await expect(card.getByRole('button', { name: 'Create account' })).toBeEnabled();
  expect(calls.map((c) => c.url.pathname)).toEqual(['/auth/v1/signup']);
  expect(calls[0].body).toMatchObject({ email: 'yaba@example.com', password: 'a-long-new-password' });
});

test('signed in against a stub server: pushes, pulls, shows status, signs out', async ({ page }) => {
  const serverHabit = {
    id: '01JSERVERHABIT000000000000', name: 'Swim', icon: 'droplet', color: null, kind: 'done', target: null,
    unit: null, sort: 9, archived_at: null, created_at: '2026-12-01T00:00:00+00:00', updated_at: '2026-12-01T00:00:00+00:00',
    deleted_at: null, user_id: USER.id, synced_at: '2027-01-01T00:00:00.123456+00:00',
  };
  let habitPulls = 0;
  let issued = '';
  const calls = await stubServer(page, (c) => {
    const p = c.url.pathname;
    if (p === '/auth/v1/token') {
      const reply = sessionReply();
      issued = (reply.json as { access_token: string }).access_token;
      return reply;
    }
    if (p === '/auth/v1/logout') return { status: 204 };
    if (p.startsWith('/rest/v1/') && c.method === 'POST') return { status: 201 };
    if (p === '/rest/v1/habits' && c.method === 'GET') return { status: 200, json: habitPulls++ === 0 ? [serverHabit] : [] };
    if (p.startsWith('/rest/v1/') && c.method === 'GET') return { status: 200, json: [] };
    return undefined;
  });
  await createHabitViaUi(page, 'Train'); // queued locally before any sign-in
  const card = await openAccount(page);
  await card.getByLabel('Email').fill('yaba@example.com');
  await card.getByLabel('Password').fill('the-password');
  await card.getByRole('button', { name: 'Sign in' }).click();

  await expect(card.getByText('yaba@example.com')).toBeVisible();
  await expect(card.getByRole('status')).toHaveText('Last synced just now');
  await expect(card.getByLabel('Email')).toHaveCount(0);
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys).toContain('almanac-auth');
  expect(keys.filter((k) => !k.startsWith('almanac-'))).toEqual([]); // stays in its lane on the shared origin

  const rest = calls.filter((c) => c.url.pathname.startsWith('/rest/v1/'));
  expect(rest.length).toBeGreaterThan(0);
  for (const c of rest) expect(c.headers.authorization).toBe(`Bearer ${issued}`); // the session, not the public key
  const pushHabits = rest.find((c) => c.method === 'POST' && c.url.pathname === '/rest/v1/habits')!;
  expect(pushHabits.url.searchParams.get('on_conflict')).toBe('id');
  expect(pushHabits.headers.prefer).toContain('resolution=merge-duplicates');
  const pushed = pushHabits.body as Record<string, unknown>[];
  expect(pushed.map((r) => r.name)).toEqual(['Train']);
  expect(Object.keys(pushed[0])).not.toContain('user_id');
  expect(Object.keys(pushed[0])).not.toContain('synced_at');
  expect(rest.some((c) => c.method === 'POST' && c.url.pathname === '/rest/v1/habit_schedules')).toBe(true);
  const firstPull = rest.find((c) => c.method === 'GET' && c.url.pathname === '/rest/v1/habits')!;
  expect(firstPull.url.searchParams.get('order')).toBe('synced_at.asc,id.asc');
  expect(firstPull.url.searchParams.get('limit')).toBe('500');
  expect(firstPull.url.searchParams.has('synced_at')).toBe(false);

  // An automatic sync (focus, online, after writes) may already have pulled again; count from here.
  const pullsBefore = habitPulls;
  await card.getByRole('button', { name: 'Sync now' }).click();
  await expect.poll(() => habitPulls).toBeGreaterThan(pullsBefore);
  const secondPull = calls.filter((c) => c.method === 'GET' && c.url.pathname === '/rest/v1/habits')[pullsBefore];
  expect(secondPull.url.searchParams.get('synced_at')).toBe('gt.2026-12-31T23:55:00.123Z'); // cursor minus five minutes

  await page.goto('/almanac/#/habits');
  await expect(page.getByRole('listitem').filter({ hasText: 'Swim' })).toBeVisible(); // the pulled row
  await page.goto('/almanac/#/settings');
  await expect(card.getByText('yaba@example.com')).toBeVisible();

  await card.getByRole('button', { name: 'Sign out' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('Sign out? Your data stays on this device.');
  await dialog.getByRole('button', { name: 'Sign out' }).click();
  await expect(card.getByLabel('Email')).toBeVisible();
  expect(calls.some((c) => c.url.pathname === '/auth/v1/logout' && c.url.searchParams.get('scope') === 'local')).toBe(true);
  await page.goto('/almanac/#/habits');
  await expect(page.getByRole('listitem').filter({ hasText: 'Train' })).toBeVisible(); // data stays
});

test('a server that refuses a signed-in account says so on the card and keeps it signed in', async ({ page }) => {
  await stubServer(page, (c) => {
    const p = c.url.pathname;
    if (p === '/auth/v1/token') return sessionReply();
    if (p.startsWith('/rest/v1/') && c.method === 'POST') {
      return { status: 403, json: { code: '42501', message: 'new row violates row-level security policy for table "habits"', details: null, hint: null } };
    }
    if (p.startsWith('/rest/v1/') && c.method === 'GET') return { status: 200, json: [] };
    return undefined;
  });
  await createHabitViaUi(page, 'Train');
  const card = await openAccount(page);
  await card.getByLabel('Email').fill('yaba@example.com');
  await card.getByLabel('Password').fill('the-password');
  await card.getByRole('button', { name: 'Sign in' }).click();
  await expect(card.getByRole('status')).toHaveText("The server refused this account's changes. Sign out and in again.");
  await expect(card.getByText('yaba@example.com')).toBeVisible();
  await expect(card.getByRole('button', { name: 'Sign out' })).toBeVisible();
});

test('signed in, the restore prompt says that newer account data comes back on the next sync', async ({ page }) => {
  await stubServer(page, (c) => {
    const p = c.url.pathname;
    if (p === '/auth/v1/token') return sessionReply();
    if (p.startsWith('/rest/v1/') && c.method === 'POST') return { status: 201 };
    if (p.startsWith('/rest/v1/') && c.method === 'GET') return { status: 200, json: [] };
    return undefined;
  });
  const card = await openAccount(page);
  await card.getByLabel('Email').fill('yaba@example.com');
  await card.getByLabel('Password').fill('the-password');
  await card.getByRole('button', { name: 'Sign in' }).click();
  await expect(card.getByText('yaba@example.com')).toBeVisible();
  const backup = JSON.stringify({ app: 'almanac', format: 1, tables: { entries: [], habits: [], habitSchedules: [] } });
  await page.getByLabel('Restore from file').setInputFiles({ name: 'ok.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await expect(page.getByRole('alertdialog')).toHaveText(
    /^Replace everything on this device with this backup\? Anything saved to your account after this backup will come back on the next sync\./,
  );
});

test('a row the server refuses is named on the card while the rest syncs; Full resync retries it', async ({ page }) => {
  let refuse = true;
  const calls = await stubServer(page, (c) => {
    const p = c.url.pathname;
    if (p === '/auth/v1/token') return sessionReply();
    if (p === '/rest/v1/habits' && c.method === 'POST') {
      const rows = c.body as { name: string }[];
      return refuse && rows.some((r) => r.name === 'Poison')
        ? { status: 400, json: { code: '23514', message: 'new row for relation "habits" violates check constraint', details: null, hint: null } }
        : { status: 201 };
    }
    if (p.startsWith('/rest/v1/') && c.method === 'POST') return { status: 201 };
    if (p.startsWith('/rest/v1/') && c.method === 'GET') return { status: 200, json: [] };
    return undefined;
  });
  await createHabitViaUi(page, 'Good');
  await createHabitViaUi(page, 'Poison');
  const card = await openAccount(page);
  await card.getByLabel('Email').fill('yaba@example.com');
  await card.getByLabel('Password').fill('the-password');
  await card.getByRole('button', { name: 'Sign in' }).click();
  await expect(card.getByText("1 item couldn't sync")).toBeVisible();
  await expect(card.getByRole('status')).toHaveText('Last synced just now');
  const accepted = calls.filter((c) => c.method === 'POST' && c.url.pathname === '/rest/v1/habits' && !(c.body as { name: string }[]).some((r) => r.name === 'Poison'));
  expect(accepted.flatMap((c) => (c.body as { name: string }[]).map((r) => r.name))).toEqual(['Good']);
  expect(calls.some((c) => c.method === 'GET' && c.url.pathname === '/rest/v1/entries')).toBe(true); // the pull still ran

  refuse = false; // the server side is fixed
  await card.getByRole('button', { name: 'Full resync' }).click();
  await expect(card.getByText("1 item couldn't sync")).toHaveCount(0);
  const resent = calls.filter((c) => c.method === 'POST' && c.url.pathname === '/rest/v1/habits').at(-1)!;
  expect((resent.body as { name: string }[]).map((r) => r.name)).toEqual(['Poison']);
});

// ---------- photos ----------

const PHOTO = 'tests/fixtures/photo.jpg';
const PHOTO_PREFIX = `/storage/v1/object/photos/${USER.id}/`;
const isUpload = (c: Call) => c.url.pathname.startsWith('/storage/v1/object/photos/') && (c.method === 'POST' || c.method === 'PUT');
const isRowSync = (c: Call) => c.url.pathname.startsWith('/rest/v1/');

/** The server side of the row tables that the photo tests don't look at. */
function rowsAndAuth(c: Call, entries: unknown[] = []): Reply | undefined {
  const p = c.url.pathname;
  if (p === '/auth/v1/token') return sessionReply();
  if (p.startsWith('/rest/v1/') && c.method === 'POST') return { status: 201 };
  if (p === '/rest/v1/entries' && c.method === 'GET') return { status: 200, json: entries };
  if (p.startsWith('/rest/v1/') && c.method === 'GET') return { status: 200, json: [] };
  return undefined;
}

async function captureMomentWithPhoto(page: Page, text: string) {
  await page.goto('/almanac/');
  await page.getByRole('button', { name: 'Add an entry' }).click();
  await page.getByLabel('What happened?').fill(text);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Add photo' }).click();
  await (await chooser).setFiles(PHOTO);
  await expect(page.getByRole('button', { name: 'Remove photo' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved to Today')).toBeVisible();
}

/** The two uploads of one photo: its thumbnail, then its full image, both JPEGs under the user's folder. */
function expectPhotoUploads(uploads: Call[], token: string): string {
  expect(uploads).toHaveLength(2);
  for (const c of uploads) {
    expect(['POST', 'PUT']).toContain(c.method);
    expect(c.url.pathname.startsWith(PHOTO_PREFIX)).toBe(true);
    expect(c.headers['content-type']).toBe('image/jpeg');
    expect(c.headers.authorization).toBe(`Bearer ${token}`); // the session: the bucket is private
    expect([...c.raw!.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]); // the JPEG itself, not a form
  }
  const names = uploads.map((c) => c.url.pathname.slice(PHOTO_PREFIX.length));
  const photoId = names[0].split('/')[0];
  expect(names).toEqual([`${photoId}/thumb.jpg`, `${photoId}/full.jpg`]);
  expect(uploads[1].raw!.length).toBeGreaterThan(uploads[0].raw!.length);
  return photoId;
}

test('signed in, a moment with a photo uploads its thumbnail and full image to the account folder after its row', async ({ page }) => {
  let token = '';
  const calls = await stubServer(page, (c) => {
    if (isUpload(c)) return { status: 200, json: { Id: 'obj', Key: c.url.pathname.slice('/storage/v1/object/'.length) } };
    const reply = rowsAndAuth(c);
    if (c.url.pathname === '/auth/v1/token') token = (reply!.json as { access_token: string }).access_token;
    return reply;
  });
  await signIn(await openAccount(page));

  await captureMomentWithPhoto(page, 'harbour lights');
  await expect.poll(() => calls.filter(isUpload).length, { timeout: 15_000 }).toBe(2);
  const uploads = calls.filter(isUpload);
  const photoId = expectPhotoUploads(uploads, token);
  const rowPush = calls.find((c) => c.method === 'POST' && c.url.pathname === '/rest/v1/entries'
    && (c.body as { photo_ids: string[] }[]).some((r) => r.photo_ids.includes(photoId)));
  expect(rowPush).toBeDefined();
  expect(calls.indexOf(rowPush!)).toBeLessThan(calls.indexOf(uploads[0])); // the row goes first

  const card = await openAccountSignedIn(page);
  await expect(card.getByText(/waiting to upload/)).toHaveCount(0);
  const pulls = () => calls.filter((c) => c.method === 'GET' && c.url.pathname === '/rest/v1/entries').length;
  const pullsBefore = pulls();
  await card.getByRole('button', { name: 'Sync now' }).click();
  await expect.poll(pulls).toBeGreaterThan(pullsBefore);
  expect(calls.filter(isUpload)).toHaveLength(2); // an uploaded photo is never sent again
});

test('a photo added before sign-in waits on the Account card while rows sync, and uploads once the server takes it', async ({ page }) => {
  let storageUp = false;
  const calls = await stubServer(page, (c) => {
    if (isUpload(c)) {
      return storageUp
        ? { status: 200, json: { Id: 'obj', Key: c.url.pathname.slice('/storage/v1/object/'.length) } }
        : { status: 503, json: { statusCode: '503', error: 'Service Unavailable', message: 'Service Unavailable' } };
    }
    return rowsAndAuth(c);
  });
  await captureMomentWithPhoto(page, 'lantern market');
  const card = await openAccount(page);
  await signIn(card);
  await expect(card.getByText('1 photo waiting to upload')).toBeVisible();
  await expect(card.getByRole('status')).toHaveText('Last synced just now'); // the photo didn't fail the sync
  expect(calls.some((c) => isRowSync(c) && c.method === 'POST' && c.url.pathname === '/rest/v1/entries')).toBe(true);
  expect(calls.some(isUpload)).toBe(true);

  storageUp = true;
  const before = calls.length;
  await card.getByRole('button', { name: 'Sync now' }).click();
  await expect(card.getByText('1 photo waiting to upload')).toHaveCount(0);
  const token = calls.find((c) => c.url.pathname === '/rest/v1/entries')!.headers.authorization!.slice('Bearer '.length);
  expectPhotoUploads(calls.slice(before).filter(isUpload), token);
});

test("another device's photo shows here after sync: the thumbnail on the day, the full image in the viewer", async ({ page }) => {
  const photoId = '01JPHOTOFROMOTHERPHONE0000';
  const entry = {
    id: '01JENTRYFROMOTHERPHONE0000', type: 'moment', day: '2026-12-19', time: '18:42', tz: 'Asia/Taipei',
    text: 'from the other phone', tags: [], people: [], place: null, photo_ids: [photoId], goal_ids: [],
    habit_id: null, value: null, extra: {}, created_at: '2026-12-19T10:42:00+00:00', updated_at: '2026-12-19T10:42:00+00:00',
    deleted_at: null, user_id: USER.id, synced_at: '2027-01-01T00:00:00.123456+00:00',
  };
  const jpeg = readFileSync(PHOTO);
  let uploaded = false; // the other phone hasn't uploaded the photo yet
  const calls = await stubServer(page, (c) => {
    if (c.method === 'GET' && c.url.pathname.startsWith(`${PHOTO_PREFIX}${photoId}/`)) {
      return uploaded
        ? { status: 200, body: jpeg, contentType: 'image/jpeg' }
        : { status: 400, json: { statusCode: '404', error: 'not_found', message: 'Object not found' } };
    }
    return rowsAndAuth(c, [entry]);
  });
  await signIn(await openAccount(page));

  await page.goto('/almanac/#/day/2026-12-19');
  const card = page.locator('.entry-card').filter({ hasText: 'from the other phone' });
  const thumb = card.getByRole('button', { name: 'Open photo' });
  await expect(thumb).toBeVisible();
  const downloads = () => calls.filter((c) => c.method === 'GET' && c.url.pathname.startsWith(PHOTO_PREFIX));
  await expect.poll(() => downloads().length).toBeGreaterThan(0);
  await expect(thumb.locator('img')).toHaveCount(0); // nothing to show yet, and no broken image

  uploaded = true;
  await page.evaluate(() => window.dispatchEvent(new Event('online'))); // the next sync tries again
  const img = thumb.locator('img');
  page.on('console', (m) => console.log('PAGE', m.type(), m.text()));
  await page.waitForTimeout(8000);
  console.log('DBG downloads', JSON.stringify(downloads().map((c) => c.url.pathname.split('/').slice(-1)[0])));
  console.log('DBG imgcount', await thumb.locator('img').count());
  const info = await page.evaluate(async (pid) => {
    const out: Record<string, unknown> = {};
    const req = indexedDB.open('almanac');
    const dbh: IDBDatabase = await new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
    out.stores = Array.from(dbh.objectStoreNames);
    const row: any = await new Promise((res) => { const t = dbh.transaction('photos').objectStore('photos').get(pid); t.onsuccess = () => res(t.result); t.onerror = () => res('ERR ' + t.error); });
    if (row && typeof row === 'object') {
      const th = row.thumb;
      out.thumbType = Object.prototype.toString.call(th);
      out.thumbLen = th?.byteLength ?? th?.size ?? null;
      if (th instanceof ArrayBuffer) out.head = Array.from(new Uint8Array(th).slice(0, 8)).map((b) => b.toString(16)).join(' ');
      if (th instanceof Blob) out.head = 'blob ' + th.type;
    } else out.row = String(row);
    const el = document.querySelector('.photo-thumb img') as HTMLImageElement | null;
    out.src = el?.src ?? null; out.complete = el?.complete ?? null; out.nw = el?.naturalWidth ?? null;
    if (el?.src) { try { const r = await fetch(el.src); const b = await r.arrayBuffer(); out.srcLen = b.byteLength; out.srcHead = Array.from(new Uint8Array(b).slice(0, 8)).map((x) => x.toString(16)).join(' '); out.srcType = r.headers.get('content-type'); } catch (e) { out.srcErr = String(e); } }
    return out;
  }, photoId);
  console.log('DBG info', JSON.stringify(info));
  console.log('DBG jpeg', jpeg.length, jpeg.subarray(0, 8).toString('hex'));
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), { timeout: 15_000 }).toBe(true);
  const thumbGets = downloads().filter((c) => c.url.pathname === `${PHOTO_PREFIX}${photoId}/thumb.jpg`);
  expect(thumbGets.at(-1)!.headers.authorization).toMatch(/^Bearer /);
  expect(downloads().some((c) => c.url.pathname.endsWith('/full.jpg'))).toBe(false); // the day loads thumbnails only

  await thumb.click();
  const full = page.getByRole('dialog', { name: 'Photo' }).locator('img');
  await expect.poll(() => full.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  await expect.poll(() => downloads().some((c) => c.url.pathname === `${PHOTO_PREFIX}${photoId}/full.jpg`)).toBe(true);
  await page.keyboard.press('Escape');

  // Stored on this device: the Month view shows it with no new download.
  const seen = downloads().length;
  await page.goto('/almanac/#/month/2026-12');
  const cell = page.locator('[data-day="2026-12-19"] img.mg-photo');
  await expect.poll(() => cell.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  expect(downloads()).toHaveLength(seen);
});
