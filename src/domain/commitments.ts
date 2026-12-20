/** Commitments: which ones show on a day. Pure. */
import { addDays, formatDay } from './day';
import type { Entry } from './types';

export type CommitmentExtra = { to: string; dueDay: string; status: 'open' | 'kept' | 'released'; closedOn: string | null };

/** The commitment fields of an entry, or null when `extra` does not carry them. */
export function commitmentOf(e: Entry): CommitmentExtra | null {
  const x = e.extra as Partial<CommitmentExtra>;
  if (e.type !== 'commitment' || typeof x.dueDay !== 'string') return null;
  return { to: x.to ?? 'self', dueDay: x.dueDay, status: x.status ?? 'open', closedOn: x.closedOn ?? null };
}

/**
 * Live commitments for `day`. On today: every open one due today or earlier (overdue first, then by due day,
 * then by creation). On any other day: those due that day, whatever their status.
 */
export function commitmentsFor(entries: Entry[], day: string, today: string): Entry[] {
  const rows = entries.flatMap((e) => {
    const c = e.deletedAt === null ? commitmentOf(e) : null;
    return c ? [{ e, c }] : [];
  });
  const picked = day === today
    ? rows.filter(({ c }) => c.status === 'open' && c.dueDay <= today)
    : rows.filter(({ c }) => c.dueDay === day);
  return picked
    .sort((a, b) =>
      a.c.dueDay.localeCompare(b.c.dueDay) || a.e.createdAt.localeCompare(b.e.createdAt) || a.e.id.localeCompare(b.e.id))
    .map(({ e }) => e);
}

/** 'Today', 'Tomorrow' or 'Tue 14 Sep': how a due day reads after "Due". */
export function dueLabel(dueDay: string, today: string): string {
  if (dueDay === today) return 'Today';
  if (dueDay === addDays(today, 1)) return 'Tomorrow';
  return formatDay(dueDay, 'short');
}
