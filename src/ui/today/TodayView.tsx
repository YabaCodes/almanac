import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { listPlans } from '../../data/plans';
import { allSchedules, entriesBetween, listHabitChecks, listHabits, listTrips, setHabitValue } from '../../data/repo';
import { addDays, dayOfYear, daysInYear, parseDay } from '../../domain/day';
import { checkinFor, weekStartOf } from '../../domain/review';
import { habitDay, isDone, ruleOn } from '../../domain/scoring';
import { streakOf } from '../../domain/streaks';
import { stepsHabit, streakHabits, todayModel, trailOf, waterHabit } from '../../domain/todayModel';
import { tripDayLabel, tripSpan, tripsOn } from '../../domain/trips';
import type { Entry, Habit } from '../../domain/types';
import { ObsidianSheet } from '../obsidian/ObsidianSheet';
import { CheckinSheet } from '../checkin/CheckinSheet';
import { SettingsButton } from '../common/SettingsButton';
import { useSetting } from '../hooks';
import { TripSheet, type TripTarget } from '../trips/TripSheet';
import { ConsistencyCurve } from './ConsistencyCurve';
import { DayCard } from './DayCard';
import { EditEntrySheet } from './EditEntrySheet';
import { EntryList } from './EntryList';
import { fmt, stepsShort } from './format';
import { HabitTrails, type TrailRowData } from './HabitTrails';
import { NumberSheet } from './NumberSheet';
import { OneLineCard } from './OneLineCard';
import { RhythmCard, type RhythmTile } from './RhythmCard';
import { SavingsCard } from './SavingsCard';
import { doneCount, selectRings, valueOf } from './selection';
import { StepsCard } from './StepsCard';
import { StreakCard } from './StreakCard';
import { TodayRhythm } from './TodayRhythm';
import { takesNumber } from './usePress';
import { WaterCard } from './WaterCard';
import '../../styles/today.css';

/** The app's clock for things that change within a day (rhythm blocks passing): a new Date every minute. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    const onVisible = () => { if (document.visibilityState === 'visible') setNow(new Date()); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVisible); };
  }, []);
  return now;
}

const isDayLine = (e: Entry) => e.type === 'note' && e.extra.dayLine === true;

/**
 * Today, as in the mockup: the day card, Daily Rhythm, the Consistency Curve, water and steps, the habit trails
 * and streaks, Today's Rhythm, savings and the next trip, and One line about today. `today` is the app's one clock.
 */
