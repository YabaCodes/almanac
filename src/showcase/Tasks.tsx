import { usePreview } from '../ui/today/preview';
import { useRef, useState } from 'preact/hooks';
import { ArrowUp, Check, Ellipsis, ListChecks, Plus, Repeat2 } from 'lucide-preact';
import {
  createEntry,
  moveCommitment,
  setCommitmentStatus,
  softDeleteEntry,
  undoDelete,
  updateEntry,
} from '../data/repo';
import { db } from '../data/db';
import { addDays, formatDay } from '../domain/day';
import { commitmentOf, commitmentsFor } from '../domain/commitments';
import type { Entry } from '../domain/types';
import { useAddIntent } from '../ui/common/addIntent';
import { Sheet } from '../ui/common/Sheet';
import { showToast } from '../ui/common/Toast';

// The next occurrence is created once, when a task is completed.
// Reopening a task also withdraws its uncompleted successor.
function following(due: string, today: string, repeat: string, anchor: number) {
  const from = due > today ? due : today;
  if (repeat === 'daily') return addDays(from, 1);
  if (repeat === 'weekly' || repeat === 'threeWeeks') {
    const interval = repeat === 'weekly' ? 7 : 21;
    const days = Math.round((Date.parse(from) - Date.parse(due)) / 86400000);
    return addDays(due, (Math.floor(days / interval) + 1) * interval);
  }
  const date = new Date(from + 'T00:00:00Z');
  const year = date.getUTCFullYear();
  const nextInMonth = (month: number) => {
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return new Date(Date.UTC(year, month, Math.min(lastDay, anchor))).toISOString().slice(0, 10);
  };
  const month = date.getUTCMonth();
  const current = nextInMonth(month);
  return current > from ? current : nextInMonth(month + 1);
}
async function toggleTask(e: Entry, today: string) {
  await db.transaction('rw', db.entries, db.outbox, db.meta, async () => {
    const live = await db.entries.get(e.id);
    if (!live || live.deletedAt || live.extra.status !== e.extra.status) return;
    const { status, dueDay } = commitmentOf(live)!;
    const repeat = String(live.extra.repeat || 'none');
    if (status === 'kept') {
      const successors = await db.entries
        .where('type')
        .equals('commitment')
        .filter((row) => row.extra.previous === live.id && !row.deletedAt && row.extra.status === 'open')
        .toArray();
      for (const next of successors) await softDeleteEntry(next.id);
      await moveCommitment(live.id, dueDay);
    } else {
      await setCommitmentStatus(live.id, 'kept', today);
      if (repeat !== 'none') {
        const anchor = Number(live.extra.anchor ?? dueDay.slice(-2));
        const date = following(dueDay, today, repeat, anchor);
        if (typeof live.extra.until === 'string' && date > live.extra.until) return;
        await createEntry({
          type: 'commitment',
          text: live.text,
          day: today,
          extra: { ...live.extra, anchor, dueDay: date, status: 'open', closedOn: null, previous: live.id },
        });
      }
    }
  });
}
// Assume earlier occurrences have been handled. Advance recurring tasks without creating successors.
export function projectTasks(entries: Entry[], day: string): Entry[] {
  return entries.flatMap((e) => {
    const c = commitmentOf(e);
    if (!c || c.status !== 'open' || e.deletedAt) return [];
    let dueDay = c.dueDay;
    const repeat = String(e.extra.repeat || 'none');
    if (dueDay < day) {
      if (!['daily', 'weekly', 'threeWeeks', 'monthly'].includes(repeat)) return [];
      dueDay = following(dueDay, addDays(day, -1), repeat, Number(e.extra.anchor ?? dueDay.slice(-2)));
    }
    if (typeof e.extra.until === 'string' && dueDay > e.extra.until) return [];
    return [{ ...e, extra: { ...e.extra, dueDay } }];
  });
}
export function tasksForDay(entries: Entry[], day: string) {
  const closed = entries.filter((e) => {
    const c = commitmentOf(e);
    return c?.status === 'kept' && c.closedOn === day;
  });
  const later = entries
    .filter((e) => {
      const c = commitmentOf(e);
      return c?.status === 'open' && c.dueDay > day;
    })
    .sort((a, b) => commitmentOf(a)!.dueDay.localeCompare(commitmentOf(b)!.dueDay));
  return { open: commitmentsFor(entries, day, day), closed, later };
}

