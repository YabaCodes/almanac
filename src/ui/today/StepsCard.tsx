import { addToHabitValue } from '../../data/repo';
import { percent } from '../../domain/todayModel';
import type { Habit } from '../../domain/types';
import { fmt } from './format';

const R = 24;
const CIRC = 2 * Math.PI * R;

/**
 * Movement: today's steps (tap the number to type them), a ring toward the target, and +1,000, +2,500 and −1k
 * (never below 0).
 */
export function StepsCard({ habit, day, value, onType }: { habit: Habit; day: string; value: number | null; onType: () => void }) {
  const steps = value ?? 0;
  const target = habit.target ?? 0;
  const fill = target > 0 ? Math.min(1, steps / target) : 0;
  const reached = target > 0 && steps >= target;
  return (
    <div class="t-sub-card t-steps" role="group" aria-labelledby="t-steps-title">
      <div class="t-row">
        <h2 class="kicker t-flat" id="t-steps-title">Movement</h2>
        <button type="button" class="t-steps-num" data-reached={reached} data-testid="steps-count" aria-label={`${fmt(steps)} steps. Type a number`} onClick={onType}>
          {fmt(steps)}
        </button>
      </div>
      <div class="t-steps-body">
        <div class="t-steps-ring" role="img" aria-label={target > 0 ? `${percent(fill)}% of ${fmt(target)} steps` : 'No target'}>
          <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
            <circle class="t-steps-track" cx="28" cy="28" r={R} />
            <circle
              class="t-steps-arc" data-reached={reached} cx="28" cy="28" r={R}
              stroke-dasharray={CIRC} stroke-dashoffset={CIRC * (1 - fill)} transform="rotate(-90 28 28)"
            />
          </svg>
          <span aria-hidden="true">{target > 0 ? `${percent(fill)}%` : '—'}</span>
        </div>
        <div class="t-btns">
          <button type="button" class="t-btn" onClick={() => void addToHabitValue(habit.id, day, 1000)}>+1,000</button>
          <button type="button" class="t-btn t-btn-lime" onClick={() => void addToHabitValue(habit.id, day, 2500)}>+2,500</button>
          <button type="button" class="t-btn t-btn-quiet" disabled={steps <= 0} onClick={() => void addToHabitValue(habit.id, day, -1000)}>−1k</button>
        </div>
      </div>
    </div>
  );
}
