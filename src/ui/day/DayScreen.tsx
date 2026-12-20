import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'preact/hooks';
import { allSchedules, entriesBetween, listCommitments, listHabits, listReviews, listTrips, resurfaceCandidates, setHabitValue } from '../../data/repo';
import { addDays, dayOfYear, daysInYear, formatDay, weekdayName } from '../../domain/day';
import { tripDayLabel, tripSpan, tripsOn } from '../../domain/trips';
import { commitmentsFor } from '../../domain/commitments';
import { resurfaceFor, reviewWeekDue, weekStartOf } from '../../domain/review';
import { dayFraction, habitDay, isDone, ruleOn, tileStep } from '../../domain/scoring';
import type { Entry, Habit } from '../../domain/types';
import { hrefFor } from '../../router';
import { SettingsButton } from '../common/SettingsButton';
import { Sheet } from '../common/Sheet';
import { useSetting } from '../hooks';
import { Commitments } from './Commitments';
import { DayLine } from '../today/DayLine';
import { EditEntrySheet } from '../today/EditEntrySheet';
import { EntryList } from '../today/EntryList';
import { HabitRing } from '../today/HabitRing';
import { doneCount, selectRings, valueOf } from '../today/selection';
import { WeeklyReviewCard } from '../review/WeeklyReviewCard';
import { ResurfacedCard } from './ResurfacedCard';
import { TripSheet, type TripTarget } from '../trips/TripSheet';

/**
 * One day: `today` comes from the app's one clock (App's `useToday`), so Today never disagrees with itself.
 * `backLink` shows "Back to <Month>" (every `#/day/...` route; not the Today tab).
 */
