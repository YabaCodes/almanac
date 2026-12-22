/** Today's numbers: readiness, the headline, what is next, the curve, the rhythm, the next trip. Pure. */
import { addDays, currentTz, dayOfYear, daysInYear, localTime, weekday } from './day';
import { checkinFor } from './review';
import { habitDay, isDone, isScheduled, ruleOn, scoringHabits } from './scoring';
import { tripSpan } from './trips';
import type { Entry, Habit, HabitSchedule, Plan } from './types';

export interface TodayInput {
  today: string;
  /** The app's clock: decides which rhythm blocks with nothing to tick have passed. */
  now: Date;
  /** Every habit, archived ones included (they still count on the days before their archive day). */
  habits: Habit[];
  schedules: HabitSchedule[];
  /** Live entries of at least the 30 days ending today. */
  entries: Entry[];
  plans: Plan[];
  trips: Entry[];
  /** The hour the day ends (default 4): a 00:30 block comes after a 23:00 one. */
  rolloverHour?: number;
}

export interface RhythmData { days?: number[]; year?: number; time: string; note: string; habitIds: string[]; checkin: boolean }
export interface RhythmItem { plan: Plan; done: boolean; next: boolean }

export interface TodayModel {
  /** Share of today's habits done, partial counters counting by how far they got; null when nothing counts today. */
  fraction: number | null;
  /** Whether any habit that counts today has a check yet: with none, readiness is "No data yet", not 0%. */
  logged: boolean;
  done: number;
  total: number;
  headline: string;
  emphasis: string;
  sentence: string;
  next: { label: string; habitId: string | null } | null;
  yearPct: number;
  /** Readiness per day, oldest first, today last (null: nothing counted, or today with nothing logged yet). */
  curve: { week: (number | null)[]; month: (number | null)[]; weekAvg: number | null };
  rhythm: RhythmItem[];
  nextTrip: { title: string; startDay: string; daysAway: number } | null;
  savings: Plan | null;
}

/** A share as a whole percent, rounded down so an unfinished day never reads 100%. */
export function percent(f: number): number {
  return Math.floor(f * 100 + 1e-9);
}

const bySort = (a: { sort: number; id: string }, b: { sort: number; id: string }) => a.sort - b.sort || a.id.localeCompare(b.id);
const active = (h: Habit) => h.deletedAt === null && h.archivedAt === null;

/** The habits that count on `day`: scheduled ones first, then weekly ones done that day, each in `sort` order. */
function population(day: string, habits: Habit[], schedules: HabitSchedule[], checks: Entry[]) {
  const scheduled: { habit: Habit; value: number | null; done: boolean; share: number }[] = [];
  const weekly: typeof scheduled = [];
  for (const habit of [...scoringHabits(day, habits, schedules)].sort(bySort)) {
    const rule = ruleOn(schedules, habit.id, day);
    const { value, goal } = habitDay(habit, checks, day);
    const done = isDone(goal, value);
    if (isScheduled(rule, day)) {
      const partial = (goal.kind === 'count' || goal.kind === 'minutes') && goal.target !== null && goal.target > 0;
      const share = done ? 1 : partial ? Math.max(0, Math.min(1, (value ?? 0) / goal.target!)) : 0;
      scheduled.push({ habit, value, done, share });
    } else if (rule.type === 'perWeek' && done) {
      weekly.push({ habit, value, done, share: 1 });
    }
  }
  return [...scheduled, ...weekly];
}

/**
 * Readiness on a day: the same habits as the tile (scheduled ones, plus weekly ones done that day), but a counter
 * part-way counts as that part. `done` counts whole habits; `logged` counts habits with any check that day.
 */
export function readiness(
  day: string, habits: Habit[], schedules: HabitSchedule[], checks: Entry[],
): { fraction: number | null; done: number; total: number; logged: number } {
  const pop = population(day, habits, schedules, checks);
  const total = pop.length;
  const sum = pop.reduce((s, p) => s + p.share, 0);
  return {
    fraction: total === 0 ? null : sum / total,
    done: pop.filter((p) => p.done).length,
    total,
    logged: pop.filter((p) => p.value !== null).length,
  };
}

const unitIs = (h: Habit, unit: string) => h.kind === 'count' && (h.unit ?? '').trim().toLowerCase() === unit;

/** The water card's habit: the first active count habit in cups. */
export function waterHabit(habits: Habit[]): Habit | null {
  return [...habits].sort(bySort).find((h) => active(h) && unitIs(h, 'cups')) ?? null;
}

/** The steps card's habit: the first active count habit in steps. */
export function stepsHabit(habits: Habit[]): Habit | null {
  return [...habits].sort(bySort).find((h) => active(h) && unitIs(h, 'steps')) ?? null;
}

/** Every active streak habit, in `sort` order: one streak card each. */
export function streakHabits(habits: Habit[]): Habit[] {
  return habits.filter((h) => active(h) && h.kind === 'streak').sort(bySort);
}

/** Done or not on each of the seven days ending today, oldest first. */
export function trailOf(habit: Habit, checks: Entry[], today: string): boolean[] {
  return [6, 5, 4, 3, 2, 1, 0].map((i) => {
    const { value, goal } = habitDay(habit, checks, addDays(today, -i));
    return isDone(goal, value);
  });
}

const MILESTONES = [7, 14, 30, 60, 90, 180, 365];

/** The next streak length worth reaching: 7, 14, 30, 60, 90, 180, 365 days, then every further year. */
export function nextMilestone(days: number): number {
  return MILESTONES.find((m) => m > days) ?? (Math.floor(days / 365) + 1) * 365;
}

