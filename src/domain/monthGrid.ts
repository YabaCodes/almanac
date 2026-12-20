/** View-model for the Month screen: one month as Monday-first weeks. */
import { addDays, weekday } from './day';
import { dayFraction, tileStep } from './scoring';
import type { Entry, Habit, HabitSchedule } from './types';
import { MONTH_NAMES } from './yearGrid';

export interface MonthCell {
  day: string;
  inMonth: boolean;
  step: 0 | 1 | 2 | 3 | 4;
  moment: boolean;
  future: boolean;
  today: boolean;
  photoId: string | null;
  /** The moment `photoId` belongs to (needed to download the photo on a device that doesn't have it). */
  photoEntryId: string | null;
}

interface Input { month: string; today: string; habits: Habit[]; schedules: HabitSchedule[]; entries: Entry[] }

/** `'2027-02'` -> the month before or after it. */
export function shiftMonth(month: string, by: number): string {
  const idx = Number(month.slice(0, 4)) * 12 + (Number(month.slice(5, 7)) - 1) + by;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}

export function buildMonthGrid(input: Input): { title: string; weeks: MonthCell[][] } {
  const { month, today, habits, schedules } = input;
  const first = `${month}-01`;
  const last = addDays(`${shiftMonth(month, 1)}-01`, -1);
  const byDay = new Map<string, Entry[]>();
  for (const e of input.entries) {
    if (e.deletedAt !== null) continue;
    const list = byDay.get(e.day);
    if (list) list.push(e); else byDay.set(e.day, [e]);
  }

  const lead = (weekday(first) + 6) % 7; // Monday = 0
  const start = addDays(first, -lead);
  const weekCount = Math.ceil((lead + Number(last.slice(8, 10))) / 7);
  const weeks: MonthCell[][] = [];
  for (let w = 0; w < weekCount; w++) {
    const row: MonthCell[] = [];
    for (let i = 0; i < 7; i++) {
      const day = addDays(start, w * 7 + i);
      const list = byDay.get(day) ?? [];
      const future = day > today;
      const moments = list.filter((e) => e.type === 'moment');
      const withPhoto = moments
        .filter((e) => e.photoIds.length > 0)
        .sort((x, y) => (x.time ?? '').localeCompare(y.time ?? '') || x.createdAt.localeCompare(y.createdAt))[0];
      row.push({
        day,
        inMonth: day >= first && day <= last,
        step: future ? 0 : tileStep(dayFraction(day, habits, schedules, list)),
        moment: moments.length > 0,
        future,
        today: day === today,
        photoId: withPhoto ? withPhoto.photoIds[0] : null,
        photoEntryId: withPhoto ? withPhoto.id : null,
      });
    }
    weeks.push(row);
  }
  return { title: `${MONTH_NAMES[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`, weeks };
}
