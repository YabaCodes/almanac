import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'preact/hooks';
import { allSchedules, entriesBetween, listHabits, listTrips } from '../../data/repo';
import { planYear } from '../../domain/planYear';
import { buildYearGrid, monthSummary, type YearFilter } from '../../domain/yearGrid';
import { navigate } from '../../router';
import { FocusMap } from '../focus/FocusMap';
import { useToday } from '../hooks';
import { MonthSummary } from './MonthSummary';
import { YearGrid } from './YearGrid';
import '../../styles/focus.css';

const ALL: YearFilter = { kind: 'all' };
const MOMENTS: YearFilter = { kind: 'moments' };
const TRAVEL: YearFilter = { kind: 'travel' };

export function YearScreen() {
  const today = useToday();
  // The pixels are the calendar year; the Focus Map above them plans the plan year (2027 while December 2026 plans it).
  const year = Number(today.slice(0, 4));
  const everHabits = useLiveQuery(() => listHabits(true), []);
  const schedules = useLiveQuery(() => allSchedules(), []);
  const yearEntries = useLiveQuery(() => entriesBetween(`${year}-01-01`, `${year}-12-31`), [year]);
  // A trip is filed on its first day, so one that began last year is read separately.
  const trips = useLiveQuery(() => listTrips(), []);
  const entries = useMemo(
    () => (yearEntries && trips ? [...yearEntries.filter((e) => e.type !== 'trip'), ...trips] : undefined),
    [yearEntries, trips],
  );
  const [filterChoice, setFilter] = useState<YearFilter>(ALL);
  const [picked, setPicked] = useState<number | null>(null);
  const month = picked ?? Number(today.slice(5, 7)) - 1;

  const active = (everHabits ?? []).filter((h) => h.archivedAt === null);
  // A habit archived while its chip was chosen falls back to All.
  const filter = filterChoice.kind === 'habit' && !active.some((h) => h.id === filterChoice.habitId) ? ALL : filterChoice;
  const ready = everHabits !== undefined && schedules !== undefined && entries !== undefined;

  const vm = useMemo(
    () => (ready ? buildYearGrid({ year, today, habits: everHabits, schedules, entries, filter }) : null),
    [ready, year, today, everHabits, schedules, entries, filter],
  );
  const summary = useMemo(
    () => (ready ? monthSummary(month, { year, today, habits: everHabits, schedules, entries }) : null),
    [ready, month, year, today, everHabits, schedules, entries],
  );

  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
  // A second tap on the selected month opens it; a tap on another month only selects it.
  const selectMonth = (i: number) => (i === month ? navigate({ name: 'month', month: monthKey }) : setPicked(i));

  const chips: { label: string; value: YearFilter }[] = [
    { label: 'All', value: ALL },
    ...active.map((h) => ({ label: h.name, value: { kind: 'habit', habitId: h.id } as YearFilter })),
    { label: 'Moments', value: MOMENTS },
    { label: 'Travel', value: TRAVEL },
  ];
  const same = (a: YearFilter, b: YearFilter) =>
    a.kind === b.kind && (a.kind !== 'habit' || (b.kind === 'habit' && a.habitId === b.habitId));

  return (
    <div class="year-page">
      <FocusMap year={planYear(today)} />

      <section class="card year-card" aria-labelledby="pixels-title">
        <div class="year-head">
          <div>
            <h2 id="pixels-title" class="year-title">{year} <em>in Pixels</em></h2>
            <p class="year-stats">
              {vm ? `${vm.stats.daysLogged} days logged · ${vm.stats.moments} moments` : '\u00a0'}
            </p>
          </div>
        </div>

        <div class="year-pills" role="group" aria-label="Colour the year by">
          {chips.map((c) => {
            const on = same(c.value, filter);
            return (
              <button key={c.label + (c.value.kind === 'habit' ? c.value.habitId : '')} type="button" class="pill" aria-pressed={on} onClick={() => setFilter(c.value)}>
                {c.label}
              </button>
            );
          })}
        </div>

        {vm && <YearGrid vm={vm} year={year} selected={month} onSelect={selectMonth} />}

        <div class="yg-legend" aria-label="Legend">
          <span>Less <i data-step="0" /><i data-step="1" /><i data-step="2" /><i data-step="3" /><i data-step="4" /> More</span>
          <span><i class="yg-legend-dot" /> Moment</span>
          <span><i class="yg-legend-trip" /> Trip</span>
        </div>
      </section>

      {summary && <MonthSummary {...summary} month={monthKey} />}
    </div>
  );
}
