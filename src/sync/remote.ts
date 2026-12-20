/** The server as the sync engine sees it: upsert rows, and read rows changed after a point. */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { TableName } from '../data/db';
import { SERVER_TABLE } from './mapping';

export interface Remote {
  /** Upsert on `id`. The server keeps its row when the pushed `updated_at` is older. */
  push(table: TableName, rows: Record<string, unknown>[]): Promise<void>;
  /** Rows with `synced_at > since` (all rows when null), ordered by `synced_at` then `id`, at most `limit`. */
  pull(table: TableName, since: string | null, limit: number): Promise<Record<string, unknown>[]>;
}

/** How long any one Supabase request may take before it fails (auth included). */
export const REQUEST_TIMEOUT_MS = 30_000;

/**
 * `fetch` for the Supabase client: every request gives up after `ms` with a TimeoutError, so a dead
 * connection fails the sync run (and lets sign-out finish) instead of hanging until the app relaunches.
 * A signal the caller passed still works alongside it where the browser can combine signals.
 */
export function timeoutFetch(ms = REQUEST_TIMEOUT_MS): typeof fetch {
  return (input, init) => {
    const timeout = AbortSignal.timeout(ms);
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

export class SupabaseRemote implements Remote {
  constructor(private readonly client: Pick<SupabaseClient, 'from'>) {}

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
}
