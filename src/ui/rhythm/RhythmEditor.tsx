import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'preact/hooks';
import { archivePlan, listPlans, savePlan, unarchivePlan } from '../../data/plans';
import { listHabits } from '../../data/repo';
import { rhythmFor, type RhythmData } from '../../domain/todayModel';
import type { Habit, Plan } from '../../domain/types';
import { Sheet } from '../common/Sheet';
import { showToast } from '../common/Toast';
import { weekday } from '../../domain/day';
import { planYear } from '../../domain/planYear';
import { WEEK_TOGGLES } from '../habits/options';
import { useSetting, useToday } from '../hooks';

const allDays = WEEK_TOGGLES.map((t) => t.day);
function repeats(days = allDays) {
  if (!Array.isArray(days)) return 'Every day';
  const labels = WEEK_TOGGLES.filter((t) => days.includes(t.day)).map((t) => t.label);
  if (labels.length === 7) return 'Every day';
  if (labels.join() === 'Mon,Tue,Wed,Thu,Fri') return 'Mon–Fri';
  if (labels.join() === 'Sat,Sun') return 'Weekends';
  if (labels.join() === 'Tue,Wed,Thu,Fri,Sat,Sun') return 'Tue–Sun';
  return labels.join(' · ');
}

/**
 * Settings → Daily rhythm: the time blocks Today's Rhythm shows, in the same order as Today (by the Almanac day, so a
 * 00:30 block comes after 23:00). Add, edit and remove (with Undo).
 */
