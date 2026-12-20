/** View-models for the Year screen: the whole year as one grid, one column per month. */
import { tripSpan } from './trips';
import { dayFraction, habitDay, isDone, tileStep } from './scoring';
import type { Entry, Habit, HabitSchedule } from './types';

export type YearFilter = { kind: 'all' } | { kind: 'habit'; habitId: string } | { kind: 'moments' } | { kind: 'travel' };
export interface GridCell {
  day: string | null;
  /** `travel`: a trip day under the Travel filter; `empty`: any other past day under it. */
  state: 'invalid' | 'future' | 'past' | 'travel' | 'empty';
  step: 0 | 1 | 2 | 3 | 4;
  moment: boolean;
  today: boolean;
  /** A live trip covers this day (in every filter). */
  trip: boolean;
}
export interface YearGridVM {
  months: { name: string; letter: string; cells: GridCell[] }[];
  stats: { daysLogged: number; moments: number };
}
interface Input { year: number; today: string; habits: Habit[]; schedules: HabitSchedule[]; entries: Entry[] }

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;
const LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

const pad = (n: number) => String(n).padStart(2, '0');
function monthLength(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

/** Live entries grouped by their day, in one pass (trips are spans, not entries of their day). */
function groupByDay(entries: Entry[]): Map<string, Entry[]> {
  const map = new Map<string, Entry[]>();
  for (const e of entries) {
    if (e.deletedAt !== null || e.type === 'trip') continue;
    const list = map.get(e.day);
    if (list) list.push(e); else map.set(e.day, [e]);
  }
  return map;
}

/** The first and last day of every live trip, for the cheap "is this day inside a trip" test. */
function tripSpans(entries: Entry[]): { startDay: string; endDay: string }[] {
  const spans: { startDay: string; endDay: string }[] = [];
  for (const e of entries) { const s = tripSpan(e); if (s) spans.push(s); }
  return spans;
}

export function buildYearGrid(input: Input & { filter: YearFilter }): YearGridVM {
  const { year, today, habits, schedules, filter } = input;
  const byDay = groupByDay(input.entries);
  const spans = tripSpans(input.entries);
  let daysLogged = 0;
  let moments = 0;
  const months = MONTH_NAMES.map((name, m) => {
    const length = monthLength(year, m);
    const cells: GridCell[] = [];
    for (let d = 1; d <= 31; d++) {
      if (d > length) {
        cells.push({ day: null, state: 'invalid', step: 0, moment: false, today: false, trip: false });
        continue;
      }
      const day = `${year}-${pad(m + 1)}-${pad(d)}`;
      const trip = spans.some((s) => s.startDay <= day && day <= s.endDay);
      if (day > today) {
        const travel = filter.kind === 'travel' && trip;
        cells.push({ day, state: travel ? 'travel' : 'future', step: 0, moment: false, today: false, trip });
        continue;
      }
      const list = byDay.get(day) ?? [];
      const momentCount = list.filter((e) => e.type === 'moment').length;
      const isMoment = momentCount > 0;
      if (list.length > 0) daysLogged++;
      moments += momentCount;
      let step: GridCell['step'] = 0;
      let state: GridCell['state'] = 'past';
      if (filter.kind === 'travel') state = trip ? 'travel' : 'empty';
      else if (filter.kind === 'all') step = tileStep(dayFraction(day, habits, schedules, list));
      else if (filter.kind === 'moments') step = isMoment ? 3 : 0;
      else {
        const habit = habits.find((h) => h.id === filter.habitId);
        if (habit) {
          const { value, goal } = habitDay(habit, list, day);
          step = isDone(goal, value) ? 4 : 0;
        }
      }
      cells.push({ day, state, step, moment: filter.kind === 'all' && isMoment, today: day === today, trip });
    }
    return { name, letter: LETTERS[m], cells };
  });
  return { months, stats: { daysLogged, moments } };
}

export function monthSummary(month: number, input: Input): {
  name: string; sub: string; habitPct: number | null; moments: number; daysLogged: number;
} {
  const { year, today, habits, schedules } = input;
  const byDay = groupByDay(input.entries);
  const length = monthLength(year, month);
  const first = `${year}-${pad(month + 1)}-01`;
  const last = `${year}-${pad(month + 1)}-${pad(length)}`;
  const name = MONTH_NAMES[month];
  if (first > today) return { name, sub: 'Not started yet', habitPct: null, moments: 0, daysLogged: 0 };
  const pastDays = last <= today ? length : Number(today.slice(8, 10));
  let sum = 0;
  let counted = 0;
  let moments = 0;
  let daysLogged = 0;
  for (let d = 1; d <= pastDays; d++) {
    const day = `${year}-${pad(month + 1)}-${pad(d)}`;
    const list = byDay.get(day) ?? [];
    if (list.length > 0) daysLogged++;
    for (const e of list) if (e.type === 'moment') moments++;
    const f = dayFraction(day, habits, schedules, list);
    if (f !== null) { sum += f; counted++; }
  }
  const sub = last <= today ? `${length} days` : `${pastDays} ${pastDays === 1 ? 'day' : 'days'} so far`;
  return { name, sub, habitPct: counted === 0 ? null : Math.round((sum / counted) * 100), moments, daysLogged };
}
