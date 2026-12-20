import { Icon } from '../common/Icon';
import type { Habit } from '../../domain/types';
import { takesNumber, usePress } from './usePress';

export interface TrailRowData {
  habit: Habit;
  done: boolean;
  /** For counters and weekly habits: "6 / 15 pages", "1 of 3 this week"; else null. */
  meta: string | null;
  /** The seven days ending today, oldest first. */
  trail: boolean[];
  streak: number;
}

function TrailRow({ row, onTap, onHold }: { row: TrailRowData; onTap: () => void; onHold: () => void }) {
  const { pressing, handlers } = usePress(onTap, onHold, takesNumber(row.habit.kind));
  const { habit, done, meta, trail, streak } = row;
  return (
    <button
      type="button" class="t-trail" data-done={done} data-pressing={pressing}
      aria-pressed={done} aria-label={`${habit.name}: ${done ? 'done' : 'not done'}${meta ? `, ${meta}` : ''}`}
      {...handlers}
    >
      <span class="t-check" aria-hidden="true">{done && <Icon name="Check" size={13} />}</span>
      <span class="t-trail-text">
        <span class="t-trail-name">{habit.name}</span>
        {meta && <span class="t-trail-meta">{meta}</span>}
      </span>
      <span class="t-dots" aria-hidden="true" data-testid="trail-dots">
        {trail.map((on, i) => <span key={i} data-on={on} data-today={i === trail.length - 1} />)}
      </span>
      <span class="t-trail-streak" aria-hidden="true" data-testid="trail-streak">{streak > 0 ? `${streak}d` : ''}</span>
    </button>
  );
}

/** Core Habits · 7D trail: today's habits with their last seven days and current streak. Tap ticks; counters long-press for a number. */
export function HabitTrails({ rows, done, total, onTap, onHold }: {
  rows: TrailRowData[]; done: number; total: number;
  onTap: (row: TrailRowData) => void; onHold: (row: TrailRowData) => void;
}) {
  return (
    <div class="t-trails" role="group" aria-labelledby="t-trails-title">
      <div class="t-row">
        <h2 class="kicker t-flat" id="t-trails-title">Core Habits · 7D Trail</h2>
        {total > 0 && <span class="t-good-text">{done}/{total}</span>}
      </div>
      <ul class="t-trail-list">
        {rows.map((r) => (
          <li key={r.habit.id}><TrailRow row={r} onTap={() => onTap(r)} onHold={() => onHold(r)} /></li>
        ))}
      </ul>
    </div>
  );
}
