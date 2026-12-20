/** Trips: a span of days away, kept as a `trip` entry whose span and countries live in `extra`. */
import type { Entry } from './types';

export type TripExtra = { startDay: string; endDay: string; countries: string[] };

export class TripError extends Error {
  constructor(message: string) { super(message); this.name = 'TripError'; }
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The span a trip entry carries, or null when its `extra` is not a valid span. */
export function tripSpan(trip: Entry): { startDay: string; endDay: string } | null {
  if (trip.type !== 'trip' || trip.deletedAt !== null) return null;
  const { startDay, endDay } = trip.extra as Partial<TripExtra>;
  if (typeof startDay !== 'string' || typeof endDay !== 'string') return null;
  if (!DAY.test(startDay) || !DAY.test(endDay) || endDay < startDay) return null;
  return { startDay, endDay };
}

/** Live trips whose span includes `day`, in start order. */
export function tripsOn(day: string, trips: Entry[]): Entry[] {
  return trips
    .filter((t) => { const s = tripSpan(t); return s !== null && s.startDay <= day && day <= s.endDay; })
    .sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
}

/** Sorted distinct country codes of live entries with a place dated inside the span (ends included). */
export function tripCountries(startDay: string, endDay: string, entries: Entry[]): string[] {
  const codes = new Set<string>();
  for (const e of entries) {
    if (e.deletedAt !== null || e.place === null || e.day < startDay || e.day > endDay) continue;
    if (e.place.country) codes.add(e.place.country);
  }
  return [...codes].sort();
}

/** "day 2 of 3" for `day` inside a span. */
export function tripDayLabel(day: string, startDay: string, endDay: string): string {
  const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
  const n = (ms(day) - ms(startDay)) / 86_400_000 + 1;
  const total = (ms(endDay) - ms(startDay)) / 86_400_000 + 1;
  return `day ${n} of ${total}`;
}
