/**
 * The server as the sync engine sees it: upsert rows, read rows changed after a point, and keep photo files
 * in the private `photos` bucket (supabase/migrations/20261220120000_photos_storage.sql).
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { TableName } from '../data/db';
import { SERVER_TABLE } from './mapping';

export interface Remote {
  /** Upsert on `id`. The server keeps its row when the pushed `updated_at` is older. */
  push(table: TableName, rows: Record<string, unknown>[]): Promise<void>;
  /** Rows with `synced_at > since` (all rows when null), ordered by `synced_at` then `id`, at most `limit`. */
  pull(table: TableName, since: string | null, limit: number): Promise<Record<string, unknown>[]>;
  /** The signed-in user's id (the first folder of every photo path), or null when signed out. */
  userId(): Promise<string | null>;
  /** Stores a JPEG at `path` in the photos bucket, replacing whatever is there. */
  uploadPhoto(path: string, bytes: ArrayBuffer): Promise<void>;
  /** The JPEG at `path` in the photos bucket, or null when there is none. */
  downloadPhoto(path: string): Promise<ArrayBuffer | null>;
}

/** The private Supabase Storage bucket that holds every photo. */
const PHOTO_BUCKET = 'photos';

/** How long any one Supabase request may take before it fails (auth included), photo files aside. */
export const REQUEST_TIMEOUT_MS = 30_000;
/** How long one photo upload or download may take: a full image is hundreds of KB on a slow uplink. */
export const STORAGE_TIMEOUT_MS = 120_000;

function isStorageRequest(input: RequestInfo | URL): boolean {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  return url.includes('/storage/v1/');
}

/**
 * `fetch` for the Supabase client: every request gives up after `ms` (photo files after `storageMs`) with a
 * TimeoutError, so a dead connection fails the sync run (and lets sign-out finish) instead of hanging until the
 * app relaunches. A signal the caller passed still works alongside it where the browser can combine signals.
 */
export function timeoutFetch(ms = REQUEST_TIMEOUT_MS, storageMs = STORAGE_TIMEOUT_MS): typeof fetch {
  return (input, init) => {
    const timeout = AbortSignal.timeout(isStorageRequest(input) ? storageMs : ms);
    const own = init?.signal;
    const signal = !own ? timeout : typeof AbortSignal.any === 'function' ? AbortSignal.any([own, timeout]) : own;
    return globalThis.fetch(input, { ...init, signal });
  };
}

/**
 * A failed server call. `signedOut` means the server found no valid session (HTTP 401): keep the data
 * and wait for sign-in. A refusal under a valid session (403 / 42501) is not a sign-out; see `isAccountRefusal`.
 */
export class RemoteError extends Error {
  constructor(message: string, readonly signedOut: boolean, readonly status?: number, readonly code?: string) {
    super(message);
    this.name = 'RemoteError';
  }
}

/** Only HTTP 401 (no valid session reached the server) counts as signed out. */
export function toRemoteError(error: { code?: string; message?: string }, status: number): RemoteError {
  return new RemoteError(error.message || `HTTP ${status}`, status === 401, status, error.code);
}

/**
 * The server refused this account's request although it sent a session: HTTP 403 or Postgres 42501
 * (insufficient privilege / row-level security). The run fails with its own message and keeps the outbox.
 */
export function isAccountRefusal(err: unknown): err is RemoteError {
  return err instanceof RemoteError && !err.signedOut && (err.status === 403 || err.code === '42501');
}

/**
 * The server refused the rows themselves (HTTP 400/409/422, or Postgres class 22 data exception /
 * 23 integrity violation), as opposed to the network, the server or the session failing.
 */
export function isRowRejection(err: unknown): err is RemoteError {
  if (!(err instanceof RemoteError) || err.signedOut) return false;
  return [400, 409, 422].includes(err.status ?? 0) || /^2[23]/.test(err.code ?? '');
}

/**
 * The storage server refused this one file (HTTP 400 bad request, 413 too large, 415 not a JPEG), as opposed to
 * the network, the server or the session failing: the next file may still go.
 */
export function isObjectRefusal(err: unknown): err is RemoteError {
  return err instanceof RemoteError && [400, 413, 415].includes(err.status ?? 0);
}

/** What supabase-js storage reports when a call fails: the HTTP status, and the code from the body. */
interface StorageFailure { message?: string; status?: number; statusCode?: string; code?: string }

/** Older storage servers answer HTTP 400 and put the real status in the body (`statusCode: "403"`): use that one. */
function storageRemoteError(error: StorageFailure): RemoteError {
  const inBody = /^\d{3}$/.test(error.statusCode ?? '') ? Number(error.statusCode) : null;
  const status = error.status === 400 && inBody !== null ? inBody : error.status ?? 0;
  return toRemoteError({ code: error.code ?? error.statusCode, message: error.message }, status);
}

/**
 * A download of an object that isn't there: HTTP 404 (`NoSuchKey` / `not_found`), or HTTP 400 with
 * `statusCode: "404"` from older storage servers. Row-level security reports another user's object the same way.
 */
function isMissingObject(error: StorageFailure): boolean {
  return error.status === 404 || error.statusCode === '404'
    || ['NoSuchKey', 'not_found'].includes(error.code ?? error.statusCode ?? '');
}

export class SupabaseRemote implements Remote {
  constructor(private readonly client: Pick<SupabaseClient, 'from' | 'storage' | 'auth'>) {}

  async push(table: TableName, rows: Record<string, unknown>[]): Promise<void> {
    const { error, status } = await this.client.from(SERVER_TABLE[table]).upsert(rows, { onConflict: 'id' });
    if (error) throw toRemoteError(error, status);
  }

  async pull(table: TableName, since: string | null, limit: number): Promise<Record<string, unknown>[]> {
    let query = this.client.from(SERVER_TABLE[table]).select('*');
    if (since !== null) query = query.gt('synced_at', since);
    const { data, error, status } = await query
      .order('synced_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(limit);
    if (error) throw toRemoteError(error, status);
    return (data ?? []) as Record<string, unknown>[];
  }

  async userId(): Promise<string | null> {
    const { data } = await this.client.auth.getSession();
    return data.session?.user.id ?? null;
  }

  async uploadPhoto(path: string, bytes: ArrayBuffer): Promise<void> {
    // Raw bytes, not a Blob: supabase-js then sends the JPEG as the body with this content type (no form).
    const { error } = await this.client.storage.from(PHOTO_BUCKET)
      .upload(path, bytes, { upsert: true, contentType: 'image/jpeg' });
    if (error) throw storageRemoteError(error);
  }

  async downloadPhoto(path: string): Promise<ArrayBuffer | null> {
    const { data, error } = await this.client.storage.from(PHOTO_BUCKET).download(path);
    if (error) {
      if (isMissingObject(error)) return null;
      throw storageRemoteError(error);
    }
    return data.arrayBuffer();
  }
}