function Editor({ entry, today, close }: { entry: Entry; today: string; close: () => void }) {
  const [label, setLabel] = useState(entry.text);
  const [date, setDate] = useState(commitmentOf(entry)!.dueDay);
  const [repeat, choose] = useState(String(entry.extra.repeat || 'none'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function commit(remove = false) {
    if (busy) return;
    setBusy(true);
    try {
      if (remove) {
        await softDeleteEntry(entry.id);
        showToast('Task deleted', { label: 'Undo', run: () => void undoDelete(entry.id) });
      } else {
        const changed = date !== commitmentOf(entry)!.dueDay;
        await updateEntry(entry.id, {
          text: label.trim(),
          extra: {
            ...entry.extra,
            repeat,
            ...(changed
              ? { dueDay: date, anchor: Number(date.slice(-2)), status: 'open', closedOn: null }
              : {}),
          },
        });
        if (changed) showToast(date === today ? 'Moved to today' : 'Due ' + formatDay(date, 'short'));
      }
      close();
    } catch {
      setBusy(false);
      setError(true);
    }
  }
  return (
    <form
      class="habit-form"
      onSubmit={(e) => {
        e.preventDefault();
        void commit();
      }}
    >
      <label class="field">
        Task
        <input type="text" required value={label} onInput={(e) => setLabel(e.currentTarget.value)} />
      </label>
      <label class="field">
        Due date
        <input type="date" required value={date} onInput={(e) => setDate(e.currentTarget.value)} />
      </label>
      <div class="t-btns">
        {[today, addDays(today, 1)].map((d, i) => (
          <button key={d} class="t-btn" type="button" aria-pressed={date === d} onClick={() => setDate(d)}>
            {i ? 'Tomorrow' : 'Today'}
          </button>
        ))}
      </div>
      {entry.extra.status === 'open' && (
        <label class="field">
          Repeat
          <select value={repeat} onChange={(e) => choose(e.currentTarget.value)}>
            <option value="none">Never</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="threeWeeks">Every 3 weeks</option>
            <option value="monthly">Monthly</option>
          </select>
        </label>
      )}
      {error && <p role="alert">Couldn’t save. Try again.</p>}
      <div class="form-actions">
        <button class="btn btn-quiet" disabled={busy} type="button" onClick={() => void commit(true)}>
          Delete
        </button>
        <button class="btn btn-primary" disabled={busy || !label.trim() || !date}>
          Save
        </button>
      </div>
    </form>
  );
}

export function Tasks({ items, today }: { items: ReturnType<typeof tasksForDay>; today: string }) {
  const draft = usePreview();
  const { open, closed, later } = items;
  const [text, setText] = useState('');
  const [editing, edit] = useState<Entry | null>(null);
  const busy = useRef(false);
  const [error, setError] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useAddIntent('task', () =>
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.scrollIntoView({ block: 'center' });
    }),
  );
  async function add() {
    if (!text.trim() || busy.current) return;
    if (draft) {
      draft.add(text.trim());
      setText('');
      return;
    }
    busy.current = true;
    try {
      await createEntry({
        type: 'commitment',
        text: text.trim(),
        day: today,
        extra: { to: 'self', dueDay: today, status: 'open', closedOn: null },
      });
      setText((v) => (v === text ? '' : v));
      setError(false);
    } catch {
      setError(true);
    } finally {
      busy.current = false;
    }
  }
  const row = (e: Entry) => {
    const { status, dueDay } = commitmentOf(e)!;
    const done = status === 'kept';
    return (
      <div key={e.id} class="taskRow" data-checked={done}>
        <button
          class="tickTask"
          aria-label={e.text}
          aria-pressed={done}
          onClick={() => (draft ? draft.task(e.id) : void toggleTask(e, today))}
        >
          <span class="tick">{done && <Check size={14} strokeWidth={3} />}</span>
          <span>{e.text}</span>
          {e.extra.repeat && e.extra.repeat !== 'none' ? (
            <span class="repeatMark" title={'Repeats ' + e.extra.repeat}>
              <Repeat2 size={15} />
            </span>
          ) : null}
          {!done && dueDay !== today && (
            <small class={dueDay < today ? 'late' : ''}>
              {dueDay === addDays(today, 1) ? 'Tomorrow' : formatDay(dueDay, 'short')}
            </small>
          )}
        </button>
        <button disabled={!!draft} class="plain" aria-label={'Edit ' + e.text} onClick={() => edit(e)}>
          <Ellipsis size={19} />
        </button>
      </div>
    );
  };
  return (
    <section class="pane tasks">
      <div class="paneHead">
        <h2>
          <ListChecks />
          Today’s list
        </h2>
        <span aria-live="polite">
          {open.length ? open.length + ' left' : closed.length ? 'All done' : ''}
        </span>
      </div>
      {open.map(row)}
      {closed.length <= 1 ? (
        closed.map(row)
      ) : (
        <details>
          <summary>Completed · {closed.length}</summary>
          {closed.map(row)}
        </details>
      )}
      <form
        class="quick"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
          input.current?.focus();
        }}
      >
        <Plus size={18} />
        <input
          ref={input}
          type="text"
          aria-label="Add a task"
          placeholder="Add a task…"
          enterkeyhint="done"
          value={text}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229)) e.preventDefault();
          }}
          onInput={(e) => setText(e.currentTarget.value)}
        />
        <button disabled={!text.trim()} aria-label="Save task">
          <ArrowUp size={18} />
        </button>
      </form>
      {error && <p role="alert">Couldn’t save. Your task is still here.</p>}
      {later.length > 0 && (
        <details>
          <summary>Upcoming · {later.length}</summary>
          {later.map(row)}
        </details>
      )}
      <Sheet title="Edit task" open={!!editing} onClose={() => edit(null)}>
        {editing && <Editor entry={editing} today={today} close={() => edit(null)} />}
      </Sheet>
    </section>
  );
}
