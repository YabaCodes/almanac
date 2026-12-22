import type { weeklyProgress } from '../domain/weeklyProgress';
import { formatDay } from '../domain/day';

type Progress = NonNullable<ReturnType<typeof weeklyProgress>>;
export function WeeklyProgress({ value, upcoming }: { value: Progress; upcoming?: string }) {
  const { days, count, status, target, minimum, note } = value;
  const reached = count >= minimum;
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
        {upcoming || status === 'Opening week'
          ? minimum + ' days minimum · ' + target + ' days target'
          : (count > target ? count : count + ' / ' + target) + ' days this week · ' + status}
      </small>
    </span>
  );
}
