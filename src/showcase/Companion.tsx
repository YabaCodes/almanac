import { usePreview } from '../ui/today/preview';
import { useState } from 'preact/hooks';
import { addDays, dayOfYear, formatDay, weekday } from '../domain/day';
import { weekStartOf } from '../domain/review';
import { WeeklyProgress } from './WeeklyProgress';
import { weeklyProgress } from '../domain/weeklyProgress';
import type { Entry, Habit, HabitSchedule, Plan } from '../domain/types';
import { setHabitValue, createEntry, updateEntry } from '../data/repo';
import { valueOf } from '../ui/today/selection';
import { showToast } from '../ui/common/Toast';
import { fmt } from '../ui/today/format';
import { Switch } from './shared';
import './companion.css';

type Mode = 'Normal' | 'Busy' | 'Travel';
type Guide = {
  prompts: Record<Mode, string>;
  hints: Record<string, string[]>;
  reading?: { id: string; days: string[] };
  weekly: Record<string, { minutes: number; stretch?: number }>;
  workout?: string;
  forecast?: { groups: { label: string; lines: [string, number][] }[]; note: string };
};
export function guideFor(plans: Plan[], year: number) {
  const g = plans.find((p) => p.kind === 'intention' && p.data.year === year)?.data.companion as
    | Guide
    | undefined;
  return g?.prompts && g.weekly && g.hints ? g : undefined;
}
export function routine(entries: Entry[], away: boolean) {
  const record = entries
    .filter((e) => e.type === 'review' && e.extra.period === 'routine')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const mode = record?.extra.mode;
  return {
    record,
    mode: (mode === 'Busy' || mode === 'Travel' || mode === 'Normal'
      ? mode
      : away
        ? 'Travel'
        : 'Normal') as Mode,
  };
}
export function DayMode({
  state,
  guide,
  today,
}: {
  state: ReturnType<typeof routine>;
  guide: Guide;
  today: string;
}) {
  const draft = usePreview();
  const { record, mode } = state;
  async function choose(next: string) {
    if (next === mode) return;
    if (draft) return draft.choose(next);
    const extra = { period: 'routine', mode: next };
    if (record) await updateEntry(record.id, { extra });
    else await createEntry({ type: 'review', day: today, text: '', extra });
  }
  return (
    <div class="dayMode">
      <Switch tabs={['Normal', 'Busy', 'Travel']} value={mode} pick={(v) => void choose(v)} />
      <p>{guide.prompts[mode]}</p>
    </div>
  );
}
export function hint(g: Guide | undefined, h: Habit, today: string, mode: Mode) {
  if (g?.reading?.id === h.id) return g.reading.days?.[dayOfYear(today) - 1];
  if (g?.workout === h.id && mode !== 'Normal') return 'A walk or short session counts';
  return g?.hints[h.id]?.[weekday(today)];
}

