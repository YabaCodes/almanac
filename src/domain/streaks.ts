/** Streak habits: a day is held (value 1, done) or slipped (value 0, not done). Pure. */
import { addDays } from './day';
import { habitDay, isDone } from './scoring';
import type { Entry, Habit } from './types';

/**
 * Consecutive done days ending today (or yesterday while today has no check yet), and the longest run ever.
 * A day with no check, or a slipped one, breaks the run; a slip logged today makes the current run 0.
 */
export function streakOf(habit: Habit, checks: Entry[], today: string): { current: number; best: number } {
  // Only this habit's checks: each day below reads them again, so the scan stays small as the year fills up.
  const own = checks.filter((e) => e.type === 'habit_check' && e.deletedAt === null && e.habitId === habit.id);
  const days = new Set(own.map((e) => e.day));
  const done = new Set<string>();
  for (const day of days) {
    const { value, goal } = habitDay(habit, own, day);
    if (isDone(goal, value)) done.add(day);
  }
  let best = 0;
  for (const day of done) {
    if (done.has(addDays(day, -1))) continue; // not the first day of a run
    let n = 1;
    while (done.has(addDays(day, n))) n++;
    best = Math.max(best, n);
  }
  let current = 0;
  // Today still open (no check) leaves yesterday's run alive; a slip logged today ends it.
  let cursor = done.has(today) ? today : days.has(today) ? null : addDays(today, -1);
  if (cursor === null) return { current, best };
  while (done.has(cursor)) { current++; cursor = addDays(cursor, -1); }
  return { current, best };
}
