import type { HabitIcon, ScheduleRule } from '../../domain/types';
import type { IconName } from '../common/Icon';

export const HABIT_ICONS: { value: HabitIcon; label: string; icon: IconName }[] = [
  { value: 'dumbbell', label: 'Dumbbell', icon: 'Dumbbell' },
  { value: 'languages', label: 'Languages', icon: 'Languages' },
  { value: 'book-open', label: 'Book', icon: 'BookOpen' },
  { value: 'footprints', label: 'Footprints', icon: 'Footprints' },
  { value: 'moon', label: 'Moon', icon: 'Moon' },
  { value: 'droplet', label: 'Droplet', icon: 'Droplet' },
  { value: 'pen-line', label: 'Pen', icon: 'PenLine' },
  { value: 'brain', label: 'Brain', icon: 'Brain' },
  { value: 'leaf', label: 'Leaf', icon: 'Leaf' },
  { value: 'heart', label: 'Heart', icon: 'Heart' },
  { value: 'music', label: 'Music', icon: 'Music' },
  { value: 'sun', label: 'Sun', icon: 'Sun' },
];

export function iconName(value: HabitIcon): IconName {
  return HABIT_ICONS.find((i) => i.value === value)?.icon ?? 'Sun';
}

/** Weekday toggles, Monday first; `day` is 0–6 with 0 = Sunday. */
export const WEEK_TOGGLES = [
  { day: 1, label: 'Mon' }, { day: 2, label: 'Tue' }, { day: 3, label: 'Wed' }, { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' }, { day: 6, label: 'Sat' }, { day: 0, label: 'Sun' },
];

export function describeRule(rule: ScheduleRule): string {
  switch (rule.type) {
    case 'daily': return 'Daily';
    case 'weekdays':
      return WEEK_TOGGLES.filter((t) => rule.days.includes(t.day)).map((t) => t.label).join(', ');
    case 'perWeek': return rule.minimum ? `${rule.minimum} minimum · ${rule.times} days/week` : `${rule.times}× a week`;
    case 'none': return 'Not scheduled';
  }
}

export function sameRule(a: ScheduleRule, b: ScheduleRule): boolean {
  if (a.type !== b.type) return false;
  if (a.type === 'weekdays' && b.type === 'weekdays') {
    return [...a.days].sort().join() === [...b.days].sort().join();
  }
  if (a.type === 'perWeek' && b.type === 'perWeek') return a.times === b.times && a.minimum === b.minimum;
  return true;
}
