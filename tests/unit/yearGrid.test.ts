import { describe, expect, test } from 'vitest';
import { buildYearGrid, monthSummary } from '../../src/domain/yearGrid';
import type { Entry, Habit, HabitSchedule } from '../../src/domain/types';

const T = '2027-01-01T00:00:00.000Z';
let n = 0;
const habit = (id: string, over: Partial<Habit> = {}): Habit => ({
  id, name: id, icon: 'sun', color: null, kind: 'done', target: null, unit: null, sort: 0,
  archivedAt: null, createdAt: T, updatedAt: T, deletedAt: null, ...over,
});
const daily = (h: Habit): HabitSchedule => ({
  id: `s${n++}`, habitId: h.id, effectiveFrom: '2027-01-01', rule: { type: 'daily' },
  createdAt: T, updatedAt: T, deletedAt: null,
});
const entry = (over: Partial<Entry>): Entry => ({
  id: `e${n++}`, type: 'note', day: '2027-01-01', time: null, tz: 'Asia/Taipei', text: '', tags: [], people: [],
  place: null, photoIds: [], goalIds: [], habitId: null, value: 1, extra: {},
  createdAt: T, updatedAt: T, deletedAt: null, ...over,
});
const check = (h: Habit, day: string, over: Partial<Entry> = {}) =>
  entry({ type: 'habit_check', habitId: h.id, day, ...over });

const a = habit('a');
const b = habit('b');
const base = { year: 2027, today: '2027-09-14', habits: [] as Habit[], schedules: [] as HabitSchedule[], entries: [] as Entry[] };

describe('buildYearGrid', () => {
  test('February has 28 real cells', () => {
    const vm = buildYearGrid({ ...base, filter: { kind: 'all' } });
    expect(vm.months[1].cells).toHaveLength(31);
    expect(vm.months[1].cells.filter((c) => c.state !== 'invalid')).toHaveLength(28);
    expect(vm.months[8].cells[13]).toMatchObject({ day: '2027-09-14', today: true, state: 'past' });
    expect(vm.months[8].cells[14].state).toBe('future');
  });

  test('steps, moments and stats come from entries', () => {
    const input = {
      ...base, habits: [a, b], schedules: [daily(a), daily(b)],
      entries: [
        check(a, '2027-09-10'), check(b, '2027-09-10'),
        check(a, '2027-09-11'),
        entry({ type: 'moment', day: '2027-09-12', text: 'Sunset' }),
        entry({ type: 'moment', day: '2027-09-13', deletedAt: T }),
        check(a, '2027-09-20'),
      ],
    };
    const vm = buildYearGrid({ ...input, filter: { kind: 'all' } });
    const sep = vm.months[8].cells;
    expect(sep[9]).toMatchObject({ step: 4, moment: false });
    expect(sep[10].step).toBe(2);
    expect(sep[11]).toMatchObject({ step: 0, moment: true });
    expect(sep[12]).toMatchObject({ step: 0, moment: false });
    expect(sep[19]).toMatchObject({ state: 'future', step: 0 });
    expect(vm.stats).toEqual({ daysLogged: 3, moments: 1 });
  });

  test('habit and moments filters', () => {
    const input = {
      ...base, habits: [a, b], schedules: [daily(a), daily(b)],
      entries: [check(a, '2027-09-10'), check(b, '2027-09-11'), entry({ type: 'moment', day: '2027-09-12' })],
    };
    const h = buildYearGrid({ ...input, filter: { kind: 'habit', habitId: 'a' } }).months[8].cells;
    expect([h[9].step, h[10].step, h[11].step]).toEqual([4, 0, 0]);
    expect(h.some((c) => c.moment)).toBe(false);
    const m = buildYearGrid({ ...input, filter: { kind: 'moments' } }).months[8].cells;
    expect([m[9].step, m[11].step]).toEqual([0, 3]);
    expect(m.some((c) => c.moment)).toBe(false);
  });

  test('the habit filter scores a past day against the goal it was logged with', () => {
    const read = habit('r', { kind: 'count', target: 30 }); // raised from 20 after the 10th was logged
    const input = {
      ...base, habits: [read], schedules: [daily(read)],
      entries: [check(read, '2027-09-10', { value: 20, extra: { kind: 'count', target: 20 } }), check(read, '2027-09-11', { value: 20 })],
    };
    const cells = buildYearGrid({ ...input, filter: { kind: 'habit', habitId: 'r' } }).months[8].cells;
    expect([cells[9].step, cells[10].step]).toEqual([4, 0]);
  });

  test('an archived habit still colours the past', () => {
    const gone = habit('g', { archivedAt: '2027-09-12T00:00:00.000Z' });
    const vm = buildYearGrid({
      ...base, habits: [gone], schedules: [daily(gone)], entries: [check(gone, '2027-09-05')],
      filter: { kind: 'all' },
    });
    expect(vm.months[8].cells[4].step).toBe(4);
  });
});

describe('moment counts', () => {
  test('two moments on one day count twice, and the day once', () => {
    const entries = [
      entry({ type: 'moment', day: '2027-09-12' }), entry({ type: 'moment', day: '2027-09-12' }),
    ];
    const vm = buildYearGrid({ ...base, entries, filter: { kind: 'all' } });
    expect(vm.stats).toEqual({ daysLogged: 1, moments: 2 });
    expect(monthSummary(8, { ...base, entries })).toMatchObject({ moments: 2, daysLogged: 1 });
  });
});

describe('monthSummary', () => {
  test('a month with nothing scheduled has no percentage', () => {
    const s = monthSummary(0, { year: 2027, today: '2027-01-10', habits: [], schedules: [], entries: [] });
    expect(s.habitPct).toBeNull();
  });

  test('sub text, percentage, moments and days logged', () => {
    const input = {
      ...base, habits: [a], schedules: [daily(a)],
      entries: [check(a, '2027-09-01'), entry({ type: 'moment', day: '2027-09-02' }), check(a, '2027-08-31')],
    };
    const sep = monthSummary(8, input);
    expect(sep).toMatchObject({ name: 'September', sub: '14 days so far', moments: 1, daysLogged: 2 });
    expect(sep.habitPct).toBe(Math.round((1 / 14) * 100));
    expect(monthSummary(7, input).sub).toBe('31 days');
    expect(monthSummary(9, input)).toMatchObject({ sub: 'Not started yet', habitPct: null, moments: 0 });
  });
});