export function RhythmEditor() {
  const blocks = useLiveQuery(() => listPlans('rhythm'), []);
  const habits = useLiveQuery(() => listHabits(), []);
  const [rollover] = useSetting<number>('rolloverHour', 4);
  const [editing, setEditing] = useState<{ plan: Plan | null } | null>(null);
  const today = useToday();
  const [selected, select] = useState<number | null>(null);
  const day = selected ?? weekday(today);
  const [chosenYear, chooseYear] = useState<number | null>(null);
  const year = chosenYear ?? planYear(today);
  const years = [
    ...new Set([
      planYear(today),
      ...(blocks ?? []).flatMap((p) => (typeof p.data.year === 'number' ? [p.data.year] : [])),
    ]),
  ].sort();
  const sorted = rhythmFor(blocks ?? [], year, day, rollover);
  const nameOf = new Map((habits ?? []).map((h) => [h.id, h.name]));

  async function remove(plan: Plan) {
    await archivePlan(plan.id);
    setEditing(null);
    showToast(`Removed ${plan.title}`, {
      label: 'Undo',
      run: () => {
        void unarchivePlan(plan.id);
      },
    });
  }

  return (
    <section class="card settings-section" aria-labelledby="set-rhythm">
      <h2 id="set-rhythm">Daily rhythm</h2>
      <div class="rhythm-caption">
        <span>Weekly schedule</span>
        {years.length > 1 ? (
          <select
            aria-label="Schedule year"
            value={year}
            onChange={(e) => chooseYear(Number(e.currentTarget.value))}
          >
            {years.map((y) => (
              <option value={y} key={y}>
                {y}
              </option>
            ))}
          </select>
        ) : (
          <span>{year}</span>
        )}
      </div>
      <div class="rhythm-days" role="group" aria-label="View schedule by weekday">
        {WEEK_TOGGLES.map((t) => (
          <button key={t.day} type="button" aria-pressed={day === t.day} onClick={() => select(t.day)}>
            {t.label}
          </button>
        ))}
      </div>
      {blocks !== undefined && !sorted.length && <p>No blocks scheduled for this day.</p>}
      {sorted.length > 0 && (
        <ul class="rhythm-list">
          {sorted.map(({ plan: p, data: d }) => {
            const sub = [
              d.note.trim(),
              ...d.habitIds.map((id) => nameOf.get(id)).filter((name) => name && name !== p.title),
              ...(d.checkin ? ['Check-in'] : []),
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <li key={p.id} data-testid="rhythm-row">
                <button
                  type="button"
                  class="rhythm-row"
                  onClick={() => setEditing({ plan: p })}
                  aria-label={`Edit ${p.title}`}
                >
                  <span class="rhythm-time">{d.time}</span>
                  <span class="rhythm-text">
                    <span class="rhythm-title">{p.title}</span>
                    <span class="rhythm-repeat">{repeats(d.days)}</span>
                    {sub && <span class="rhythm-sub">{sub}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" class="btn" onClick={() => setEditing({ plan: null })}>
        Add block
      </button>
      <Sheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.plan ? 'Edit block' : 'New block'}
      >
        {editing && (
          <RhythmForm
            plan={editing.plan}
            habits={habits ?? []}
            onDays={(days) => {
              if (!days.includes(day)) select(days[0]);
            }}
            onClose={() => setEditing(null)}
            onRemove={editing.plan ? () => void remove(editing.plan!) : undefined}
          />
        )}
      </Sheet>
    </section>
  );
}

function RhythmForm({
  plan,
  habits,
  onClose,
  onRemove,
  onDays,
}: {
  onDays: (days: number[]) => void;
  plan: Plan | null;
  habits: Habit[];
  onClose: () => void;
  onRemove?: () => void;
}) {
  const d = plan ? (plan.data as unknown as RhythmData) : null;
  const [time, setTime] = useState(d?.time ?? '');
  const [title, setTitle] = useState(plan?.title ?? '');
  const [note, setNote] = useState(d?.note ?? '');
  const [ids, setIds] = useState<string[]>(d?.habitIds ?? []);
  const [days, setDays] = useState<number[]>(d?.days ?? allDays);
  const [checkin, setCheckin] = useState(d?.checkin ?? false);
  const [errors, setErrors] = useState<{ time?: string; title?: string; days?: string; save?: string }>({});
  const inFlight = useRef(false);

  async function submit(e: Event) {
    e.preventDefault();
    if (inFlight.current) return;
    const next: typeof errors = {};
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) next.time = 'Pick a time';
    if (!days.length) next.days = 'Pick at least one day';
    if (title.trim() === '') next.title = 'Give the block a title';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    inFlight.current = true;
    try {
      await savePlan({
        id: plan?.id,
        kind: 'rhythm',
        title,
        data: { time, note: note.trim(), habitIds: ids, checkin, days },
      });
      onDays(days);
      onClose();
    } catch {
      setErrors({ save: "Couldn't save. Try again." });
    } finally {
      inFlight.current = false;
    }
  }

  const toggle = (id: string, on: boolean) =>
    setIds((cur) => (on ? [...new Set([...cur, id])] : cur.filter((x) => x !== id)));

  return (
    <form class="habit-form" onSubmit={(e) => void submit(e)} noValidate>
      <div class="field-row">
        <div class="field">
          <label for="rhythm-time">Time</label>
          <input
            id="rhythm-time"
            type="time"
            value={time}
            aria-invalid={errors.time ? 'true' : undefined}
            onInput={(e) => setTime(e.currentTarget.value)}
          />
          {errors.time && <p class="field-error">{errors.time}</p>}
        </div>
        <div class="field">
          <label for="rhythm-title">Title</label>
          <input
            id="rhythm-title"
            type="text"
            maxLength={40}
            autocomplete="off"
            value={title}
            aria-invalid={errors.title ? 'true' : undefined}
            onInput={(e) => setTitle(e.currentTarget.value)}
          />
          {errors.title && <p class="field-error">{errors.title}</p>}
        </div>
      </div>
      <fieldset class="field">
        <legend>Repeat on</legend>
        <div class="rhythm-days">
          {WEEK_TOGGLES.map(({ day, label }) => (
            <button
              type="button"
              key={day}
              aria-pressed={days.includes(day)}
              onClick={() =>
                setDays((prev) => (prev.includes(day) ? prev.filter((n) => n !== day) : [...prev, day]))
              }
            >
              {label}
            </button>
          ))}
        </div>
        {errors.days && <p class="field-error">{errors.days}</p>}
      </fieldset>
      <div class="field">
        <label for="rhythm-note">Note</label>
        <input
          id="rhythm-note"
          type="text"
          maxLength={80}
          autocomplete="off"
          value={note}
          onInput={(e) => setNote(e.currentTarget.value)}
        />
      </div>
      <fieldset class="field">
        <legend>Linked habits</legend>
        {habits.length === 0 && <p class="checkin-hint">No habits yet.</p>}
        <div class="rhythm-habits">
          {habits.map((h) => (
            <label key={h.id} class="rhythm-check">
              <input
                type="checkbox"
                checked={ids.includes(h.id)}
                onChange={(e) => toggle(h.id, e.currentTarget.checked)}
              />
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
        {onRemove && (
          <button type="button" class="btn btn-quiet" onClick={onRemove}>
            Remove
          </button>
        )}
        <button type="button" class="btn btn-quiet" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" class="btn btn-primary">
          Save
        </button>
      </div>
    </form>
  );
}
