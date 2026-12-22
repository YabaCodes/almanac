import type { weeklyProgress } from '../domain/weeklyProgress';
import { WEEK_TOGGLES } from '../ui/habits/options';
import { formatDay } from '../domain/day';

type Progress = NonNullable<ReturnType<typeof weeklyProgress>>;
export function WeeklyProgress({ value, upcoming }: { value: Progress; upcoming?: string }) {
  const { days, count, status, target, minimum, note } = value;
  const reached = target > 0 && count >= minimum;
  const daysLabel = value.weekdays
    ? WEEK_TOGGLES.filter((t) => value.weekdays?.includes(t.day))
        .map((t) => t.label)
        .join(' · ')
    : '';
  return (
    <span class="weekTarget">
      {note && <small>{note}</small>}
      {upcoming ? (
        <small>Starts {formatDay(upcoming, 'short')}</small>
      ) : (
        <span class="weekMarks" aria-hidden="true">
          {days.map((state, i) => (
            <span key={i} data-state={state}>
              {'MTWTFSS'[i]}
            </span>
          ))}
        </span>
      )}
      {status === 'Opening week' && !upcoming && (
        <small>
          Opening week · {count} {count === 1 ? 'day' : 'days'} logged
        </small>
      )}
      <small aria-live="polite" data-reached={reached}>
        {value.weekdays
          ? upcoming
            ? daysLabel
            : count + ' of ' + target + ' scheduled days this week'
          : upcoming || status === 'Opening week'
            ? minimum + ' days minimum · ' + target + ' days target'
            : (count > target ? count : count + ' / ' + target) + ' days this week · ' + status}
      </small>
    </span>
  );
}
