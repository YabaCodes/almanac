/** The weekly review and the resurfaced moment: which week is due, which old moment to show. Pure. */
import { commitmentOf, commitmentsFor } from './commitments';
import { addDays, parseDay, weekday } from './day';
import type { Entry } from './types';

export interface ReviewAnswers { wentWell: string; learned: string; next: string }

/** Monday of the week containing `day`. */
export function weekStartOf(day: string): string {
  const w = weekday(day);
  return addDays(day, -(w === 0 ? 6 : w - 1));
}

/**
 * The week to review: this week's Monday on a Sunday, last week's on a Monday, else null. Null too once a live
 * weekly review for that week exists.
 */
export function reviewWeekDue(today: string, reviews: Entry[]): string | null {
  const w = weekday(today);
  const start = w === 0 ? weekStartOf(today) : w === 1 ? addDays(weekStartOf(today), -7) : null;
  if (start === null) return null;
  const done = reviews.some((r) => {
    const x = r.extra as { period?: unknown; weekStart?: unknown };
    return r.type === 'review' && r.deletedAt === null && x.period === 'week' && x.weekStart === start;
  });
  return done ? null : start;
}

/**
 * The open commitments a weekly review asks about (carry forward or release): those due by the week's Sunday.
 * Saved on that Sunday itself, the ones due that day are left out: they are not overdue yet and stay on Today.
 */
export function reviewCommitments(commitments: Entry[], weekStart: string, today: string): Entry[] {
  const sunday = addDays(weekStart, 6);
  const due = commitmentsFor(commitments, sunday, sunday);
  return today <= sunday ? due.filter((c) => commitmentOf(c)!.dueDay < sunday) : due;
}

/** The weekly review's highlights: up to `limit` live moments with photos, newest first (by day, then time). */
export function reviewHighlights(week: Entry[], limit = 4): Entry[] {
  return week
    .filter((e) => e.type === 'moment' && e.deletedAt === null && e.photoIds.length > 0)
    .sort((a, b) =>
      b.day.localeCompare(a.day) || (b.time ?? '').localeCompare(a.time ?? '')
      || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
    .slice(0, limit);
}

/** The same day of the previous month, or null when that month lacks the day. */
export function monthAgo(today: string): string | null {
  const { y, m, d } = parseDay(today);
  const py = m === 1 ? y - 1 : y;
  const pm = m === 1 ? 12 : m - 1;
  const last = new Date(Date.UTC(py, pm, 0)).getUTCDate();
  if (d > last) return null;
  return `${String(py).padStart(4, '0')}-${String(pm).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** The two days a resurfaced moment can come from, in order of preference. */
export function resurfaceDays(today: string): string[] {
  const month = monthAgo(today);
  return month === null ? [addDays(today, -7)] : [addDays(today, -7), month];
}

/** A live moment from exactly 7 days ago, else from a month ago; photos first, then the latest created. */
export function resurfaceFor(today: string, entries: Entry[]): Entry | null {
  for (const day of resurfaceDays(today)) {
    const found = entries
      .filter((e) => e.type === 'moment' && e.deletedAt === null && e.day === day)
      .sort((a, b) =>
        Number(b.photoIds.length > 0) - Number(a.photoIds.length > 0)
        || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    if (found.length > 0) return found[0];
  }
  return null;
}

const newerEntry = (a: Entry, b: Entry) => a.updatedAt > b.updatedAt || (a.updatedAt === b.updatedAt && a.id > b.id);
const isScale = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5;

/** The day's check-in (a `review` entry with `extra.period` 'day'): the newest live one, or null when none or unreadable. */
export function checkinFor(entries: Entry[], day: string): { mood: number; energy: number } | null {
  let best: Entry | null = null;
  for (const e of entries) {
    if (e.type !== 'review' || e.deletedAt !== null || e.day !== day || e.extra?.period !== 'day') continue;
    if (!best || newerEntry(e, best)) best = e;
  }
  if (!best) return null;
  const { mood, energy } = best.extra;
  return isScale(mood) && isScale(energy) ? { mood, energy } : null;
}
