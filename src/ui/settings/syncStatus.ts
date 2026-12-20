import { formatDay, localDay } from '../../domain/day';

/** "Last synced 2 min ago", "Last synced on Tue 14 Sep", or "Not synced yet". */
export function lastSyncedText(iso: string | null, now: Date, tz: string): string {
  const then = iso === null ? NaN : Date.parse(iso);
  if (Number.isNaN(then)) return 'Not synced yet';
  const mins = Math.floor((now.getTime() - then) / 60_000);
  if (mins < 1) return 'Last synced just now';
  if (mins < 60) return `Last synced ${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Last synced ${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  return `Last synced on ${formatDay(localDay(new Date(then), tz, 0), 'short')}`;
}

/** "1 item couldn't sync" while the server refuses rows; null when none are held. */
export function heldText(n: number): string | null {
  if (n <= 0) return null;
  return `${n} ${n === 1 ? 'item' : 'items'} couldn't sync`;
}

/** "1 photo waiting to upload" while photos on this device aren't in the account yet; null when none are. */
export function photosWaitingText(n: number): string | null {
  if (n <= 0) return null;
  return `${n} ${n === 1 ? 'photo' : 'photos'} waiting to upload`;
}