export function TodayView({ today }: { today: string }) {
  const [rollover] = useSetting<number>('rolloverHour', 4);
  const now = useNow();
  const data = useLiveQuery(async () => {
    const [habits, schedules, entries, checks, plans, trips] = await Promise.all([
      listHabits(true), allSchedules(), entriesBetween(addDays(today, -29), today), listHabitChecks(), listPlans(), listTrips(),
    ]);
    return { habits, schedules, entries, checks, plans, trips };
  }, [today]);
  const model = useMemo(
    () => data && todayModel({ today, now, rolloverHour: rollover, ...data }),
    [data, today, now, rollover],
  );
  const [numberFor, setNumberFor] = useState<Habit | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [tripTarget, setTripTarget] = useState<TripTarget>(null);

  const year = parseDay(today).y;
  const header = (
    <header class="t-top">
      <p class="t-top-kicker">
        <span class="t-top-brand">Tessera · Today</span>
        <span class="t-top-sep" aria-hidden="true">|</span>
        Day {dayOfYear(today)} of {daysInYear(year)}
      </p>
      <div class="t-top-end">
        <button type="button" class="t-pill" onClick={() => setCheckingIn(true)}>
          <span class="t-pill-dot" aria-hidden="true" />60s Check-in
        </button>
        <button type="button" class="t-pill" onClick={() => setExporting(true)}>Obsidian .md</button>
        <SettingsButton />
      </div>
    </header>
  );

  if (!data || !model) {
    return <>{header}<CheckinSheet open={checkingIn} day={today} current={null} onClose={() => setCheckingIn(false)} /></>;
  }

  const { habits, schedules, entries, checks, trips } = data;
  const current = habits.filter((h) => h.archivedAt === null);
  const todays = entries.filter((e) => e.day === today);
  const checkin = checkinFor(entries, today);
  const water = waterHabit(habits);
  const steps = stepsHabit(habits);
  const streaks = streakHabits(habits);
  const own = new Set([water?.id, steps?.id, ...streaks.map((h) => h.id)]);
  const trailHabits = selectRings(current, schedules, today).filter((h) => !own.has(h.id));
  const trailCount = doneCount(trailHabits, schedules, todays, today);
  const week = entries.filter((e) => e.day >= weekStartOf(today));

  const rows: TrailRowData[] = trailHabits.map((h) => {
    const { value, goal } = habitDay(h, todays, today);
    const rule = ruleOn(schedules, h.id, today);
    let meta: string | null = null;
    if (rule.type === 'perWeek') {
      const n = [0, 1, 2, 3, 4, 5, 6].filter((i) => {
        const d = habitDay(h, week, addDays(weekStartOf(today), i));
        return isDone(d.goal, d.value);
      }).length;
      meta = `${n} of ${rule.times} this week`;
    } else if (goal.kind === 'count' || goal.kind === 'minutes') {
      const unit = goal.kind === 'minutes' ? 'min' : h.unit ?? '';
      meta = `${fmt(value ?? 0)} / ${fmt(goal.target ?? 0)}${unit ? ` ${unit}` : ''}`;
    }
    return { habit: h, done: isDone(goal, value), meta, trail: trailOf(h, entries, today), streak: streakOf(h, checks, today).current };
  });

  const streakRows = streaks.map((h) => {
    const { value } = habitDay(h, todays, today);
    return { habit: h, today: value === null ? null : value >= 1, ...streakOf(h, checks, today) };
  });

  const waterValue = water ? valueOf(todays, water.id, today) : null;
  const stepsValue = steps ? valueOf(todays, steps.id, today) : null;
  const tiles: RhythmTile[] = [
    ...(streakRows.length > 0 ? [{ label: 'Streak', value: `${streakRows[0].current}d` }] : []),
    ...(water ? [{ label: 'Water', value: water.target ? `${waterValue ?? 0}/${water.target}` : `${waterValue ?? 0}` }] : []),
    ...(steps ? [{ label: 'Steps', value: stepsShort(stepsValue ?? 0) }] : []),
  ];

  const dayLine = todays.find(isDayLine);
  const past = [1, 2].flatMap((i) => {
    const d = addDays(today, -i);
    const e = entries.filter((x) => x.day === d && isDayLine(x)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    return e ? [{ day: d, text: e.text }] : [];
  });
  const listed = todays.filter((e) => (e.type === 'note' || e.type === 'moment') && !isDayLine(e));

  function tap(h: Habit, done: boolean) {
    const full = h.kind === 'done' || h.kind === 'streak' ? 1 : (h.target ?? 1);
    void setHabitValue(h.id, today, done ? null : full);
  }

  // The dark pill: add habits on a first launch; else the next habit (counters take a number); else the check-in.
  const nextHabit = model.next?.habitId ? current.find((h) => h.id === model.next!.habitId) : undefined;
  let action = null;
  if (current.length === 0) {
    action = <a class="t-pill-dark" href="#/habits">Add your first habits</a>;
  } else if (nextHabit) {
    action = (
      <button
        type="button" class="t-pill-dark"
        onClick={() => (takesNumber(nextHabit.kind) ? setNumberFor(nextHabit) : void setHabitValue(nextHabit.id, today, 1))}
      >
        Log {nextHabit.name} →
      </button>
    );
  } else if (!checkin) {
    action = <button type="button" class="t-pill-dark" onClick={() => setCheckingIn(true)}>60s Check-in →</button>;
  }

  const showBody = water !== null || steps !== null;
  const showHabits = rows.length > 0 || streakRows.length > 0;

  return (
    <>
      {header}
      <div class="t-grid" data-body={showBody}>
        <DayCard today={today} model={model} hasHabits={current.length > 0} action={action}>
          {tripsOn(today, trips).map((t) => {
            const span = tripSpan(t)!;
            return (
              <button key={t.id} type="button" class="trip-banner" onClick={() => setTripTarget({ trip: t })}>
                {t.text} · {tripDayLabel(today, span.startDay, span.endDay)}
              </button>
            );
          })}
        </DayCard>
        <RhythmCard model={model} checkin={checkin} tiles={tiles} />
        <ConsistencyCurve today={today} curve={model.curve} />

        {showBody && (
          <section class="card t-card t-body" aria-label="Water and steps">
            {water && <WaterCard habit={water} day={today} value={waterValue} />}
            {steps && <StepsCard habit={steps} day={today} value={stepsValue} onType={() => setNumberFor(steps)} />}
          </section>
        )}

        <section class="card t-card t-habits" aria-label="Habits">
          {showHabits ? (
            <>
              {rows.length > 0 && (
                <HabitTrails
                  rows={rows} done={trailCount.done} total={trailCount.total}
                  onTap={(r) => tap(r.habit, r.done)} onHold={(r) => setNumberFor(r.habit)}
                />
              )}
              {streakRows.map((s) => (
                <StreakCard key={s.habit.id} habit={s.habit} day={today} today={s.today} current={s.current} best={s.best} />
              ))}
            </>
          ) : (
            <>
              <h2 class="kicker t-flat">Core Habits · 7D Trail</h2>
              <p class="t-empty">
                {current.length === 0 ? 'No habits yet.' : 'Nothing else due today.'}{' '}
                <a href="#/habits">{current.length === 0 ? 'Add your first habits' : 'Open Habits'}</a>
              </p>
            </>
          )}
        </section>

        <TodayRhythm items={model.rhythm} habits={current} rollover={rollover} />
        <SavingsCard plan={model.savings} nextTrip={model.nextTrip} />
        <OneLineCard key={today} today={today} entry={dayLine} past={past} rollover={rollover} />

        <section class="card t-card t-entries" aria-labelledby="t-entries-title">
          <div class="t-row">
            <h2 class="kicker t-flat" id="t-entries-title">Captured today</h2>
            {listed.length > 0 && <span class="t-mono-note">{listed.length === 1 ? '1 entry' : `${listed.length} entries`}</span>}
          </div>
          {listed.length > 0
            ? <EntryList entries={listed} heading="Today" onOpen={setEditing} bare />
            : <p class="t-empty">Nothing captured yet. Tap + or use Clear your head.</p>}
        </section>
      </div>

      <NumberSheet habit={numberFor} day={today} value={numberFor ? valueOf(todays, numberFor.id, today) : null} onClose={() => setNumberFor(null)} />
      <CheckinSheet open={checkingIn} day={today} current={checkin} onClose={() => setCheckingIn(false)} />
      <ObsidianSheet open={exporting} day={today} habits={current} entries={todays} checkin={checkin} onClose={() => setExporting(false)} />
      <EditEntrySheet entry={editing} onClose={() => setEditing(null)} />
      <TripSheet target={tripTarget} onClose={() => setTripTarget(null)} />
    </>
  );
}
