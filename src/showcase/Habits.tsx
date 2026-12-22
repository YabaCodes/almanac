import { WeeklyProgress } from './WeeklyProgress';
import { weeklyProgress } from '../domain/weeklyProgress';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'preact/hooks';
import { Check, ChevronRight, Flame, Grid2x2, Repeat2, Pencil, ArrowDown, ArrowUp } from 'lucide-preact';
import {
  allSchedules,
  archiveHabit,
  listHabits,
  listHabitChecks,
  moveHabit,
  saveHabit,
  setHabitValue,
  setStreakDay,
} from '../data/repo';
import { addDays, formatDay, weekdayName } from '../domain/day';
import { habitDay, isDone, isScheduled, ruleOn, scoringHabits } from '../domain/scoring';
import { streakOf } from '../domain/streaks';
import type { Habit } from '../domain/types';
import { Sheet } from '../ui/common/Sheet';
import { Icon } from '../ui/common/Icon';
import { useAddIntent } from '../ui/common/addIntent';
import { HabitForm } from '../ui/habits/HabitForm';
import { describeRule, iconName } from '../ui/habits/options';
import { NumberSheet } from '../ui/today/NumberSheet';
import { Page, Ring, Switch } from './shared';
import { showToast } from '../ui/common/Toast';
import { ConfirmDialog } from '../ui/common/ConfirmDialog';
export function Habits({ today }: { today: string }) {
  const data = useLiveQuery(
    async () => ({
      habits: await listHabits(true),
      checks: await listHabitChecks(),
      rules: await allSchedules(),
    }),
    [],
  );
  const [editing, edit] = useState<Habit | null | undefined>(undefined);
  const [confirm, setConfirm] = useState(false);
  const [counter, count] = useState<{ h: Habit; day: string } | null>(null);
  const [selected, select] = useState('');
  const [scope, setScope] = useState('Week');
  useAddIntent('habit', () => edit(null));
  if (!data) return <p>Opening habits…</p>;
  const { checks, habits, rules } = data;
  const active = habits.filter((h) => !h.archivedAt),
    archived = habits.filter((h) => h.archivedAt);
  const h = active.find((h) => h.id === selected) ?? active[0];
  const days = Array.from({ length: 84 }, (_, i) => addDays(today, i - 83));
  const scoring = new Map(days.map((d) => [d, new Set(scoringHabits(d, habits, rules))]));
  const firstRule = (id: string) =>
    ruleOn(rules, id, today).type !== 'none'
      ? undefined
      : rules
          .filter((r) => r.habitId === id && r.effectiveFrom > today && r.rule.type !== 'none')
          .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))[0];
  function scheduleLabel(id: string) {
    const rule = ruleOn(rules, id, today),
      next = firstRule(id);
    if (rule.type === 'none' && next) return 'Starts ' + formatDay(next.effectiveFrom, 'short');
    return (rule.essential ? 'Essential · ' : '') + describeRule(rule);
  }
  const metrics = active.map((item) => {
    const entries = checks.filter((c) => c.habitId === item.id);
    const history = days.map((day) => {
      const { value, goal } = habitDay(item, entries, day),
        rule = ruleOn(rules, item.id, day);
      return {
        day,
        value,
        done: isDone(goal, value),
        scored: scoring.get(day)?.has(item),
        scheduled: isScheduled(rule, day),
        weekly: rule.type === 'perWeek',
      };
    });
    return { item, history, streak: streakOf(item, entries, today) };
  });
  const focus = metrics.find((row) => row.item === h);
  const date = h && (firstRule(h.id)?.effectiveFrom ?? today);
  const weekly = h && weeklyProgress(h, rules, checks, date);
  const range = scope === 'Week' ? 7 : 30;
  const required = metrics
    .flatMap((r) => r.history.slice(-range))
    .filter((d) => d.scored && (d.scheduled || (d.weekly && d.done)));
  const done = required.filter((d) => d.done).length;
  const todayCount = metrics.filter((m) => m.history.at(-1)?.done).length;
  function log(item: Habit, d: (typeof metrics)[number]['history'][number]) {
    select(item.id);
    if (item.kind === 'done') void setHabitValue(item.id, d.day, d.done ? null : 1);
    else if (item.kind === 'streak')
      void setStreakDay(item.id, d.day, d.value === null ? true : d.done ? false : null);
    else count({ h: item, day: d.day });
  }
  return (
    <Page
      title="Habits"
      subtitle={
        todayCount +
        ' completed today · ' +
        active.length +
        (active.length === 1 ? ' active habit' : ' active habits')
      }
      tools={<Switch tabs={['Week', 'Month']} value={scope} pick={setScope} />}
    >
      <div class="habitBanner panel">
        <Ring
          value={required.length ? Math.round((done / required.length) * 100) : 0}
          label={required.length ? undefined : '–'}
        />
        <div>
          <h2>Last {range} days</h2>
          <p>
            {done} of {required.length} scheduled checks complete
          </p>
        </div>
        <div class="skyBars">
          {days.slice(-range).map((day) => {
            const set = required.filter((x) => x.day === day),
              n = set.filter((x) => x.done).length;
            return (
              <a
                key={day}
                href={'#/day/' + day}
                aria-label={formatDay(day, 'short') + ', ' + n + ' of ' + set.length}
                title={formatDay(day, 'short') + ' · ' + n + ' of ' + set.length}
              >
                <i>
                  <b style={{ height: (set.length ? (100 * n) / set.length : 0) + '%' }} />
                </i>
                {range === 7 && weekdayName(day).slice(0, 1)}
              </a>
            );
          })}
        </div>
      </div>
      <div class="split">
        <section class="panel tracker">
          <div class="barHead">
            <h2>
              <Repeat2 />
              Habit log
            </h2>
            <button class="textBtn" onClick={() => edit(null)}>
              New habit
            </button>
          </div>
          <div class="hRow days">
            <span>Habit</span>
            {days.slice(-7).map((day) => (
              <span key={day}>
                {weekdayName(day)[0]}
                <b>{Number(day.slice(-2))}</b>
              </span>
            ))}
          </div>
          {metrics.map(({ item, history }, i) => (
            <div key={item.id} class={'hRow tone' + (i % 6)} data-selected={item === h}>
              <button
                class="hLabel"
                onClick={() => {
                  select(item.id);
                  if (innerWidth <= 850)
                    requestAnimationFrame(() =>
                      document.querySelector('.studio .detail')?.scrollIntoView({ block: 'center' }),
                    );
                }}
                aria-pressed={item === h}
              >
                <i>
                  <Icon size={19} name={iconName(item.icon)} />
                </i>
                <span>
                  {item.name}
                  <small>{scheduleLabel(item.id)}</small>
                </span>
                <ChevronRight size={15} />
              </button>
              {history.slice(-7).map((d) => (
                <button
                  class="hButton"
                  key={d.day}
                  disabled={!d.scheduled && !d.weekly}
                  aria-pressed={d.done}
                  aria-label={item.name + ' ' + formatDay(d.day, 'short')}
                  onClick={() => log(item, d)}
                >
                  <i>
                    {d.done ? (
                      <Check size={15} strokeWidth={2.6} />
                    ) : d.value !== null ? (
                      item.kind === 'streak' ? (
                        '×'
                      ) : (
                        <b />
                      )
                    ) : null}
                  </i>
                </button>
              ))}
            </div>
          ))}
          {!h && <p>Create a habit to start your week.</p>}
          {archived.length > 0 && (
            <details>
              <summary>Archived · {archived.length}</summary>
              {archived.map((a) => (
                <p key={a.id}>{a.name}</p>
              ))}
            </details>
          )}
        </section>
        {focus && (
          <section class={'panel detail tone' + (active.indexOf(h) % 6)}>
            <div class="barHead">
              <h2>
                <Grid2x2 />
                {h.name}
              </h2>
              <button class="textBtn" onClick={() => edit(h)}>
                <Pencil size={15} />
                Edit
              </button>
            </div>
            <select aria-label="Habit history" value={h.id} onChange={(e) => select(e.currentTarget.value)}>
              {active.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <div class="barHead">
              <strong>Last 12 weeks</strong>
              <small>{focus.history.filter((d) => d.done).length} days done</small>
            </div>
            <div class="mosaic">
              {focus.history.map((d) => (
                <a
                  key={d.day}
                  href={'#/day/' + d.day}
                  data-done={d.done}
                  title={formatDay(d.day, 'short') + (d.done ? ' · Done' : '')}
                  aria-label={formatDay(d.day, 'short') + (d.done ? ' complete' : '')}
                />
              ))}
            </div>
            {weekly ? (
              <WeeklyProgress value={weekly} upcoming={date > today ? date : undefined} />
            ) : (
              <div class="miniStats">
                <div>
                  <small>
                    <Flame size={15} />
                    Current streak
                  </small>
                  <b>{focus.streak.current} days</b>
                </div>
                <div>
                  <small>Personal best</small>
                  <b>{focus.streak.best} days</b>
                </div>
              </div>
            )}
            <div class="rowTools">
              Order
              <button
                title="Move up"
                aria-label="Move up"
                disabled={h === active[0]}
                onClick={() => void moveHabit(h.id, -1)}
              >
                <ArrowUp />
              </button>
              <button
                title="Move down"
                aria-label="Move down"
                disabled={h === active.at(-1)}
                onClick={() => void moveHabit(h.id, 1)}
              >
                <ArrowDown />
              </button>
            </div>
          </section>
        )}
      </div>
      <Sheet
        open={editing !== undefined}
        title={editing ? 'Edit habit' : 'New habit'}
        onClose={() => edit(undefined)}
      >
        <HabitForm
          habit={editing ?? undefined}
          rule={
            editing ? ruleOn(rules, editing.id, firstRule(editing.id)?.effectiveFrom ?? today) : undefined
          }
          onArchive={editing ? () => setConfirm(true) : undefined}
          onSave={async (values, changed) => {
            const item = await saveHabit(
              {
                ...values,
                id: editing?.id,
                scheduleFrom: editing ? firstRule(editing.id)?.effectiveFrom : undefined,
                rule: !editing || changed ? values.rule : undefined,
              },
              import.meta.env.MODE === 'showcase' ? new Date(today + 'T12:00:00') : new Date(),
            );
            select(item.id);
            edit(undefined);
          }}
        />
      </Sheet>
      <ConfirmDialog
        open={confirm}
        message={'Archive ' + editing?.name + '? Past checks stay in your calendar.'}
        confirmLabel="Archive"
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          if (editing) await archiveHabit(editing.id, today);
          setConfirm(false);
          edit(undefined);
          showToast('Habit archived');
        }}
      />
      <NumberSheet
        habit={counter?.h ?? null}
        day={counter?.day ?? today}
        value={counter ? habitDay(counter.h, checks, counter.day).value : null}
        onClose={() => count(null)}
      />
    </Page>
  );
}
