import { percent, type TodayModel } from '../../domain/todayModel';

const R = 31;
const CIRC = 2 * Math.PI * R;

export interface RhythmTile { label: string; value: string }

/**
 * Daily Rhythm (plum): today's readiness as a big % and a ring with "n/m", the change since yesterday, mood and
 * energy from the check-in, and small tiles for the streak, water and steps that exist.
 */
export function RhythmCard({ model, checkin, tiles }: {
  model: TodayModel; checkin: { mood: number; energy: number } | null; tiles: RhythmTile[];
}) {
  const f = model.fraction;
  const [yesterday, now] = model.curve.week.slice(-2);
  const delta = yesterday !== null && now !== null ? percent(now) - percent(yesterday) : null;
  return (
    <section class="card t-card card-plum t-rhythm" aria-labelledby="t-rhythm-title">
      <div class="t-row">
        <h2 class="kicker t-flat" id="t-rhythm-title">Daily Rhythm</h2>
        {delta !== null && (
          <span class="t-lime-chip" title="Since yesterday" aria-label={`${Math.abs(delta)} points ${delta < 0 ? 'below' : 'above'} yesterday`}>
            {delta > 0 ? '+' : delta < 0 ? '−' : '±'}{Math.abs(delta)}%
          </span>
        )}
      </div>
      <div class="t-rhythm-mid">
        <div class="t-rhythm-text">
          {f === null || !model.logged
            ? <p class="t-big t-nodata" data-testid="readiness">No data yet</p>
            : <p class="t-big" data-testid="readiness">{percent(f)}%</p>}
          <p class="t-rhythm-sub" data-testid="mood-energy">
            {checkin ? `Mood ${checkin.mood}/5 · Energy ${checkin.energy}/5` : 'No check-in yet'}
          </p>
        </div>
        <div class="t-ring" role="img" aria-label={model.total > 0 ? `${model.done} of ${model.total} habits done` : 'No habits today'}>
          <svg width="74" height="74" viewBox="0 0 74 74" aria-hidden="true">
            <circle class="t-ring-track" cx="37" cy="37" r={R} />
            <circle
              class="t-ring-arc" cx="37" cy="37" r={R}
              stroke-dasharray={CIRC} stroke-dashoffset={CIRC * (1 - Math.min(1, Math.max(0, f ?? 0)))}
              transform="rotate(-90 37 37)"
            />
          </svg>
          <span aria-hidden="true">{model.total > 0 ? `${model.done}/${model.total}` : '—'}</span>
        </div>
      </div>
      {tiles.length > 0 && (
        <dl class="t-tiles">
          {tiles.map((t) => (
            <div key={t.label} class="t-tile">
              <dt>{t.label}</dt>
              <dd>{t.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
