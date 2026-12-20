import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'preact/hooks';
import { allSchedules, archiveHabit, listHabits, moveHabit, saveHabit, setSchedule } from '../../data/repo';
import { ruleOn } from '../../domain/scoring';
import type { Habit } from '../../domain/types';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { Icon } from '../common/Icon';
import { SettingsButton } from '../common/SettingsButton';
import { Sheet } from '../common/Sheet';
import { showToast } from '../common/Toast';
import { useAddIntent } from '../common/addIntent';
import { useToday } from '../hooks';
import { HabitForm, type HabitFormValues } from './HabitForm';
import { describeRule, iconName } from './options';

type Editing = { habit?: Habit } | null;

export function HabitsScreen() {
  const today = useToday();
  const habits = useLiveQuery(() => listHabits(true), []);
  const schedules = useLiveQuery(() => allSchedules(), []);
  const [editing, setEditing] = useState<Editing>(null);
  const [confirming, setConfirming] = useState<Habit | null>(null);
  useAddIntent('habit', () => setEditing({}));

  const active = (habits ?? []).filter((h) => h.archivedAt === null);
  const archived = (habits ?? []).filter((h) => h.archivedAt !== null);
  const ready = habits !== undefined && schedules !== undefined;

  async function save(values: HabitFormValues, ruleChanged: boolean) {
    const { rule, ...fields } = values;
    const habit = editing?.habit;
    if (habit) {
      await saveHabit({ id: habit.id, ...fields });
      if (ruleChanged) await setSchedule(habit.id, rule, today);
    } else {
      await saveHabit({ ...fields, rule });
    }
    setEditing(null);
  }

  async function archive() {
    const habit = confirming;
    if (!habit) return;
    await archiveHabit(habit.id, today);
    setConfirming(null);
    setEditing(null);
    showToast(`Archived ${habit.name}`);
  }

  function detail(h: Habit): string {
    const rule = describeRule(ruleOn(schedules ?? [], h.id, today));
    if (h.kind === 'minutes' && h.target) return `${rule} · ${h.target} min`;
    if (h.kind === 'count' && h.target) return `${rule} · ${h.target}${h.unit ? ` ${h.unit}` : ''}`;
    if (h.kind === 'streak') return `${rule} · streak`;
    return rule;
  }

  return (
    <>
      <div class="screen-head">
        <h1>Habits</h1>
        <div class="screen-head-end">
          <button type="button" class="btn btn-primary" onClick={() => setEditing({})}>
            <Icon name="Plus" size={18} />
            New habit
          </button>
          <SettingsButton />
        </div>
      </div>

      {ready && active.length === 0 && (
        <p class="empty">No habits yet. Add the ones you want to keep up in 2027.</p>
      )}

      {ready && active.length > 0 && (
        <ul class="habit-list" aria-label="Habits">
          {active.map((h, i) => (
            <li class="card habit-row" key={h.id}>
              <span class="habit-glyph"><Icon name={iconName(h.icon)} size={22} /></span>
              <span class="habit-text">
                <span class="habit-name">{h.name}</span>
                <span class="habit-sub">{detail(h)}</span>
              </span>
              <span class="habit-actions">
                <button type="button" class="icon-btn" aria-label={`Move ${h.name} up`} disabled={i === 0}
                  onClick={() => void moveHabit(h.id, -1)}>
                  <Icon name="ChevronUp" size={20} />
                </button>
                <button type="button" class="icon-btn" aria-label={`Move ${h.name} down`} disabled={i === active.length - 1}
                  onClick={() => void moveHabit(h.id, 1)}>
                  <Icon name="ChevronDown" size={20} />
                </button>
                <button type="button" class="icon-btn" aria-label={`Edit ${h.name}`} onClick={() => setEditing({ habit: h })}>
                  <Icon name="Pencil" size={20} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {ready && archived.length > 0 && (
        <details class="archived">
          <summary>Archived ({archived.length})</summary>
          <ul class="habit-list" aria-label="Archived habits">
            {archived.map((h) => (
              <li class="card habit-row habit-archived" key={h.id}>
                <span class="habit-glyph"><Icon name={iconName(h.icon)} size={22} /></span>
                <span class="habit-text"><span class="habit-name">{h.name}</span></span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing?.habit ? 'Edit habit' : 'New habit'}>
        {editing && (
          <HabitForm
            habit={editing.habit}
            rule={editing.habit ? ruleOn(schedules ?? [], editing.habit.id, today) : undefined}
            onSave={save}
            onArchive={editing.habit ? () => setConfirming(editing.habit!) : undefined}
          />
        )}
      </Sheet>

      <ConfirmDialog
        open={confirming !== null}
        message={confirming ? `Archive ${confirming.name}? It stops counting from today; past days keep their colours.` : ''}
        confirmLabel="Archive"
        onConfirm={() => void archive()}
        onCancel={() => setConfirming(null)}
      />
    </>
  );
}
