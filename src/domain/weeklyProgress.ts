import { addDays } from './day';
import { weekStartOf } from './review';
import { habitDay, isDone, isScheduled, isWeeklyTarget, ruleOn } from './scoring';
import type { Habit, HabitSchedule, Entry } from './types';

/** One tick per local date, Monday to Sunday. A partial opening week stays a warm-up. */
export function weeklyProgress(habit: Habit, schedules: HabitSchedule[], checks: Entry[], today: string) {
  const rule = ruleOn(schedules, habit.id, today);
  const fixed = rule.type === 'weekdays' && !!rule.goalId;
  if (!fixed && !isWeeklyTarget(rule)) return null;
  const start = weekStartOf(today);
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(start, i);
    const scheduled = ruleOn(schedules, habit.id, day);
    if (fixed ? !isScheduled(scheduled, day) : !isWeeklyTarget(scheduled)) return 'off';
    if (day > today) return 'future';
    const { goal, value } = habitDay(habit, checks, day);
    return isDone(goal, value) ? 'done' : day === today ? 'today' : 'open';
  });
  const count = days.filter((d) => d === 'done').length;
  if (rule.type === 'weekdays') {
    const target = days.filter((d) => d !== 'off').length;
    return {
      days,
      count,
      target,
      minimum: target,
      goalId: rule.goalId,
      weekdays: rule.days,
      status: target > 0 && count === target ? 'Target met' : 'Scheduled days',
      note: undefined,
    };
  }
  const status =
    count >= rule.times
      ? 'Target met'
      : count >= rule.minimum
        ? 'Minimum met'
        : days.filter((d) => d !== 'off').length < rule.minimum
          ? 'Opening week'
          : rule.minimum + ' days minimum';
  return {
    days,
    count,
    status,
    target: rule.times,
    minimum: rule.minimum,
    goalId: rule.goalId,
    note: rule.note,
  };
}
