import { addToHabitValue } from '../../data/repo';
import { percent } from '../../domain/todayModel';
import type { Habit } from '../../domain/types';

const MAX_DOTS = 12;

/** Hydration: cups toward the target, a glass that fills, − and +1 Cup (never below 0; past the target is fine). */
export function WaterCard({ habit, day, value }: { habit: Habit; day: string; value: number | null }) {
  const cups = value ?? 0;
  const target = habit.target ?? 0;
  const fill = target > 0 ? Math.min(1, cups / target) : 0;
  const reached = target > 0 && cups >= target;
  const unit = habit.unit?.trim() || 'cups';
  return (
    <div class="t-sub-card t-water" role="group" aria-labelledby="t-water-title">
      <div class="t-row">
        <h2 class="kicker t-flat" id="t-water-title">Hydration</h2>
        {target > 0 && <span class="t-water-pct" data-reached={reached}>{reached ? 'Target reached' : `${percent(fill)}%`}</span>}
      </div>
      <div class="t-water-body">
        <div class="glass-cup" role="img" aria-label={`Glass ${percent(fill)}% full`}>
          <div class="glass-liquid" data-testid="glass-liquid" style={{ height: `${fill * 100}%` }} />
          <div class="glass-shine" />
        </div>
        <div class="t-water-main">
          <p class="t-count" data-testid="water-count">
            <span class="t-count-num">{cups}</span>
            <span class="t-count-of"> / {target} {unit}</span>
          </p>
          {target > 0 && target <= MAX_DOTS && (
            <div class="t-cup-dots" aria-hidden="true">
              {Array.from({ length: target }, (_, i) => <span key={i} data-on={i < cups} />)}
            </div>
          )}
          <div class="t-btns">
            <button
              type="button" class="t-btn t-btn-round" aria-label={`Remove a cup of ${habit.name}`} disabled={cups <= 0}
              onClick={() => void addToHabitValue(habit.id, day, -1)}
            >−</button>
            <button type="button" class="t-btn t-btn-blue" onClick={() => void addToHabitValue(habit.id, day, 1)}>+1 Cup</button>
          </div>
        </div>
      </div>
    </div>
  );
}
