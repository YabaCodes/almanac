import { describe, expect, test } from 'vitest';
import { doneCount, selectRings } from '../../src/ui/today/selection';
import type { Entry, Habit, HabitSchedule, ScheduleRule } from '../../src/domain/types';

const DAY = '2027-01-05';
const habit = (id: string, sort: number): Habit => ({
  id, name: id, icon: 'sun', color: null, kind: 'done', target: null, unit: null, sort,
  archivedAt: null, createdAt: '', updatedAt: '', deletedAt: null,
});
const sched = (habitId: string, rule: ScheduleRule): HabitSchedule => ({
  id: 's' + habitId, habitId, effectiveFrom: '2027-01-01', rule, createdAt: '', updatedAt: '', deletedAt: null,
});
const check = (habitId: string): Entry => ({
  id: 'e' + habitId, type: 'habit_check', day: DAY, time: null, tz: 'Asia/Taipei', text: '', tags: [], people: [],
  place: null, photoIds: [], goalIds: [], habitId, value: 1, extra: {}, createdAt: '', updatedAt: '', deletedAt: null,
});

describe('selectRings', () => {
  test('scheduled habits come before weekly ones', () => {
    const habits = [habit('w1', 0), ...['a', 'b'].map((id, i) => habit(id, i + 1))];
    const schedules = [sched('w1', { type: 'perWeek', times: 3 }), ...['a', 'b'].map((id) => sched(id, { type: 'daily' }))];
    expect(selectRings(habits, schedules, DAY).map((h) => h.id)).toEqual(['a', 'b', 'w1']);
  });
  test('every habit due today gets a ring, however many there are', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const habits = [habit('w1', 0), ...ids.map((id, i) => habit(id, i + 1))];
    const schedules = [sched('w1', { type: 'perWeek', times: 3 }), ...ids.map((id) => sched(id, { type: 'daily' }))];
    expect(selectRings(habits, schedules, DAY).map((h) => h.id)).toEqual([...ids, 'w1']);
  });
});

describe('doneCount', () => {
  const habits = [habit('d', 0), habit('w', 1)];
  const schedules = [sched('d', { type: 'daily' }), sched('w', { type: 'perWeek', times: 3 })];
  test('a weekly habit not done today is not counted', () => {
    expect(doneCount(habits, schedules, [check('d')], DAY)).toEqual({ done: 1, total: 1 });
  });
  test('a weekly habit done today is counted', () => {
    expect(doneCount(habits, schedules, [check('d'), check('w')], DAY)).toEqual({ done: 2, total: 2 });
  });
  test('a past goal snapshot decides done, not the habit as edited since', () => {
    const read: Habit = { ...habit('r', 2), kind: 'count', target: 30 };
    const logged = { ...check('r'), value: 20, extra: { kind: 'count', target: 20 } };
    expect(doneCount([read], [sched('r', { type: 'daily' })], [logged], DAY)).toEqual({ done: 1, total: 1 });
  });
  test('nothing counts with no habits', () => {
    expect(doneCount([], [], [], DAY)).toEqual({ done: 0, total: 0 });
  });
});
