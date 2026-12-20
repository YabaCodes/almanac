import { useState } from 'preact/hooks';
import { addDays, formatDay } from '../../domain/day';
import { WeeklyReviewSheet } from './WeeklyReviewSheet';

/** The nudge at the top of Today on Sunday and Monday while last week's review is missing. */
export function WeeklyReviewCard({ weekStart, today }: { weekStart: string; today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" class="card review-card" onClick={() => setOpen(true)}>
        <span class="review-card-title">Weekly review</span>
        <span class="entry-meta">{formatDay(weekStart, 'long')} – {formatDay(addDays(weekStart, 6), 'long')}</span>
      </button>
      <WeeklyReviewSheet weekStart={weekStart} today={today} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
