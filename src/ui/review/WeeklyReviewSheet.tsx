import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'preact/hooks';
import { allSchedules, entriesBetween, listCommitments, listHabits, saveWeeklyReview } from '../../data/repo';
import { addDays, formatDay, weekdayName } from '../../domain/day';
import { commitmentsFor } from '../../domain/commitments';
import { reviewHighlights } from '../../domain/review';
import { dayFraction, tileStep } from '../../domain/scoring';
import { Sheet } from '../common/Sheet';
import { showToast } from '../common/Toast';
import { PhotoThumb } from '../photos/PhotoStrip';
import { PhotoViewer, type PhotoRef } from '../photos/PhotoViewer';

const PROMPTS = [
  { key: 'wentWell', label: 'What went well?' },
  { key: 'learned', label: 'What did I learn?' },
  { key: 'next', label: 'One thing for next week' },
] as const;

function ReviewForm({ weekStart, onClose }: { weekStart: string; onClose: () => void }) {
  const sunday = addDays(weekStart, 6);
  // Archived habits keep their colours on past days, like Year and Month.
  const habits = useLiveQuery(() => listHabits(true), []);
  const schedules = useLiveQuery(() => allSchedules(), []);
  const week = useLiveQuery(() => entriesBetween(weekStart, sunday), [weekStart]);
  const all = useLiveQuery(() => listCommitments(), []);
  const [answers, setAnswers] = useState({ wentWell: '', learned: '', next: '' });
  const [released, setReleased] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState<PhotoRef | null>(null);

  const open = commitmentsFor(all ?? [], sunday, sunday);
  const highlights = reviewHighlights(week ?? []);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      await saveWeeklyReview({
        weekStart, answers,
        carry: open.filter((c) => !released.has(c.id)).map((c) => c.id),
        release: open.filter((c) => released.has(c.id)).map((c) => c.id),
      });
      onClose();
    } catch (err) {
      console.error('saving the weekly review failed', err);
      showToast('Could not save the review');
      setSaving(false);
    }
  }

  return (
    <form class="habit-form review-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <p class="entry-meta">{formatDay(weekStart, 'long')} – {formatDay(sunday, 'long')}</p>
      <ul class="review-tiles" aria-label="The week">
        {days.map((d) => {
          const step = tileStep(dayFraction(d, habits ?? [], schedules ?? [], (week ?? []).filter((e) => e.day === d)));
          return (
            <li key={d}>
              <span
                class="review-tile" data-step={step} role="img"
                aria-label={`${weekdayName(d)}: ${step === 0 ? 'nothing ticked' : `step ${step} of 4`}`}
              />
              <span class="review-tile-label">{weekdayName(d).slice(0, 3)}</span>
            </li>
          );
        })}
      </ul>
      {highlights.length > 0 && (
        <ul class="photo-strip review-highlights" aria-label="Moments with photos">
          {highlights.map((m) => (
            <li key={m.id}>
              <button
                type="button" class="photo-thumb" aria-label={`Open photo from ${formatDay(m.day, 'short')}`}
                onClick={() => setViewing({ id: m.photoIds[0], entryId: m.id })}
              >
                <PhotoThumb id={m.photoIds[0]} entryId={m.id} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {PROMPTS.map((p) => (
        <div class="field" key={p.key}>
          <label for={`review-${p.key}`}>{p.label}</label>
          <textarea
            id={`review-${p.key}`} rows={3} value={answers[p.key]}
            onInput={(e) => setAnswers({ ...answers, [p.key]: e.currentTarget.value })}
          />
        </div>
      ))}
      {open.length > 0 && (
        <section aria-label="Open commitments" class="review-commitments">
          <h3>Still open</h3>
          <ul class="entry-list">
            {open.map((c) => {
              const out = released.has(c.id);
              const choose = (release: boolean) => {
                const next = new Set(released);
                if (release) next.add(c.id); else next.delete(c.id);
                setReleased(next);
              };
              return (
                <li key={c.id} class="card review-commitment">
                  <span class="entry-text">{c.text}</span>
                  <div class="review-choices" role="radiogroup" aria-label={`What to do with ${c.text}`}>
                    <label><input type="radio" name={`c-${c.id}`} checked={!out} onChange={() => choose(false)} /> Carry forward</label>
                    <label><input type="radio" name={`c-${c.id}`} checked={out} onChange={() => choose(true)} /> Release</label>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <div class="form-actions">
        <button type="button" class="btn btn-quiet" onClick={onClose}>Cancel</button>
        <button type="submit" class="btn btn-primary" disabled={saving}>Save</button>
      </div>
      <PhotoViewer photo={viewing} onClose={() => setViewing(null)} />
    </form>
  );
}

export function WeeklyReviewSheet({ weekStart, open, onClose }: { weekStart: string; open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Weekly review" dismissOnBackdrop={false}>
      <ReviewForm weekStart={weekStart} onClose={onClose} />
    </Sheet>
  );
}
