/** Which habits count on a day, and how that becomes a tile colour. */
import { weekday } from './day';
import type { Entry, Habit, HabitSchedule, ScheduleRule } from './types';

const NONE: ScheduleRule = { type: 'none' };

/** The rule in force on `day`: the live schedule with the latest `effectiveFrom <= day`, else none. */
export function ruleOn(schedules: HabitSchedule[], habitId: string, day: string): ScheduleRule {
  let best: HabitSchedule | null = null;
  for (const s of schedules) {
    if (s.habitId !== habitId || s.deletedAt !== null || s.effectiveFrom > day) continue;
    if (
      !best ||
      s.effectiveFrom > best.effectiveFrom ||
      (s.effectiveFrom === best.effectiveFrom && s.updatedAt > best.updatedAt)
    ) best = s;
  }
  return best ? best.rule : NONE;
}

/** Is the habit expected on this day? Weekly habits are never "expected" on a particular day. */
export function isScheduled(rule: ScheduleRule, day: string): boolean {
  if (rule.type === 'daily') return true;
  if (rule.type === 'weekdays') return rule.days.includes(weekday(day));
  return false;
}

export function isDone(habit: Habit, value: number | null): boolean {
  if (value === null) return false;
  if (habit.kind === 'done') return value >= 1;
  return habit.target !== null && value >= habit.target;
}

/**
 * Share of the day's habits that are done, or null when nothing counts.
 * Denominator: habits scheduled that day, plus perWeek habits done that day,
 * so a weekly habit can only raise a day. Several live checks for one habit
 * and day add up.
 */
export function dayFraction(
  day: string,
  habits: Habit[],
  schedules: HabitSchedule[],
  checks: Entry[],
): number | null {
  let total = 0;
  let done = 0;
  for (const habit of habits) {
    let value: number | null = null;
    for (const e of checks) {
      if (e.type !== 'habit_check' || e.deletedAt !== null || e.habitId !== habit.id || e.day !== day) continue;
      value = (value ?? 0) + (e.value ?? 0);
    }
    const finished = isDone(habit, value);
    const rule = ruleOn(schedules, habit.id, day);
    if (isScheduled(rule, day)) {
      total++;
      if (finished) done++;
    } else if (rule.type === 'perWeek' && finished) {
      total++;
      done++;
    }
  }
  return total === 0 ? null : done / total;
}

export function tileStep(f: number | null): 0 | 1 | 2 | 3 | 4 {
  if (f === null || f <= 0) return 0;
  if (f <= 0.25) return 1;
  if (f <= 0.5) return 2;
  if (f < 1) return 3;
  return 4;
}
