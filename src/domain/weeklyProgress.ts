import { addDays } from './day';
import { weekStartOf } from './review';
import { habitDay, isDone, isWeeklyTarget, ruleOn } from './scoring';
import type { Habit, HabitSchedule, Entry } from './types';

/** One tick per local date, Monday to Sunday. A partial opening week stays a warm-up. */
export function weeklyProgress(habit: Habit, schedules: HabitSchedule[], checks: Entry[], today: string) {
  const rule = ruleOn(schedules, habit.id, today);
  if (!isWeeklyTarget(rule)) return null;
  const start = weekStartOf(today);
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(start, i);
    if (!isWeeklyTarget(ruleOn(schedules, habit.id, day))) return 'off';
    if (day > today) return 'future';
    const { goal, value } = habitDay(habit, checks, day);
    return isDone(goal, value) ? 'done' : day === today ? 'today' : 'open';
  });
  const count = days.filter((d) => d === 'done').length;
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
