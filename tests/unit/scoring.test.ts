import { describe, expect, test } from 'vitest';
import { dayFraction, habitDay, isDone, isScheduled, ruleOn, tileStep } from '../../src/domain/scoring';
import type { Entry, Habit, HabitSchedule, ScheduleRule } from '../../src/domain/types';

const T = '2027-01-01T00:00:00.000Z';
let n = 0;
const habit = (id: string, over: Partial<Habit> = {}): Habit => ({
  id, name: id, icon: 'sun', color: null, kind: 'done', target: null, unit: null, sort: 0,
  archivedAt: null, createdAt: T, updatedAt: T, deletedAt: null, ...over,
});
const rule = (h: Habit, effectiveFrom: string, r: ScheduleRule, updatedAt = T): HabitSchedule => ({
  id: `s${n++}`, habitId: h.id, effectiveFrom, rule: r, createdAt: T, updatedAt, deletedAt: null,
});
const check = (h: Habit, day: string, value: number | null): Entry => ({
  id: `e${n++}`, type: 'habit_check', day, time: null, tz: 'Asia/Taipei', text: '', tags: [], people: [],
  place: null, photoIds: [], goalIds: [], habitId: h.id, value, extra: {},
  createdAt: T, updatedAt: T, deletedAt: null,
});

const a = habit('a');
const b = habit('b');
const c = habit('c');
const w = habit('w');
const minutesHabit20 = habit('m', { kind: 'minutes', target: 20, unit: 'min' });
const d = '2027-01-04'; // Monday
const sched = [
  rule(a, '2027-01-01', { type: 'daily' }),
  rule(b, '2027-01-01', { type: 'daily' }),
  rule(w, '2027-01-01', { type: 'perWeek', times: 3 }),
];

