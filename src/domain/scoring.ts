/** Which habits count on a day, and how that becomes a tile colour. */
import { weekday } from './day';
import type { Entry, Habit, HabitKind, HabitSchedule, ScheduleRule } from './types';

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

export function isWeeklyTarget(rule: ScheduleRule): rule is Extract<ScheduleRule, {type:'perWeek'}> & {minimum:number} {
  return rule.type === 'perWeek' && typeof rule.minimum === 'number' &&
    Number.isInteger(rule.minimum) && rule.minimum > 0 && rule.minimum <= rule.times;
}

/** A focused day scores essentials alone, even on a rest day. Earlier schedules retain their scores. */
export function scoringHabits(day: string, habits: Habit[], schedules: HabitSchedule[]) {
  // A weekly minimum has its own score even if no daily essentials are configured.
  const daily = habits.filter(h => !isWeeklyTarget(ruleOn(schedules, h.id, day)));
  const core = daily.filter(h => ruleOn(schedules, h.id, day).essential);
  return core.length ? core : daily;
}

/** Is the habit expected on this day? Weekly habits are never "expected" on a particular day. */
export function isScheduled(rule: ScheduleRule, day: string): boolean {
  if (rule.type === 'daily') return true;
  if (rule.type === 'weekdays') return rule.days.includes(weekday(day));
  return false;
}

/** What a habit asks for on a day: its kind and target. */
export type HabitGoal = Pick<Habit, 'kind' | 'target'>;

const KINDS: HabitKind[] = ['done', 'count', 'minutes', 'streak'];

/**
 * The goal a check was logged against: `extra.kind` / `extra.target`, written with every check
 * (`setHabitValue`), so editing a habit later never rescores the days already logged. Null if absent or unreadable.
 */
export function checkGoal(check: Entry): HabitGoal | null {
  const { kind, target } = check.extra ?? {};
  if (typeof kind !== 'string' || !KINDS.includes(kind as HabitKind)) return null;
  if (target !== null && !(typeof target === 'number' && Number.isFinite(target))) return null;
  return { kind: kind as HabitKind, target };
}

const newer = (a: Entry, b: Entry) => a.updatedAt > b.updatedAt || (a.updatedAt === b.updatedAt && a.id > b.id);

/**
 * A habit on a day: the sum of its live checks (null when none) and the goal they are scored against,
 * which is the newest live check's snapshot, else the habit's kind and target as they are now.
 */
export function habitDay(habit: Habit, checks: Entry[], day: string): { value: number | null; goal: HabitGoal } {
  let value: number | null = null;
  let newest: Entry | null = null;
  for (const e of checks) {
    if (e.type !== 'habit_check' || e.deletedAt !== null || e.habitId !== habit.id || e.day !== day) continue;
    value = (value ?? 0) + (e.value ?? 0);
    if (checkGoal(e) && (!newest || newer(e, newest))) newest = e;
  }
  const goal = (newest && checkGoal(newest)) ?? { kind: habit.kind, target: habit.target };
  return { value, goal };
}

export function isDone(goal: HabitGoal, value: number | null): boolean {
  if (value === null) return false;
  if (goal.kind === 'done' || goal.kind === 'streak') return value >= 1; // streak: 1 held, 0 slipped
  return goal.target !== null && value >= goal.target;
}

/**
 * Share of the day's habits that are done, or null when nothing counts.
 * Denominator: habits scheduled that day, plus perWeek habits done that day,
 * so a weekly habit can only raise a day. Several live checks for one habit
 * and day add up; each day is scored against the goal its checks were logged with.
 */
export function dayFraction(
  day: string,
  habits: Habit[],
  schedules: HabitSchedule[],
  checks: Entry[],
): number | null {
  let total = 0;
  let done = 0;
  for (const habit of scoringHabits(day, habits, schedules)) {
    const { value, goal } = habitDay(habit, checks, day);
    const finished = isDone(goal, value);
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
