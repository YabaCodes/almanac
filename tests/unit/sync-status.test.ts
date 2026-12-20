import { expect, test } from 'vitest';
import { heldText, lastSyncedText, photosWaitingText } from '../../src/ui/settings/syncStatus';

const now = new Date('2027-01-14T10:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

test.each([
  [null, 'Not synced yet'],
  [ago(-30_000), 'Last synced just now'], // a clock slightly behind the stamp
  [ago(0), 'Last synced just now'],
  [ago(59_000), 'Last synced just now'],
  [ago(60_000), 'Last synced 1 min ago'],
  [ago(2 * 60_000 + 5_000), 'Last synced 2 min ago'],
  [ago(59 * 60_000), 'Last synced 59 min ago'],
  [ago(60 * 60_000), 'Last synced 1 hour ago'],
  [ago(5 * 3_600_000), 'Last synced 5 hours ago'],
  [ago(30 * 3_600_000), 'Last synced on Wed 13 Jan'],
  ['2026-09-14T09:00:00Z', 'Last synced on Mon 14 Sep'],
  ['not a date', 'Not synced yet'],
])('%s → %s', (iso, text) => {
  expect(lastSyncedText(iso, now, 'Asia/Taipei')).toBe(text);
});

test.each([
  [0, null],
  [1, "1 item couldn't sync"],
  [3, "3 items couldn't sync"],
])('%s held rows → %s', (n, text) => {
  expect(heldText(n)).toBe(text);
});

test.each([
  [0, null],
  [1, '1 photo waiting to upload'],
  [4, '4 photos waiting to upload'],
])('%s photos not uploaded → %s', (n, text) => {
  expect(photosWaitingText(n)).toBe(text);
});
