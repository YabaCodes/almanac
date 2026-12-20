import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'preact/hooks';
import { archivePlan, listPlans, savePlan, unarchivePlan } from '../../data/plans';
import { listHabits } from '../../data/repo';
import { dayMinutes, type RhythmData } from '../../domain/todayModel';
import type { Habit, Plan } from '../../domain/types';
import { Sheet } from '../common/Sheet';
import { showToast } from '../common/Toast';
import { useSetting } from '../hooks';

const timeOf = (p: Plan) => (p.data as unknown as RhythmData).time;

/**
 * Settings → Daily rhythm: the time blocks Today's Rhythm shows, in the same order as Today (by the Almanac day, so a
 * 00:30 block comes after 23:00). Add, edit and remove (with Undo).
 */
export function RhythmEditor() {
  const blocks = useLiveQuery(() => listPlans('rhythm'), []);
  const habits = useLiveQuery(() => listHabits(), []);
  const [rollover] = useSetting<number>('rolloverHour', 4);
  const [editing, setEditing] = useState<{ plan: Plan | null } | null>(null);
  // listPlans is already in sort order, and Array.sort is stable: blocks at the same time keep it.
  const sorted = [...(blocks ?? [])].sort((a, b) => dayMinutes(timeOf(a), rollover) - dayMinutes(timeOf(b), rollover));
  const nameOf = new Map((habits ?? []).map((h) => [h.id, h.name]));

  async function remove(plan: Plan) {
    await archivePlan(plan.id);
    setEditing(null);
    showToast(`Removed ${plan.title}`, { label: 'Undo', run: () => { void unarchivePlan(plan.id); } });
  }

  return (
    <section class="card settings-section" aria-labelledby="set-rhythm">
      <h2 id="set-rhythm">Daily rhythm</h2>
      {blocks !== undefined && sorted.length === 0 && <p>No time blocks yet. Add the ones that shape your day.</p>}
      {sorted.length > 0 && (
        <ul class="rhythm-list">
          {sorted.map((p) => {
            const d = p.data as unknown as RhythmData;
            const sub = [d.note.trim(), ...d.habitIds.map((id) => nameOf.get(id)).filter(Boolean), ...(d.checkin ? ['Check-in'] : [])]
              .filter(Boolean).join(' · ');
            return (
              <li key={p.id} data-testid="rhythm-row">
                <button type="button" class="rhythm-row" onClick={() => setEditing({ plan: p })} aria-label={`Edit ${p.title}`}>
                  <span class="rhythm-time">{d.time}</span>
                  <span class="rhythm-text">
                    <span class="rhythm-title">{p.title}</span>
                    {sub && <span class="rhythm-sub">{sub}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" class="btn" onClick={() => setEditing({ plan: null })}>Add block</button>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing?.plan ? 'Edit block' : 'New block'}>
        {editing && (
          <RhythmForm
            plan={editing.plan} habits={habits ?? []} onClose={() => setEditing(null)}
            onRemove={editing.plan ? () => void remove(editing.plan!) : undefined}
          />
        )}
      </Sheet>
    </section>
  );
}

function RhythmForm({ plan, habits, onClose, onRemove }: {
  plan: Plan | null; habits: Habit[]; onClose: () => void; onRemove?: () => void;
}) {
  const d = plan ? (plan.data as unknown as RhythmData) : null;
  const [time, setTime] = useState(d?.time ?? '');
  const [title, setTitle] = useState(plan?.title ?? '');
  const [note, setNote] = useState(d?.note ?? '');
  const [ids, setIds] = useState<string[]>(d?.habitIds ?? []);
  const [checkin, setCheckin] = useState(d?.checkin ?? false);
  const [errors, setErrors] = useState<{ time?: string; title?: string; save?: string }>({});
  const inFlight = useRef(false);

  async function submit(e: Event) {
    e.preventDefault();
    if (inFlight.current) return;
    const next: typeof errors = {};
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) next.time = 'Pick a time';
    if (title.trim() === '') next.title = 'Give the block a title';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    inFlight.current = true;
    try {
      await savePlan({ id: plan?.id, kind: 'rhythm', title, data: { time, note: note.trim(), habitIds: ids, checkin } });
      onClose();
    } catch {
      setErrors({ save: "Couldn't save. Try again." });
    } finally {
      inFlight.current = false;
    }
  }

  const toggle = (id: string, on: boolean) => setIds((cur) => (on ? [...new Set([...cur, id])] : cur.filter((x) => x !== id)));

  return (
    <form class="habit-form" onSubmit={(e) => void submit(e)} noValidate>
      <div class="field-row">
        <div class="field">
          <label for="rhythm-time">Time</label>
          <input id="rhythm-time" type="time" value={time} aria-invalid={errors.time ? 'true' : undefined} onInput={(e) => setTime(e.currentTarget.value)} />
          {errors.time && <p class="field-error">{errors.time}</p>}
        </div>
        <div class="field">
          <label for="rhythm-title">Title</label>
          <input id="rhythm-title" type="text" maxLength={40} autocomplete="off" value={title} aria-invalid={errors.title ? 'true' : undefined} onInput={(e) => setTitle(e.currentTarget.value)} />
          {errors.title && <p class="field-error">{errors.title}</p>}
        </div>
      </div>
      <div class="field">
        <label for="rhythm-note">Note</label>
        <input id="rhythm-note" type="text" maxLength={80} autocomplete="off" value={note} onInput={(e) => setNote(e.currentTarget.value)} />
      </div>
      <fieldset class="field">
        <legend>Linked habits</legend>
        {habits.length === 0 && <p class="checkin-hint">No habits yet.</p>}
        <div class="rhythm-habits">
          {habits.map((h) => (
            <label key={h.id} class="rhythm-check">
              <input type="checkbox" checked={ids.includes(h.id)} onChange={(e) => toggle(h.id, e.currentTarget.checked)} />
              <span>{h.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label class="rhythm-check">
        <input type="checkbox" checked={checkin} onChange={(e) => setCheckin(e.currentTarget.checked)} />
        <span>Includes check-in</span>
      </label>
      {errors.save && <p class="field-error">{errors.save}</p>}
      <div class="form-actions">
        {onRemove && <button type="button" class="btn btn-quiet" onClick={onRemove}>Remove</button>}
        <button type="button" class="btn btn-quiet" onClick={onClose}>Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button>
      </div>
    </form>
  );
}
