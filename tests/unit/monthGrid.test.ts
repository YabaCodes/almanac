import { describe, expect, test } from 'vitest';
import { buildMonthGrid } from '../../src/domain/monthGrid';
import type { Entry, Habit, HabitSchedule } from '../../src/domain/types';

const T = '2026-01-01T00:00:00.000Z';
let n = 0;
const habit = (id: string): Habit => ({
  id, name: id, icon: 'sun', color: null, kind: 'done', target: null, unit: null, sort: 0,
  archivedAt: null, createdAt: T, updatedAt: T, deletedAt: null,
});
const daily = (h: Habit): HabitSchedule => ({
  id: `s${n++}`, habitId: h.id, effectiveFrom: '2026-01-01', rule: { type: 'daily' },
  createdAt: T, updatedAt: T, deletedAt: null,
});
const entry = (over: Partial<Entry>): Entry => ({
  id: `e${n++}`, type: 'note', day: '2027-02-01', time: null, tz: 'Asia/Taipei', text: '', tags: [], people: [],
  place: null, photoIds: [], goalIds: [], habitId: null, value: 1, extra: {},
  createdAt: T, updatedAt: T, deletedAt: null, ...over,
});

const a = habit('a');
const base = { today: '2027-02-10', habits: [a], schedules: [daily(a)], entries: [] as Entry[] };

describe('buildMonthGrid', () => {
  test('February 2027 is four full Monday-first weeks', () => {
    const g = buildMonthGrid({ ...base, month: '2027-02' });
    expect(g.title).toBe('February 2027');
    expect(g.weeks).toHaveLength(4);
    expect(g.weeks[0][0].day).toBe('2027-02-01');
    expect(g.weeks.flat().every((c) => c.inMonth)).toBe(true);
  });

  test('December 2026 is padded with neighbouring days', () => {
    const g = buildMonthGrid({ ...base, month: '2026-12', today: '2026-12-20' });
    expect(g.title).toBe('December 2026');
    expect(g.weeks[0][0]).toMatchObject({ day: '2026-11-30', inMonth: false });
    expect(g.weeks[g.weeks.length - 1][6]).toMatchObject({ day: '2027-01-03', inMonth: false });
    expect(g.weeks.every((w) => w.length === 7)).toBe(true);
  });

  test('a fully done day is step 4, a day after today is future with step 0', () => {
    const entries = [entry({ type: 'habit_check', habitId: 'a', day: '2027-02-03' })];
    const g = buildMonthGrid({ ...base, month: '2027-02', entries });
    const cells = g.weeks.flat();
    expect(cells.find((c) => c.day === '2027-02-03')).toMatchObject({ step: 4, future: false, today: false });
    expect(cells.find((c) => c.day === '2027-02-10')).toMatchObject({ today: true, future: false });
    expect(cells.find((c) => c.day === '2027-02-11')).toMatchObject({ step: 0, future: true });
  });

  test('moments and the first photo of the earliest moment', () => {
    const entries = [
      entry({ type: 'moment', day: '2027-02-04', time: '18:00', photoIds: ['p3'] }),
      entry({ type: 'moment', day: '2027-02-04', time: '09:00', photoIds: ['p1', 'p2'] }),
      entry({ type: 'moment', day: '2027-02-05', photoIds: ['gone'], deletedAt: T }),
    ];
    const cells = buildMonthGrid({ ...base, month: '2027-02', entries }).weeks.flat();
    expect(cells.find((c) => c.day === '2027-02-04')).toMatchObject({ moment: true, photoId: 'p1', photoEntryId: entries[1].id });
    expect(cells.find((c) => c.day === '2027-02-05')).toMatchObject({ moment: false, photoId: null, photoEntryId: null });
  });
});