function workoutFinished(today: string) {
  return new Promise<boolean>((resolve, reject) => {
    // Only on a user tap. Do not create a database or transfer exercise details.
    const req = indexedDB.open('strength-os');
    req.onupgradeneeded = () => req.transaction?.abort();
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      try {
        const read = db.transaction('kv', 'readonly').objectStore('kv').get('strengthOSV2');
        read.onerror = () => reject(read.error);
        read.onsuccess = () => {
          try {
            const data = typeof read.result === 'string' ? JSON.parse(read.result) : read.result;
            resolve(
              !!data?.sessions?.some(
                (s: { date: string; status: string }) =>
                  s.date === today && ['complete', 'shortened'].includes(s.status),
              ),
            );
          } catch (e) {
            reject(e);
          }
        };
      } catch (e) {
        reject(e);
      } finally {
        db.close();
      }
    };
  });
}
export function Shortcuts({
  guide,
  today,
  checks,
  due,
}: {
  guide: Guide;
  today: string;
  checks: Entry[];
  due: Habit[];
}) {
  const draft = usePreview();
  const [busy, setBusy] = useState(false);
  const id = guide.workout;
  const workout =
    id && due.some((h) => h.id === id && h.kind === 'done') && valueOf(checks, id, today) === null;
  async function check() {
    if (!id || busy || draft) return;
    setBusy(true);
    try {
      if (await workoutFinished(today)) {
        await setHabitValue(id, today, 1);
        showToast('Workout logged', { label: 'Undo', run: () => void setHabitValue(id, today, null) });
      } else showToast('No finished session found here. You can tick your workout manually.');
    } catch {
      showToast('Strength OS isn’t available here. You can tick your workout manually.');
    } finally {
      setBusy(false);
    }
  }
  const read = guide.reading;
  const missed =
    !draft && read && due.some((h) => h.id === read.id)
      ? Array.from({ length: Math.min(dayOfYear(today) - 1, 7) }, (_, i) => addDays(today, -1 - i))
          .reverse()
          .find((d) => !valueOf(checks, read.id, d))
      : null;
  return (
    <div class="shortcuts">
      {workout && (
        <div>
          <a href="/strength-OS/" target="_blank" rel="noopener">
            Open Strength OS ↗
          </a>
          <button disabled={busy || !!draft} onClick={() => void check()}>
            Check today’s session
          </button>
        </div>
      )}
      {missed && read && (
        <details>
          <summary>Catch up · {formatDay(missed, 'short')}</summary>
          <p>{read.days[dayOfYear(missed) - 1]}</p>
          <button onClick={() => void setHabitValue(read.id, missed, 1)}>Mark reading complete</button>
        </details>
      )}
    </div>
  );
}
export function Flexible({
  guide,
  today,
  checks,
  habits,
  schedules,
  edit,
  quiet,
}: {
  guide?: Guide;
  today: string;
  checks: Entry[];
  habits: Habit[];
  schedules: HabitSchedule[];
  edit: (h: Habit) => void;
  quiet: boolean;
}) {
  const draft = usePreview();
  const start = weekStartOf(today);
  if (!habits.length) return null;
  const row = (h: Habit) => {
    const weekly = guide?.weekly[h.id],
      value = valueOf(checks, h.id, today);
    const sum = weekly
      ? checks.reduce(
          (n, e) =>
            e.type === 'habit_check' && e.habitId === h.id && e.day >= start && e.day <= today
              ? n + (e.value ?? 0)
              : n,
          0,
        )
      : 0;
    const unit = h.kind === 'minutes' ? 'min' : (h.unit ?? '');
    const toggle = h.kind === 'done';
    const progress = toggle && weeklyProgress(h, schedules, checks, today);
    return (
      <button
        key={h.id}
        class="sideLog"
        aria-pressed={toggle ? !!value : undefined}
        onClick={() =>
          toggle
            ? draft
              ? draft.set(h.id, value ? null : 1)
              : void setHabitValue(h.id, today, value ? null : 1)
            : edit(h)
        }
      >
        <span>
          {h.name}
          {progress ? (
            <WeeklyProgress value={progress} />
          ) : (
            <small>
              {weekly
                ? sum +
                  ' / ' +
                  weekly.minutes +
                  ' min this week' +
                  (weekly.stretch ? ' · +' + weekly.stretch + ' optional' : '')
                : hint(guide, h, today, 'Normal')}
            </small>
          )}
          {weekly && (
            <i>
              <b style={{ width: Math.min(100, (sum * 100) / weekly.minutes) + '%' }} />
            </i>
          )}
        </span>
        <strong>
          {toggle ? (value ? '✓ Done' : 'Mark done') : value === null ? 'Log ' + unit : value + ' ' + unit}
        </strong>
      </button>
    );
  };
  const weekly = habits.filter((h) => guide?.weekly[h.id]);
  return (
    <section class="pane flexible">
      <h2>Daily metrics</h2>
      {habits.filter((h) => !guide?.weekly[h.id]).map(row)}
      {!!weekly.length && (
        <details open={!quiet} key={String(quiet)}>
          <summary>Weekly practice</summary>
          {weekly.map(row)}
        </details>
      )}
    </section>
  );
}
export function Forecast({ plans, year }: { plans: Plan[]; year: number }) {
  const forecast = guideFor(plans, year)?.forecast;
  if (!forecast || !Array.isArray(forecast.groups)) return null;
  const totals = forecast.groups.map((g) => g.lines.reduce((n, line) => n + line[1], 0));
  const buffer = totals.reduce((n, v, i) => (i === 0 ? v : n - v), 0);
  return (
    <section class="panel projection">
      <div class="barHead">
        <h2>{year} forecast</h2>
        <strong>{fmt(buffer)} TWD left</strong>
      </div>
      <p>{forecast.note}</p>
      <div class="projectionGrid">
        {forecast.groups.map((g, i) => (
          <details key={g.label}>
            <summary>
              {g.label} · {fmt(totals[i])}
            </summary>
            {g.lines.map(([label, n]) => (
              <div key={label}>
                <span>{label}</span>
                <b>{fmt(n)}</b>
              </div>
            ))}
          </details>
        ))}
      </div>
    </section>
  );
}