const isRhythm = (d: Record<string, unknown>): d is Record<string, unknown> & RhythmData =>
  typeof d.time === 'string' && /^\d{2}:\d{2}$/.test(d.time) && typeof d.note === 'string'
  && Array.isArray(d.habitIds) && typeof d.checkin === 'boolean';

/** Minutes into the Almanac day (which starts at the rollover hour) of a wall-clock `HH:MM`: 00:30 comes after 23:00. */
export function dayMinutes(time: string, rolloverHour: number): number {
  const m = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  return (m - rolloverHour * 60 + 1440) % 1440;
}

const livePlan = (p: Plan) => p.deletedAt === null && p.archivedAt === null;

/** Days from `a` to `b` (both `YYYY-MM-DD`). */
function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** Settings and Today must agree about which blocks occur on each weekday. */
export function rhythmFor(plans: Plan[], year: number, day: number, rolloverHour: number) {
  return plans
    .filter(p => (!p.data.year || p.data.year === year) &&
      (!Array.isArray(p.data.days) || p.data.days.includes(day)))
    .filter((p) => p.kind === 'rhythm' && livePlan(p) && isRhythm(p.data))
    .map((plan) => ({ plan, data: plan.data as unknown as RhythmData }))
    .sort((a, b) => dayMinutes(a.data.time, rolloverHour) - dayMinutes(b.data.time, rolloverHour) || bySort(a.plan, b.plan));
}

export function todayModel(input: TodayInput): TodayModel {
  const { today, now, habits, schedules, entries, plans, trips } = input;
  const rolloverHour = input.rolloverHour ?? 4;
  const live = habits.filter((h) => h.deletedAt === null);
  const current = live.filter(active);

  const pop = population(today, current, schedules, entries);
  const r = readiness(today, current, schedules, entries);
  const fresh = r.fraction === null || r.logged === 0;

  // Rhythm blocks in the order of the day; done when their habits that count today are done (and the check-in
  // saved, if they include it), or, with nothing to tick today, once their time has passed.
  // A linked routine can be due without contributing to the essentials score.
  const dueById = new Map<string, {habit: Habit; done: boolean}>(pop.map(p => [p.habit.id,p]));
  for (const habit of current) {
    if (dueById.has(habit.id) || !isScheduled(ruleOn(schedules, habit.id, today), today)) continue;
    const {goal,value} = habitDay(habit, entries, today);
    dueById.set(habit.id, {habit,done:isDone(goal,value)});
  }
  const checkedIn = checkinFor(entries, today) !== null;
  const nowMin = dayMinutes(localTime(now, currentTz()), rolloverHour);
  const blocks = rhythmFor(plans, Number(today.slice(0,4)), weekday(today), rolloverHour);
  let firstOpen = -1;
  const rhythm: RhythmItem[] = blocks.map(({ plan, data }, i) => {
    const linked = data.habitIds.map((id) => dueById.get(id)).filter((p) => p !== undefined);
    const ticks = linked.length > 0 || data.checkin;
    const done = ticks
      ? linked.every((p) => p.done) && (!data.checkin || checkedIn)
      : dayMinutes(data.time, rolloverHour) <= nowMin;
    if (!done && firstOpen < 0) firstOpen = i;
    return { plan, done, next: false };
  });
  let next: TodayModel['next'] = null;
  if (firstOpen >= 0) {
    rhythm[firstOpen].next = true;
    const { plan, data } = blocks[firstOpen];
    const open = data.habitIds.map((id) => dueById.get(id)).find((p) => p !== undefined && !p.done);
    next = { label: plan.title, habitId: open?.habit.id ?? null };
  } else {
    const open = pop.find((p) => !p.done); // weekly habits are in only once done
    if (open) next = { label: open.habit.name, habitId: open.habit.id };
  }

  let headline = 'Fresh start.';
  let emphasis = 'Nothing logged yet.';
  if (!fresh) {
    const f = r.fraction!;
    headline = f < 0.4 ? 'Warming up.' : f < 0.8 ? 'Steady momentum.' : f < 1 ? 'Almost there.' : 'Day complete.';
    emphasis = `Readiness is ${percent(f)}%.`;
  }
  const banked = pop.filter((p) => p.done).slice(0, 2).map((p) => p.habit.name);
  const sentence = [
    banked.length > 0 ? `${banked.join(' & ')} banked.` : '',
    next ? `Next: ${next.label}.` : '',
  ].filter(Boolean).join(' ');

  const dayValue = (day: string): number | null =>
    day === today ? (fresh ? null : r.fraction) : readiness(day, live, schedules, entries).fraction;
  const month = Array.from({ length: 30 }, (_, i) => dayValue(addDays(today, i - 29)));
  const week = month.slice(-7);
  const known = week.filter((v): v is number => v !== null);
  const weekAvg = known.length === 0 ? null : known.reduce((s, v) => s + v, 0) / known.length;

  let nextTrip: TodayModel['nextTrip'] = null;
  for (const t of trips) {
    const span = tripSpan(t);
    if (!span || span.startDay < today) continue;
    if (!nextTrip || span.startDay < nextTrip.startDay) {
      nextTrip = { title: t.text, startDay: span.startDay, daysAway: daysBetween(today, span.startDay) };
    }
  }

  const savings = plans.filter((p) => p.kind === 'money' && livePlan(p)).sort(bySort)[0] ?? null;

  return {
    fraction: r.fraction, logged: !fresh, done: r.done, total: r.total, headline, emphasis, sentence, next,
    yearPct: (dayOfYear(today) / daysInYear(Number(today.slice(0, 4)))) * 100,
    curve: { week, month, weekAvg },
    rhythm, nextTrip, savings,
  };
}
