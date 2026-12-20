import { useState } from 'preact/hooks';
import { addDays, formatDay } from '../../domain/day';
import { percent, type TodayModel } from '../../domain/todayModel';

const W = 280;
const H = 96;
const PAD_X = 14;
const PAD_Y = 14;

/** Labels under the points: weekdays for the week, a date every seventh day for the month; today is "Today". */
function labels(today: string, n: number): (string | null)[] {
  return Array.from({ length: n }, (_, i) => {
    if (i === n - 1) return 'Today';
    const day = addDays(today, i - (n - 1));
    if (n <= 7) return formatDay(day, 'short').split(' ')[0];
    return (n - 1 - i) % 7 === 0 ? formatDay(day, 'short').split(' ').slice(1).join(' ') : null;
  });
}

/** A smooth path through the points (days with no data are left out and the line runs past them). */
function smooth(pts: { x: number; y: number }[]): string {
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const cx = (a.x + b.x) / 2;
    d += ` C ${cx} ${a.y}, ${cx} ${b.y}, ${b.x} ${b.y}`;
  }
  return d;
}

/** Consistency Curve (teal): readiness over the last 7 or 30 days as an area line, with today's "now" chip. */
export function ConsistencyCurve({ today, curve }: { today: string; curve: TodayModel['curve'] }) {
  const [range, setRange] = useState<'week' | 'month'>('week');
  const values = range === 'week' ? curve.week : curve.month;
  const known = values.filter((v): v is number => v !== null);
  const avg = range === 'week' ? curve.weekAvg : known.length === 0 ? null : known.reduce((s, v) => s + v, 0) / known.length;
  const names = labels(today, values.length);
  const step = (W - PAD_X * 2) / (values.length - 1);
  const pts = values.flatMap((v, i) => (v === null ? [] : [{ i, x: PAD_X + i * step, y: H - PAD_Y - v * (H - PAD_Y * 2) }]));
  const last = values[values.length - 1];
  const lastPt = pts.length > 0 && pts[pts.length - 1].i === values.length - 1 ? pts[pts.length - 1] : null;
  const summary = values
    .map((v, i) => `${names[i] ?? formatDay(addDays(today, i - (values.length - 1)), 'short')} ${v === null ? 'no data' : `${percent(v)}%`}`)
    .join(', ');

  return (
    <section class="card t-card card-teal t-curve" aria-labelledby="t-curve-title">
      <div class="t-row t-row-top">
        <div>
          <h2 class="kicker t-flat" id="t-curve-title">Consistency Curve</h2>
          <p class="t-avg" data-testid="curve-avg">
            {range === 'week' ? '7-day' : '30-day'} avg: {avg === null ? 'No data yet' : `${percent(avg)}%`}
          </p>
        </div>
        <div class="t-toggle" role="group" aria-label="Curve range">
          <button type="button" aria-pressed={range === 'week'} onClick={() => setRange('week')}>Week</button>
          <button type="button" aria-pressed={range === 'month'} onClick={() => setRange('month')}>Month</button>
        </div>
      </div>
      {pts.length === 0 ? (
        <p class="t-curve-empty">No data yet. Tick a habit and today starts the curve.</p>
      ) : (
        <div class="t-curve-plot">
          {/* The chip is placed in the SVG's own box, so its percentages match the drawing (the labels sit below). */}
          <div class="t-curve-area">
            <svg class="t-curve-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Readiness, ${range === 'week' ? 'last 7 days' : 'last 30 days'}: ${summary}`} data-points={values.length}>
              <defs>
                <linearGradient id="t-curve-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" class="t-curve-stop" stop-opacity="0.35" />
                  <stop offset="100%" class="t-curve-stop" stop-opacity="0" />
                </linearGradient>
              </defs>
              <line class="t-curve-guide" x1={PAD_X} y1={PAD_Y} x2={W - PAD_X} y2={PAD_Y} />
              <line class="t-curve-guide" x1={PAD_X} y1={H / 2} x2={W - PAD_X} y2={H / 2} />
              {pts.length > 1 && (
                <>
                  <path d={`${smooth(pts)} L ${pts[pts.length - 1].x} ${H} L ${pts[0].x} ${H} Z`} fill="url(#t-curve-fill)" />
                  <path class="t-curve-line" d={smooth(pts)} />
                </>
              )}
              {pts.map((p) => (
                <circle key={p.i} class={p === lastPt ? 't-curve-now' : 't-curve-dot'} cx={p.x} cy={p.y} r={p === lastPt ? 4.5 : range === 'week' ? 2.6 : 1.8} />
              ))}
            </svg>
            {/* Text in HTML, so it stays 11 px whatever the card's width. */}
            {lastPt && last !== null && (
              <span
                class="t-curve-chip" data-testid="curve-now" data-below={lastPt.y < 40} aria-hidden="true"
                style={{ left: `${(lastPt.x / W) * 100}%`, top: `${(lastPt.y / H) * 100}%` }}
              >
                {percent(last)}% now
              </span>
            )}
          </div>
          <div class="t-curve-labels" aria-hidden="true">
            {names.map((name, i) => name && (
              <span key={i} style={i === names.length - 1 ? { right: 0 } : { left: `${((PAD_X + i * step) / W) * 100}%`, transform: 'translateX(-50%)' }}>{name}</span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
