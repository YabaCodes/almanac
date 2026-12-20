import type { RhythmData, RhythmItem } from '../../domain/todayModel';
import type { Habit } from '../../domain/types';
import { Icon } from '../common/Icon';

/** Today's Rhythm: the day's time blocks in order, ticked when their habits are done, NEXT on the first open one. */
export function TodayRhythm({ items, habits, rollover }: { items: RhythmItem[]; habits: Habit[]; rollover: number }) {
  const nameOf = new Map(habits.map((h) => [h.id, h.name]));
  const sub = (d: RhythmData) => d.note.trim()
    || [...d.habitIds.map((id) => nameOf.get(id)).filter(Boolean), ...(d.checkin ? ['Check-in'] : [])].join(' · ');
  return (
    <section class="card t-card t-today-rhythm" aria-labelledby="t-today-rhythm-title">
      <div class="t-row">
        <h2 class="kicker t-flat" id="t-today-rhythm-title">Today's Rhythm</h2>
        <span class="t-mono-note">Day ends {String(rollover).padStart(2, '0')}:00</span>
      </div>
      {items.length === 0 ? (
        <p class="t-empty">No time blocks yet. <a href="#/settings">Set your day's rhythm in Settings</a></p>
      ) : (
        <ol class="t-blocks">
          {items.map(({ plan, done, next }) => {
            const data = plan.data as unknown as RhythmData;
            const s = sub(data);
            return (
              <li key={plan.id} class="t-block" data-done={done} data-next={next} data-testid="rhythm-block">
                <span class="t-block-time">{data.time}</span>
                <span class="t-block-text">
                  <span class="t-block-title">
                    <span class="t-block-name">{plan.title}</span>
                    {next && <span class="t-next">Next</span>}
                  </span>
                  {s && <span class="t-block-sub">{s}</span>}
                </span>
                <span class="t-check t-check-small" data-done={done} aria-label={done ? 'done' : 'open'} role="img">
                  {done && <Icon name="Check" size={11} />}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      <a class="t-wide-link" href="#/year">Open 2027 Focus Map →</a>
    </section>
  );
}
