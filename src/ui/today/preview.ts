import { createContext } from 'preact';
import { useContext, useState } from 'preact/hooks';
import type { Entry, Plan } from '../../domain/types';

// A preview is scoped to a single mounted date. These rows never reach IndexedDB or the sync queue.
export function useDraft(day: string) {
  const [entries, change] = useState<Entry[]>([]);
  const [done, toggle] = useState<string[]>([]);
  const [added, append] = useState<Entry[]>([]);
  const [changes, patch] = useState<Record<string, Partial<Plan['data']>>>({});
  const [mode, choose] = useState<string>();
  const [checkin, rate] = useState<{ mood: number; energy: number } | null>(null);
  function row(type: Entry['type'], id: string): Entry {
    return {
      type,
      id,
      day,
      text: '',
      time: null,
      tz: 'UTC',
      tags: [],
      people: [],
      photoIds: [],
      goalIds: [],
      place: null,
      habitId: null,
      value: null,
      extra: {},
      deletedAt: null,
      createdAt: day + 'T00:00:00Z',
      updatedAt: day + 'T00:00:00Z',
    };
  }
  function set(id: string, value: number | null, delta = false) {
    change((rows) => {
      if (delta) value = Math.max(0, (rows.find((r) => r.habitId === id)?.value ?? 0) + (value ?? 0)) || null;
      const rest = rows.filter((e) => e.habitId !== id);
      return value === null ? rest : [...rest, { ...row('habit_check', id), habitId: id, value }];
    });
  }
  function add(text: string) {
    append((rows) => [
      ...rows,
      { ...row('commitment', 'draft-' + rows.length), text, extra: { status: 'open', dueDay: day } },
    ]);
  }
  return {
    entries,
    set,
    mode,
    choose,
    checkin,
    rate,
    add,
    task: (id: string) => toggle((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id])),
    tasks: (tasks: Entry[]) =>
      [...tasks, ...added].map((e) =>
        done.includes(e.id) ? { ...e, extra: { ...e.extra, status: 'kept', closedOn: day } } : e,
      ),
    plans: (plans: Plan[]) =>
      plans.map((p) => (changes[p.id] ? { ...p, data: { ...p.data, ...changes[p.id] } } : p)),
    update: (p: Plan, data: Plan['data']) =>
      patch((prev) => ({ ...prev, [p.id]: { ...prev[p.id], ...data } })),
  };
}
export const PreviewContext = createContext<ReturnType<typeof useDraft> | null>(null);
export const usePreview = () => useContext(PreviewContext);
