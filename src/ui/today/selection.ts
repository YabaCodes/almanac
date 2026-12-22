import { habitDay, isDone, isScheduled, ruleOn, scoringHabits } from '../../domain/scoring';
import type { Entry, Habit, HabitSchedule } from '../../domain/types';

/** Sum of live check values for a habit on a day (null when none). */
export function valueOf(checks: Entry[], habitId: string, day: string): number | null {
  let v: number | null = null;
  for (const e of checks) {
    if (e.type === 'habit_check' && e.habitId === habitId && e.day === day) v = (v ?? 0) + (e.value ?? 0);
  }
  return v;
}

/**
 * Every habit due today: scheduled habits first, then perWeek habits, each in `sort` order. No cap:
 * Today is the only place to tick a habit, so a habit without a ring could never be logged.
 */
export function selectRings(habits: Habit[], schedules: HabitSchedule[], day: string): Habit[] {
  const bySort = (a: Habit, b: Habit) => a.sort - b.sort;
  const scheduled = habits.filter((h) => isScheduled(ruleOn(schedules, h.id, day), day)).sort(bySort);
  const weekly = habits.filter((h) => ruleOn(schedules, h.id, day).type === 'perWeek').sort(bySort);
  return [...scheduled, ...weekly];
}

/** Same population and rule as `dayFraction`: scheduled habits + perWeek habits done today. */
export function doneCount(
  habits: Habit[], schedules: HabitSchedule[], checks: Entry[], day: string,
): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const h of scoringHabits(day, habits, schedules)) {
    const rule = ruleOn(schedules, h.id, day);
    const { value, goal } = habitDay(h, checks, day);
    const finished = isDone(goal, value);
    if (isScheduled(rule, day)) { total++; if (finished) done++; }
    else if (rule.type === 'perWeek' && finished) { total++; done++; }
  }
  return { done, total };
}