describe('scoring', () => {
  test('tile steps', () => {
    expect([null, 0, 0.2, 0.25, 0.4, 0.5, 0.6, 0.8, 1].map(tileStep)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4]);
  });
  test('fractions', () => {
    expect(dayFraction('2027-01-04', [a, b], sched, [check(a, '2027-01-04', 1)])).toBe(0.5);
    expect(dayFraction('2027-01-05', [c], [rule(c, '2027-01-01', { type: 'weekdays', days: [1, 3, 5] })], [])).toBeNull();
    expect(dayFraction('2027-01-04', [a, w], sched, [check(a, d, 1), check(w, d, 1)])).toBe(1);
    expect(dayFraction('2027-01-04', [a, w], sched, [check(a, d, 1)])).toBe(1);
    expect(isDone(minutesHabit20, 15)).toBe(false);
    expect(dayFraction(d, [a], sched, [{ ...check(a, d, 1), deletedAt: '2027-01-04T10:00:00.000Z' }])).toBe(0);
  });
  test('a schedule change never rescores the past', () => {
    const s = [rule(a, '2027-01-01', { type: 'daily' }), rule(a, '2027-03-01', { type: 'weekdays', days: [1, 2, 3, 4, 5] })];
    expect(dayFraction('2027-02-07', [a], s, [])).toBe(0);
    expect(dayFraction('2027-03-07', [a], s, [])).toBeNull();
  });
  test('archiving stops scheduling from that day only', () => {
    const s = [rule(a, '2027-01-01', { type: 'daily' }), rule(a, '2027-06-01', { type: 'none' })];
    expect(dayFraction('2027-05-31', [a], s, [])).toBe(0);
    expect(dayFraction('2027-06-02', [a], s, [])).toBeNull();
  });
  test('ruleOn ties, deletions and gaps', () => {
    const early = rule(a, '2027-01-01', { type: 'daily' }, '2027-01-01T00:00:00.000Z');
    const late = rule(a, '2027-01-01', { type: 'none' }, '2027-01-02T00:00:00.000Z');
    expect(ruleOn([late, early], 'a', d)).toEqual({ type: 'none' });
    expect(ruleOn([early, late], 'a', d)).toEqual({ type: 'none' });
    expect(ruleOn([{ ...late, deletedAt: T }, early], 'a', d)).toEqual({ type: 'daily' });
    expect(ruleOn([early], 'a', '2026-12-31')).toEqual({ type: 'none' });
    expect(ruleOn([early], 'other', d)).toEqual({ type: 'none' });
  });
  test('isScheduled and isDone', () => {
    expect(isScheduled({ type: 'perWeek', times: 3 }, d)).toBe(false);
    expect(isScheduled({ type: 'none' }, d)).toBe(false);
    expect(isScheduled({ type: 'weekdays', days: [1] }, d)).toBe(true);
    expect(isDone(minutesHabit20, 20)).toBe(true);
    expect(isDone(habit('x', { kind: 'count' }), 5)).toBe(false); // no target
    expect(isDone(a, null)).toBe(false);
  });
  test('ignores other entry types, unknown habits', () => {
    const note = { ...check(a, d, 1), type: 'note' as const };
    expect(dayFraction(d, [a], sched, [note])).toBe(0);
    expect(dayFraction(d, [a], sched, [check(b, d, 1)])).toBe(0);
  });
  test('raising a target keeps a past day at step 4', () => {
    const read20 = habit('r', { kind: 'count', target: 20, unit: 'pages' });
    const s = [rule(read20, '2027-01-01', { type: 'daily' })];
    const logged = { ...check(read20, d, 20), extra: { kind: 'count', target: 20 } };
    expect(tileStep(dayFraction(d, [read20], s, [logged]))).toBe(4);
    expect(tileStep(dayFraction(d, [{ ...read20, target: 30 }], s, [logged]))).toBe(4);
  });
  test('changing kind keeps past ticks done', () => {
    const train = habit('t');
    const s = [rule(train, '2027-01-01', { type: 'daily' })];
    const ticked = { ...check(train, d, 1), extra: { kind: 'done', target: null } };
    expect(dayFraction(d, [{ ...train, kind: 'minutes', target: 30 }], s, [ticked])).toBe(1);
    expect(dayFraction(d, [{ ...train, kind: 'count', target: 5 }], s, [ticked])).toBe(1);
  });
  test('a check with no snapshot, or a broken one, is scored against the habit as it is now', () => {
    const read30 = habit('r', { kind: 'count', target: 30 });
    const s = [rule(read30, '2027-01-01', { type: 'daily' })];
    expect(dayFraction(d, [read30], s, [check(read30, d, 20)])).toBe(0);
    expect(dayFraction(d, [read30], s, [{ ...check(read30, d, 20), extra: { kind: 'bogus', target: 20 } }])).toBe(0);
    expect(dayFraction(d, [read30], s, [{ ...check(read30, d, 20), extra: { kind: 'count', target: 'x' } }])).toBe(0);
    expect(dayFraction(d, [read30], s, [{ ...check(read30, d, 30), extra: {} }])).toBe(1);
  });
  test('habitDay sums live checks and takes the goal from the newest one', () => {
    const read = habit('r', { kind: 'count', target: 30 });
    const older = { ...check(read, d, 5), updatedAt: '2027-01-04T01:00:00.000Z', extra: { kind: 'count', target: 10 } };
    const newer = { ...check(read, d, 7), updatedAt: '2027-01-04T02:00:00.000Z', extra: { kind: 'count', target: 12 } };
    const gone = { ...check(read, d, 100), deletedAt: T, extra: { kind: 'count', target: 1 } };
    expect(habitDay(read, [older, newer, gone], d)).toEqual({ value: 12, goal: { kind: 'count', target: 12 } });
    expect(habitDay(read, [], d)).toEqual({ value: null, goal: { kind: 'count', target: 30 } });
    expect(habitDay(read, [older], '2027-01-05')).toEqual({ value: null, goal: { kind: 'count', target: 30 } });
  });
});

describe('streak habits', () => {
  const s = habit('s', { kind: 'streak', target: null });
  const sRule = [rule(s, '2027-01-01', { type: 'daily' })];
  const streakCheck = (day: string, value: number) => ({ ...check(s, day, value), extra: { kind: 'streak', target: null } });

  test('held (1) is done, slipped (0) and no check are not', () => {
    expect(isDone({ kind: 'streak', target: null }, 1)).toBe(true);
    expect(isDone({ kind: 'streak', target: null }, 0)).toBe(false);
    expect(isDone({ kind: 'streak', target: null }, null)).toBe(false);
  });
  test('dayFraction counts a held day as 1 and a slipped day as 0', () => {
    expect(dayFraction(d, [s], sRule, [streakCheck(d, 1)])).toBe(1);
    expect(dayFraction(d, [s], sRule, [streakCheck(d, 0)])).toBe(0);
    expect(dayFraction(d, [s], sRule, [])).toBe(0);
    expect(dayFraction(d, [s, a], [...sRule, ...sched], [streakCheck(d, 1)])).toBe(0.5);
  });
  test('a check keeps the streak snapshot even if the habit later becomes a plain done habit', () => {
    const later = { ...s, kind: 'done' as const };
    expect(habitDay(later, [streakCheck(d, 1)], d).goal).toEqual({ kind: 'streak', target: null });
  });
});
