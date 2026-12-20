import { tripDetails, tripSpan, type TripKind, type TripPrep } from '../../domain/trips';
import type { Entry } from '../../domain/types';

export interface AtlasTrip {
  id: string; name: string; startDay: string; endDay: string; kind: TripKind; note: string; prep: TripPrep[];
  /** Whole days of the trip, ends included. */
  days: number;
  /** Whether the trip touches the year shown (only those are on the year line and in the totals). */
  inYear: boolean;
  /** Days of the trip inside the year shown. */
  daysInYear: number;
  /** Where the trip sits on the year line: 0 to 1 (both 0 for a trip outside the year). */
  from: number; to: number;
}

const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const span = (a: string, b: string) => Math.round((ms(b) - ms(a)) / 86_400_000) + 1;

/**
 * Live trips that touch `year`, and every trip not over yet on `today` (one planned past the year, or one under way
 * before it), in start order, with their days and their place on the year line.
 */
export function atlasTrips(trips: Entry[], year: number, today: string, includeHistory=false): AtlasTrip[] {
  const first = `${year}-01-01`;
  const last = `${year}-12-31`;
  const total = span(first, last);
  const out: AtlasTrip[] = [];
  for (const t of trips) {
    const s = tripSpan(t);
    if (!s) continue;
    const inYear = s.endDay >= first && s.startDay <= last;
    if (!includeHistory && !inYear && s.endDay < today) continue;
    const a = s.startDay < first ? first : s.startDay;
    const b = s.endDay > last ? last : s.endDay;
    const { kind, note, prep } = tripDetails(t);
    out.push({
      id: t.id, name: t.text, startDay: s.startDay, endDay: s.endDay, kind, note, prep,
      days: span(s.startDay, s.endDay), inYear, daysInYear: inYear ? span(a, b) : 0,
      from: inYear ? (span(first, a) - 1) / total : 0, to: inYear ? span(first, b) / total : 0,
    });
  }
  return out.sort((x, y) => x.startDay.localeCompare(y.startDay) || x.id.localeCompare(y.id));
}

/** Trips and days inside the year shown. */
export function atlasTotals(trips: AtlasTrip[]): { trips: number; days: number } {
  const inYear = trips.filter((t) => t.inYear);
  return { trips: inYear.length, days: inYear.reduce((n, t) => n + t.daysInYear, 0) };
}

export const totalsLabel = (t: { trips: number; days: number }) =>
  `${t.trips} ${t.trips === 1 ? 'Trip' : 'Trips'} · ${t.days} ${t.days === 1 ? 'Day' : 'Days'}`;

export const KIND_LABEL: Record<TripKind, string> = {
  work: 'WORK · PLANNING', home: 'HOME · NORTH STAR', trip: 'TRIP',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (d: string, withYear: boolean) =>
  `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}${withYear ? `, ${d.slice(0, 4)}` : ''}`;

/** "Mar 30 – Apr 1"; a year is added to a date outside `year`; one day reads "Mar 30". */
export function dateRange(startDay: string, endDay: string, year: number): string {
  const y = (d: string) => Number(d.slice(0, 4)) !== year;
  if (startDay === endDay) return short(startDay, y(startDay));
  return `${short(startDay, y(startDay))} – ${short(endDay, y(endDay))}`;
}

export { MONTHS };