export function DayScreen({ day, today, backLink = false }: { day: string; today: string; backLink?: boolean }) {
  const isToday = day === today;
  const isFuture = day > today;
  const [rollover] = useSetting<number>('rolloverHour', 4);
  const start = weekStartOf(day);
  const habits = useLiveQuery(() => listHabits(!isToday), [isToday]);
  const schedules = useLiveQuery(() => allSchedules(), []);
  const week = useLiveQuery(() => entriesBetween(start, addDays(start, 6)), [start]);
  const commitments = useLiveQuery(() => listCommitments(), []);
  const reviews = useLiveQuery(() => (isToday ? listReviews() : Promise.resolve([])), [isToday]);
  const resurfaceFrom = useLiveQuery(() => (isToday ? resurfaceCandidates(today) : Promise.resolve([])), [isToday, today]);
  const [holding, setHolding] = useState<Habit | null>(null);
  const [holdText, setHoldText] = useState('');
  const [editing, setEditing] = useState<Entry | null>(null);
  const trips = useLiveQuery(() => listTrips(), []);
  const [tripTarget, setTripTarget] = useState<TripTarget>(null);
  const tripsToday = tripsOn(day, trips ?? []);

  const ready = habits !== undefined && schedules !== undefined && week !== undefined;
  const year = Number(day.slice(0, 4));
  const todays = (week ?? []).filter((e) => e.day === day);

  // A past day lists every habit (archived included): an archived habit's schedule is `none` only from its archive day.
  const shown = isFuture ? [] : selectRings(habits ?? [], schedules ?? [], day);
  const counts = doneCount(habits ?? [], schedules ?? [], todays, day);

  const step = tileStep(dayFraction(day, habits ?? [], schedules ?? [], todays));
  const yearPct = (dayOfYear(day) / daysInYear(year)) * 100;
  const dueWeek = isToday && reviews !== undefined ? reviewWeekDue(today, reviews) : null;
  const resurfaced = isToday && resurfaceFrom !== undefined ? resurfaceFor(today, resurfaceFrom) : null;
  const dayLineEntry = todays.find((e) => e.type === 'note' && e.extra.dayLine === true);
  const listed = todays.filter((e) => (e.type === 'note' || e.type === 'moment') && e !== dayLineEntry);

  function weeklyDone(h: Habit): number {
    let n = 0;
    for (let i = 0; i < 7; i++) {
      const { value, goal } = habitDay(h, week ?? [], addDays(start, i));
      if (isDone(goal, value)) n++;
    }
    return n;
  }

  function ringProps(h: Habit) {
    // Scored against the goal the day's check was logged with, like the tile and the header count.
    const { value, goal } = habitDay(h, todays, day);
    const done = isDone(goal, value);
    const rule = ruleOn(schedules ?? [], h.id, day);
    const target = goal.target ?? 1;
    const unit = goal.kind === 'minutes' ? 'min' : goal.kind === 'count' ? h.unit ?? '' : '';
    let meta: string;
    if (rule.type === 'perWeek') meta = `${weeklyDone(h)} of ${rule.times} this week`;
    else if (goal.kind === 'done') meta = done ? 'Done' : 'Not yet';
    else meta = `${value ?? 0} / ${target}${unit ? ` ${unit}` : ''}`;
    const fill = goal.kind === 'done' ? (done ? 1 : 0) : (value ?? 0) / target;
    return { done, meta, fill };
  }

  function tap(h: Habit, done: boolean) {
    const full = h.kind === 'done' ? 1 : (h.target ?? 1);
    void setHabitValue(h.id, day, done ? null : full);
  }

  function openHold(h: Habit) {
    const v = valueOf(todays, h.id, day);
    setHoldText(v === null ? '' : String(v));
    setHolding(h);
  }

  async function saveHold() {
    if (!holding) return;
    const t = holdText.trim();
    const n = Number(t);
    if (t === '') await setHabitValue(holding.id, day, null);
    else if (Number.isFinite(n) && n >= 0) await setHabitValue(holding.id, day, n);
    else return;
    setHolding(null);
  }

  return (
    <>
      <header class="today-head">
        <div>
          {backLink && (
            <a class="day-back" href={hrefFor({ name: 'month', month: day.slice(0, 7) })}>
              Back to {formatDay(day, 'long').split(' ')[1]}
            </a>
          )}
          <h1 class="today-date">{formatDay(day, 'long')}</h1>
          <p class="today-sub">
            {weekdayName(day)} · Day <span class="today-num">{dayOfYear(day)}</span> of {daysInYear(year)}
          </p>
        </div>
        <div class="today-head-end">
          <SettingsButton />
          <span
            class="today-tile" data-testid="today-tile" data-step={step}
            role="img" aria-label={`${isToday ? 'Today' : 'This day'}: ${step === 0 ? 'nothing ticked yet' : `step ${step} of 4`}`}
          />
        </div>
      </header>
      {isToday && (
        <div class="year-line" role="img" aria-label={`${Math.round(yearPct)} percent of the year done`}>
          <div style={{ width: `${yearPct}%` }} />
        </div>
      )}

      {tripsToday.map((t) => {
        const span = tripSpan(t)!;
        return (
          <button key={t.id} type="button" class="trip-banner" onClick={() => setTripTarget({ trip: t })}>
            {t.text} · {tripDayLabel(day, span.startDay, span.endDay)}
          </button>
        );
      })}

      {dueWeek !== null && <WeeklyReviewCard weekStart={dueWeek} today={today} />}

      {ready && isToday && shown.length === 0 && (habits ?? []).length === 0 && (
        <section class="card empty-card">
          <p>Habits you tick off each day will live here.</p>
          <a class="btn btn-primary" href="#/habits">Add your first habits</a>
        </section>
      )}

      {ready && isFuture && <p class="muted day-future">Nothing to tick yet</p>}

      {ready && shown.length > 0 && (
        <section aria-label="Habits" class="habits-section">
          <div class="section-head">
            <h2>Habits</h2>
            {counts.total > 0 && <span>{counts.done} of {counts.total} done</span>}
          </div>
          <div class="ring-grid">
            {shown.map((h) => {
              const p = ringProps(h);
              return (
                <HabitRing
                  key={h.id} habit={h} fill={p.fill} done={p.done} meta={p.meta}
                  onTap={() => tap(h, p.done)} onHold={() => openHold(h)}
                />
              );
            })}
          </div>
        </section>
      )}

      {ready && <Commitments entries={commitmentsFor(commitments ?? [], day, today)} day={day} today={today} onOpen={setEditing} />}

      {ready && <DayLine key={day} day={day} isToday={isToday} entry={dayLineEntry} rollover={rollover} />}
      <EntryList entries={listed} heading={isToday ? 'Today' : 'Entries'} onOpen={setEditing} />

      {resurfaced && <ResurfacedCard entry={resurfaced} today={today} />}

      <button type="button" class="btn btn-quiet add-trip" onClick={() => setTripTarget({ day })}>Add trip</button>

      <TripSheet target={tripTarget} onClose={() => setTripTarget(null)} />
      <EditEntrySheet entry={editing} onClose={() => setEditing(null)} />

      <Sheet open={holding !== null} onClose={() => setHolding(null)} title={holding?.name ?? ''}>
        {holding && (
          <form class="habit-form" onSubmit={(e) => { e.preventDefault(); void saveHold(); }}>
            <div class="field">
              <label for="hold-value">
                {holding.kind === 'minutes' ? 'Minutes' : (holding.unit ? holding.unit[0].toUpperCase() + holding.unit.slice(1) : 'Count')}
              </label>
              <input
                id="hold-value" type="number" inputMode="decimal" min="0" value={holdText}
                onInput={(e) => setHoldText(e.currentTarget.value)}
              />
            </div>
            <div class="form-actions">
              <button type="button" class="btn btn-quiet" onClick={() => setHolding(null)}>Cancel</button>
              <button type="submit" class="btn btn-primary">Save</button>
            </div>
          </form>
        )}
      </Sheet>
    </>
  );
}
