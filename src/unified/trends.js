// The series behind the progress charts: how a habit, the day's essentials or
// a body measurement moved week by week. Each week is counted the way the
// review counts it, so a chart and the review never disagree.
import { monday, shift, inRange, value, sum, trainingWeek } from "./domain.js";
import { applies, living, essentialsOn, minutes } from "./plan.js";

// The weeks up to the one holding `upto`, oldest first. A week keeps only the
// days the app takes entries for, and the last one stops at `upto`.
export function weeksBack(upto, count = 12) {
  const last = monday(upto),
    out = [];
  for (let j = count - 1; j >= 0; j--) {
    const from = shift(last, -7 * j),
      days = Array.from({ length: 7 }, (_, i) => shift(from, i)).filter(
        (d) => d <= upto && inRange(d),
      );
    if (days.length) out.push({ from, days, partial: days.length < 7 });
  }
  return out;
}
const point = (w, n, of) => ({
  from: w.from,
  to: w.days.at(-1),
  partial: w.partial,
  n,
  of,
  rate: Math.min(1, n / of),
});
// Strength adherence is separate from manual recovery and cardio checks.
export function strengthSeries(s, target, upto) {
  return weeksBack(upto).map((w) => {
    const week = trainingWeek(s, w.from, target);
    const completed = week.sessions.filter((t) => w.days.includes(t.date));
    return point(w, new Set(completed.map((t) => t.date)).size, week.target);
  });
}
// One habit, week by week: what was done against what the week asked for.
// That is the days the habit applies to, or its weekly target scaled to the
// days it was part of the plan. Weeks that asked for nothing are left out.
export function habitSeries(s, h, upto, count = 12) {
  return weeksBack(upto, count).flatMap((w) => {
    const lived = w.days.filter((d) => living(h, d)).length,
      of = h.target
        ? Math.round((h.target * lived) / 7)
        : w.days.filter((d) => applies(h, d)).length;
    return of
      ? [
          point(
            w,
            sum(w.days, (d) => +value(s, d, h.id)),
            of,
          ),
        ]
      : [];
  });
}
// Every essential of every day in the week, as one count.
export function essentialSeries(s, plan, upto, count = 12) {
  return weeksBack(upto, count).flatMap((w) => {
    let n = 0,
      of = 0;
    for (const d of w.days)
      for (const k of essentialsOn(plan, d)) {
        of++;
        if (value(s, d, k)) n++;
      }
    return of ? [point(w, n, of)] : [];
  });
}
// One body measurement over time, oldest first, without the blanks.
export function bodySeries(measures, key) {
  return measures
    .filter((m) => m[key] !== "" && m[key] != null && Number.isFinite(+m[key]))
    .map((m) => ({ date: m.date, v: +m[key] }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
// Round bounds for a chart's value axis, with room above and below, and the
// three values its grid lines sit on.
export function trendScale(values) {
  const min = Math.min(...values),
    max = Math.max(...values),
    span = Math.max(max - min, 1),
    step =
      [1, 2, 5, 10, 20, 50, 100, 200, 500].find((x) => span / x <= 3) || 1000;
  let lo = Math.floor(min / step) * step,
    hi = Math.ceil(max / step) * step;
  if (lo === min) lo -= step;
  if (hi === max) hi += step;
  if (lo < 0 && min >= 0) lo = 0;
  return { lo, hi, ticks: [lo, (lo + hi) / 2, hi] };
}
// The first day anything was recorded: a tick, minutes or a workout. A chart
// starts at that week, so the weeks before the app was in use do not read as
// weeks of nothing done.
export function firstEntry(s) {
  const days = Object.keys(s.checks || {})
    .filter((d) => Object.values(s.checks[d] || {}).some((v) => +v > 0))
    .concat((s.sessions || []).map((x) => x.date).filter(Boolean));
  return days.length ? days.reduce((a, b) => (a < b ? a : b)) : null;
}
export const since = (series, first) =>
  first ? series.filter((w) => w.to >= first) : [];
