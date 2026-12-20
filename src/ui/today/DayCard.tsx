import { formatDay, parseDay, weekdayName } from '../../domain/day';
import type { TodayModel } from '../../domain/todayModel';
import type { ComponentChildren } from 'preact';

/** "Sunday · 20 Dec 2026" */
export function longDate(day: string): string {
  return `${weekdayName(day)} · ${formatDay(day, 'short').split(' ').slice(1).join(' ')} ${parseDay(day).y}`;
}

/**
 * The day card: the date, "n/m done", the headline with its italic emphasis, a sentence about the day, a button
 * for the next thing and the share of the year gone. With no habits at all it invites adding some instead.
 */
export function DayCard({ today, model, hasHabits, action, children }: {
  today: string; model: TodayModel; hasHabits: boolean;
  /** The dark pill: the next thing to do (or the habits link on a first launch); none when there is nothing left. */
  action: ComponentChildren;
  /** Trips under way today. */
  children?: ComponentChildren;
}) {
  const year = parseDay(today).y;
  const yearPct = Math.min(100, Math.ceil(model.yearPct - 1e-9));
  const sentence = hasHabits ? model.sentence : 'Habits you tick off each day will live here.';
  return (
    <section class="card t-card t-day ruler-top" data-testid="day-card" aria-labelledby="t-headline">
      <div class="t-row">
        <span class="kicker t-flat" data-testid="today-date">{longDate(today)}</span>
        {model.total > 0 && <span class="t-done-chip">{model.done}/{model.total} done</span>}
      </div>
      <h1 id="t-headline" class="t-headline">{model.headline} <em>{model.emphasis}</em></h1>
      {sentence && <p class="t-sentence">{sentence}</p>}
      {children}
      <div class="t-day-foot">
        {action ?? <span />}
        <div class="t-year" role="img" aria-label={`${yearPct}% of ${year} gone`}>
          <span aria-hidden="true">{yearPct}% of {year}</span>
          <span class="t-year-bar" aria-hidden="true"><span style={{ width: `${model.yearPct}%` }} /></span>
        </div>
      </div>
    </section>
  );
}
