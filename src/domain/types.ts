/** Shared data shapes. Timestamps are ISO strings from `toISOString()`. */

export type EntryType = 'habit_check' | 'moment' | 'commitment' | 'milestone' | 'trip' | 'note' | 'review';
/** `country` is the upper-case ISO 3166-1 alpha-2 code. Rows saved before v0.3 have no `city`: read them as null. */
export interface Place { name: string; lat: number; lng: number; country: string; city: string | null }
export interface Entry {
  id: string; type: EntryType; day: string; time: string | null; tz: string; text: string;
  tags: string[]; people: string[]; place: Place | null; photoIds: string[]; goalIds: string[];
  habitId: string | null; value: number | null; extra: Record<string, unknown>;
  createdAt: string; updatedAt: string; deletedAt: string | null;
}
/** `streak`: held (value 1) or slipped (value 0) each day; only a value of 1 counts as done. */
export type HabitKind = 'done' | 'count' | 'minutes' | 'streak';
export type HabitIcon = 'dumbbell' | 'languages' | 'book-open' | 'footprints' | 'moon' | 'droplet'
  | 'pen-line' | 'brain' | 'leaf' | 'heart' | 'music' | 'sun';
export interface Habit {
  id: string; name: string; icon: HabitIcon; color: string | null; kind: HabitKind;
  target: number | null; unit: string | null; sort: number; archivedAt: string | null;
  createdAt: string; updatedAt: string; deletedAt: string | null;
}
export type ScheduleRule = ({ type: 'daily' } | { type: 'weekdays'; days: number[]; goalId?: string }
  | { type: 'perWeek'; times: number; minimum?: number; goalId?: string; note?: string } | { type: 'none' }) & { essential?: boolean };
export interface HabitSchedule {
  id: string; habitId: string; effectiveFrom: string; rule: ScheduleRule;
  createdAt: string; updatedAt: string; deletedAt: string | null;
}

export type PlanKind = 'rhythm' | 'pillar' | 'money' | 'progress' | 'obligation' | 'expense' | 'destination' | 'intention';
/**
 * Something defined once, not logged daily (a rhythm block, pillar, money goal, progress goal or obligation).
 * `data` holds the kind's own shape (see `src/data/plans.ts`).
 */
export interface Plan {
  id: string; kind: PlanKind; title: string; data: Record<string, unknown>; sort: number; archivedAt: string | null;
  createdAt: string; updatedAt: string; deletedAt: string | null;
}
