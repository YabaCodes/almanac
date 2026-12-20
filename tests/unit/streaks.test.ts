import { beforeEach, expect, test } from 'vitest';
import { AlmanacDB } from '../../src/data/db';
import { saveHabit, setStreakDay } from '../../src/data/repo';
import { streakOf } from '../../src/domain/streaks';
import type { Entry, Habit } from '../../src/domain/types';

let db: AlmanacDB;
const at = new Date('2027-01-03T06:00:00Z');
beforeEach(() => { db = new AlmanacDB('almanac-test-' + crypto.randomUUID()); });

const habit: Habit = {
  id: 'h1', name: 'No sugar', icon: 'leaf', color: null, kind: 'streak', target: null, unit: null, sort: 1,
  archivedAt: null, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null,
};
let n = 0;
const check = (day: string, value: number | null, over: Partial<Entry> = {}): Entry => ({
  id: `c${n++}`, type: 'habit_check', day, time: '08:00', tz: 'Asia/Taipei', text: '', tags: [], people: [],
  place: null, photoIds: [], goalIds: [], habitId: 'h1', value, extra: { kind: 'streak', target: null },
  createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z', deletedAt: null, ...over,
});

test('no checks: no streak', () => {
  expect(streakOf(habit, [], '2027-01-05')).toEqual({ current: 0, best: 0 });
});

test('consecutive held days ending today, across a year boundary', () => {
  const days = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'];
  expect(streakOf(habit, days.map((d) => check(d, 1)), '2027-01-02')).toEqual({ current: 4, best: 4 });
});

test('today not yet done: the run ending yesterday still counts', () => {
  const days = ['2026-12-30', '2026-12-31', '2027-01-01'];
  expect(streakOf(habit, days.map((d) => check(d, 1)), '2027-01-02')).toEqual({ current: 3, best: 3 });
});

test('a slipped day breaks the run; best remembers the longer earlier one', () => {
  const checks = [
    check('2026-12-25', 1), check('2026-12-26', 1), check('2026-12-27', 1), check('2026-12-28', 1),
    check('2026-12-29', 0), check('2026-12-30', 1), check('2026-12-31', 1),
  ];
  expect(streakOf(habit, checks, '2026-12-31')).toEqual({ current: 2, best: 4 });
});

test('today slipped: current is 0 even if yesterday was held', () => {
  const checks = [check('2027-01-01', 1), check('2027-01-02', 0)];
  expect(streakOf(habit, checks, '2027-01-02')).toEqual({ current: 0, best: 1 });
});

test('a gap day (no check) breaks the run', () => {
  const checks = [check('2027-01-01', 1), check('2027-01-03', 1)];
  expect(streakOf(habit, checks, '2027-01-03')).toEqual({ current: 1, best: 1 });
});

test('ignores deleted checks, other habits and other kinds of entry', () => {
  const checks = [
    check('2027-01-02', 1, { deletedAt: '2027-01-02T01:00:00.000Z' }),
    check('2027-01-02', 1, { habitId: 'other' }),
    check('2027-01-02', 1, { type: 'note' }),
    check('2027-01-01', 1),
  ];
  expect(streakOf(habit, checks, '2027-01-02')).toEqual({ current: 1, best: 1 });
});

test('setStreakDay writes 1 for held, 0 for slipped, and clears; one live check per day', async () => {
  const h = await saveHabit({ name: 'No sugar', icon: 'leaf', kind: 'streak', target: null, unit: null }, at, db);
  await setStreakDay(h.id, '2027-01-03', true, at, db);
  let rows = (await db.entries.toArray()).filter((e) => e.deletedAt === null);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ type: 'habit_check', habitId: h.id, value: 1, extra: { kind: 'streak', target: null } });
  await setStreakDay(h.id, '2027-01-03', false, new Date(at.getTime() + 1000), db);
  rows = (await db.entries.toArray()).filter((e) => e.deletedAt === null);
  expect(rows).toHaveLength(1);
  expect(rows[0].value).toBe(0);
  await setStreakDay(h.id, '2027-01-03', null, new Date(at.getTime() + 2000), db);
  expect((await db.entries.toArray()).filter((e) => e.deletedAt === null)).toHaveLength(0);
});
