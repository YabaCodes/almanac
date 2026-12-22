import {usePreview} from './preview';
import { setStreakDay } from '../../data/repo';
import { nextMilestone } from '../../domain/todayModel';
import type { Habit } from '../../domain/types';

/**
 * A streak habit: its current run of held days, the best run, the way to the next milestone, and Held / Slipped
 * for today (tapping the pressed one again clears the day).
 */
export function StreakCard({ habit, day, today, current, best }: {
  habit: Habit; day: string; today: boolean | null; current: number; best: number;
}) {
  const draft=usePreview();
  const goal = nextMilestone(current);
  const held = today === true;
  const slipped = today === false;
  return (
    <div class="t-streak" role="group" aria-label={`${habit.name} streak`} data-testid="streak-card">
      <div class="t-streak-count">
        <span class="t-streak-num" data-testid="streak-days">{current}</span>
        <span class="t-streak-unit">{current === 1 ? 'day' : 'days'}</span>
      </div>
      <div class="t-streak-mid">
        <p class="t-streak-name">{habit.name}</p>
        <p class="t-streak-sub">Best {best}d · {goal - current} to {goal}d</p>
        <div class="t-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, (current / goal) * 100)}%` }} /></div>
      </div>
      <div class="t-streak-btns">
        <button type="button" class="t-held" aria-pressed={held} onClick={() => draft?draft.set(habit.id,held?null:1):void setStreakDay(habit.id, day, held ? null : true)}>
          Held{held && <span aria-hidden="true"> ✓</span>}
        </button>
        <button type="button" class="t-slipped" aria-pressed={slipped} onClick={() => draft?draft.set(habit.id,slipped?null:0):void setStreakDay(habit.id, day, slipped ? null : false)}>
          Slipped
        </button>
      </div>
    </div>
  );
}
