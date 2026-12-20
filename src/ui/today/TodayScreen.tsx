import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'preact/hooks';
import { allSchedules, entriesBetween, listHabits, setHabitValue } from '../../data/repo';
import { addDays, dayOfYear, daysInYear, formatDay, weekday, weekdayName } from '../../domain/day';
import { dayFraction, isDone, isScheduled, ruleOn, tileStep } from '../../domain/scoring';
import type { Entry, Habit } from '../../domain/types';
import { Sheet } from '../common/Sheet';
import { useToday } from '../hooks';
import { DayLine } from './DayLine';
import { EditEntrySheet } from './EditEntrySheet';
import { EntryList } from './EntryList';
import { HabitRing } from './HabitRing';

const MAX_RINGS = 6;

/** Monday of the week containing `day`. */
function weekStart(day: string): string {
  const w = weekday(day);
  return addDays(day, -(w === 0 ? 6 : w - 1));
}

/** Sum of live check values for a habit on a day (null when none). */
function valueOf(checks: Entry[], habitId: string, day: string): number | null {
  let v: number | null = null;
  for (const e of checks) {
    if (e.type === 'habit_check' && e.habitId === habitId && e.day === day) v = (v ?? 0) + (e.value ?? 0);
  }
  return v;
}

function unitLabel(h: Habit): string {
  if (h.kind === 'minutes') return 'min';
  return h.unit ?? '';
}

export function TodayScreen() {
  const today = useToday();
  const start = weekStart(today);
  const habits = useLiveQuery(() => listHabits(), []);
  const schedules = useLiveQuery(() => allSchedules(), []);
  const week = useLiveQuery(() => entriesBetween(start, addDays(start, 6)), [start]);
  const [holding, setHolding] = useState<Habit | null>(null);
  const [holdText, setHoldText] = useState('');
  const [editing, setEditing] = useState<Entry | null>(null);

  const ready = habits !== undefined && schedules !== undefined && week !== undefined;
  const year = Number(today.slice(0, 4));
  const todays = (week ?? []).filter((e) => e.day === today);

  const scheduled = (habits ?? []).filter((h) => isScheduled(ruleOn(schedules ?? [], h.id, today), today));
  const weekly = (habits ?? []).filter((h) => ruleOn(schedules ?? [], h.id, today).type === 'perWeek');
  const shown = [...scheduled, ...weekly].sort((a, b) => a.sort - b.sort).slice(0, MAX_RINGS);

  const step = tileStep(dayFraction(today, habits ?? [], schedules ?? [], todays));
  const yearPct = (dayOfYear(today) / daysInYear(year)) * 100;
  const dayLineEntry = todays.find((e) => e.type === 'note' && e.extra.dayLine === true);
  const listed = todays.filter((e) => (e.type === 'note' || e.type === 'moment') && e !== dayLineEntry);

  function weeklyDone(h: Habit): number {
    let n = 0;
    for (let i = 0; i < 7; i++) {
      if (isDone(h, valueOf(week ?? [], h.id, addDays(start, i)))) n++;
    }
    return n;
  }

  function ringProps(h: Habit) {
    const value = valueOf(todays, h.id, today);
    const done = isDone(h, value);
    const rule = ruleOn(schedules ?? [], h.id, today);
    const target = h.target ?? 1;
    let meta: string;
    if (rule.type === 'perWeek') meta = `${weeklyDone(h)} of ${rule.times} this week`;
    else if (h.kind === 'done') meta = done ? 'Done' : 'Not yet';
    else meta = `${value ?? 0} / ${target}${unitLabel(h) ? ` ${unitLabel(h)}` : ''}`;
    const fill = h.kind === 'done' ? (done ? 1 : 0) : (value ?? 0) / target;
    return { done, meta, fill };
  }

  function tap(h: Habit, done: boolean) {
    const full = h.kind === 'done' ? 1 : (h.target ?? 1);
    void setHabitValue(h.id, today, done ? null : full);
  }

  function openHold(h: Habit) {
    const v = valueOf(todays, h.id, today);
    setHoldText(v === null ? '' : String(v));
    setHolding(h);
  }

  async function saveHold() {
    if (!holding) return;
    const t = holdText.trim();
    const n = Number(t);
    if (t === '') await setHabitValue(holding.id, today, null);
    else if (Number.isFinite(n) && n >= 0) await setHabitValue(holding.id, today, n);
    else return;
    setHolding(null);
  }

  return (
    <>
      <header class="today-head">
        <div>
          <h1 class="today-date">{formatDay(today, 'long')}</h1>
          <p class="today-sub">
            {weekdayName(today)} · Day <span class="today-num">{dayOfYear(today)}</span> of {daysInYear(year)}
          </p>
        </div>
        <span
          class="today-tile" data-testid="today-tile" data-step={step}
          role="img" aria-label={step === 0 ? 'Today: nothing ticked yet' : `Today: step ${step} of 4`}
        />
      </header>
      <div class="year-line" role="img" aria-label={`${Math.round(yearPct)} percent of the year done`}>
        <div style={{ width: `${yearPct}%` }} />
      </div>

      {ready && shown.length === 0 && (habits ?? []).length === 0 && (
        <section class="card empty-card">
          <p>Habits you tick off each day will live here.</p>
          <a class="btn btn-primary" href="#/habits">Add your first habits</a>
        </section>
      )}

      {ready && shown.length > 0 && (
        <section aria-label="Habits" class="habits-section">
          <div class="section-head">
            <h2>Habits</h2>
            <span>{shown.filter((h) => ringProps(h).done).length} of {shown.length} done</span>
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

      {ready && <DayLine key={today} day={today} entry={dayLineEntry} />}
      <EntryList entries={listed} onOpen={setEditing} />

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
