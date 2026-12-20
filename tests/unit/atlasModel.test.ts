import { describe, expect, test } from 'vitest';
import { atlasTotals, atlasTrips, dateRange, totalsLabel } from '../../src/ui/atlas/atlasModel';
import type { Entry } from '../../src/domain/types';

function trip(id: string, startDay: string, endDay: string, extra: Record<string, unknown> = {}): Entry {
  return {
    id, type: 'trip', text: `Trip ${id}`, day: startDay, time: '00:00', tz: 'UTC', place: null, photoIds: [],
    extra: { startDay, endDay, countries: [], ...extra }, createdAt: '', updatedAt: '', deletedAt: null,
  } as unknown as Entry;
}

describe('atlasTrips', () => {
  test('counts days inclusively and places a trip on the year line', () => {
    const [t] = atlasTrips([trip('a', '2027-01-01', '2027-01-31', { kind: 'work' })], 2027, '2027-01-01');
    expect(t).toMatchObject({ days: 31, daysInYear: 31, kind: 'work', from: 0 });
    expect(t.to).toBeCloseTo(31 / 365, 5);
  });
  test('a trip across New Year counts only the days inside the year, but shows its full length', () => {
    const [t] = atlasTrips([trip('a', '2026-12-30', '2027-01-02')], 2027, '2027-01-01');
    expect(t).toMatchObject({ days: 4, daysInYear: 2, from: 0 });
  });
  test('trips outside the year are left out; the rest are in start order; old trips read as plain trips', () => {
    const list = atlasTrips([trip('b', '2027-05-01', '2027-05-02'), trip('x', '2025-05-01', '2025-05-02'), trip('a', '2027-02-01', '2027-02-01')], 2027, '2027-01-01');
    expect(list.map((t) => t.id)).toEqual(['a', 'b']);
    expect(list[0]).toMatchObject({ kind: 'trip', note: '', prep: [] });
  });
  test('in December the plan year is next year: its trips, plus every trip not over yet, even outside it', () => {
    const list = atlasTrips([
      trip('next', '2027-02-01', '2027-02-03'), trip('now', '2026-12-19', '2026-12-22'), trip('past', '2026-11-01', '2026-11-02'),
      trip('later', '2028-03-01', '2028-03-02'), trip('ended', '2026-12-18', '2026-12-19'),
    ], 2027, '2026-12-20');
    expect(list.map((t) => t.id)).toEqual(['now', 'next', 'later']);
    expect(list.map((t) => t.inYear)).toEqual([false, true, false]);
    expect(list[0]).toMatchObject({ days: 4, daysInYear: 0 });
    expect(atlasTotals(list)).toEqual({ trips: 1, days: 3 });
  });
  test('totals and labels use singulars', () => {
    expect(totalsLabel(atlasTotals(atlasTrips([trip('a', '2027-02-01', '2027-02-01')], 2027, '2027-01-01')))).toBe('1 Trip · 1 Day');
    expect(totalsLabel({ trips: 3, days: 12 })).toBe('3 Trips · 12 Days');
  });
});

describe('dateRange', () => {
  test('short dates, a year only outside the shown one', () => {
    expect(dateRange('2027-03-30', '2027-04-01', 2027)).toBe('Mar 30 – Apr 1');
    expect(dateRange('2027-03-30', '2027-03-30', 2027)).toBe('Mar 30');
    expect(dateRange('2026-12-30', '2027-01-02', 2027)).toBe('Dec 30, 2026 – Jan 2');
  });
});
