import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'preact/hooks';
import {
  Check,
  ChevronRight,
  PiggyBank,
  Repeat2,
  Target,
  Wallet,
  Receipt,
  Plus,
  Link2,
  CalendarDays,
} from 'lucide-preact';
import { Forecast } from './Companion';
import { planYear } from '../domain/planYear';
import {
  archivePlan,
  unarchivePlan,
  savePlan,
  listPlans,
  addToSaved,
  toggleCheck,
  patchPlanData,
} from '../data/plans';
import { WeeklyProgress } from './WeeklyProgress';
import { weeklyProgress } from '../domain/weeklyProgress';
import { weekStartOf } from '../domain/review';
import { allSchedules, entriesBetween, listHabits } from '../data/repo';

import type { Habit, Plan } from '../domain/types';

import { useAddIntent } from '../ui/common/addIntent';
import { Sheet } from '../ui/common/Sheet';
import { showToast } from '../ui/common/Toast';
import { GoalForm, typeOf, type GoalType } from '../ui/goals/GoalForm';
import { fmt } from '../ui/today/format';
import { Page, useView, MonthPick, commitmentMonth, Ring } from './shared';

type Expense = {
  id: string;
  name: string;
  value: number;
  category: string;
  freq: 'once' | 'monthly';
  date: string;
};
const categories = ['Home', 'Food', 'Transport', 'Subscription', 'Other'];
const colors = ['#99b6ef', '#edbd7b', '#7fd4bb', '#bc9ee7', '#ee9785'];
function ExpenseEditor({
  entry,
  save,
  remove,
}: {
  entry: Expense;
  save: (v: Expense) => void;
  remove: () => void;
}) {
  const [v, set] = useState(entry);
  return (
    <form
      class="habit-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (v.value > 0 && v.name.trim()) save({ ...v, name: v.name.trim() });
      }}
    >
      <label class="field">
        Name
        <input
          required
          type="text"
          value={v.name}
          placeholder="Coffee, gym membership…"
          onInput={(e) => set({ ...v, name: e.currentTarget.value })}
        />
      </label>
      <label class="field">
        Amount in TWD
        <input
          required
          type="number"
          inputMode="decimal"
          min=".01"
          step=".01"
          value={v.value || ''}
          onInput={(e) => set({ ...v, value: Number(e.currentTarget.value) })}
        />
      </label>
      <label class="field">
        Category
        <select
          value={v.category}
          onChange={(e) =>
            set({
              ...v,
              category: e.currentTarget.value,
              freq: e.currentTarget.value === 'Subscription' ? 'monthly' : v.freq,
            })
          }
        >
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label class="field">
        Repeat
        <select
          value={v.freq}
          onChange={(e) => set({ ...v, freq: e.currentTarget.value as Expense['freq'] })}
        >
          <option value="once">Once</option>
          <option value="monthly">Monthly</option>
        </select>
      </label>
      <label class="field">
        {v.freq === 'once' ? 'Date' : 'First payment'}
        <input
          required
          type="date"
          value={v.date}
          onInput={(e) => set({ ...v, date: e.currentTarget.value })}
        />
      </label>
      {v.freq === 'monthly' && <small>Changes apply to every month in this series.</small>}
      <div class="form-actions">
        {entry.id && (
          <button type="button" class="btn btn-quiet" onClick={remove}>
            Remove
          </button>
        )}
        <button class="btn btn-primary" disabled={!v.name.trim() || !v.value}>
          Save expense
        </button>
      </div>
    </form>
  );
}
const total = (rows: Expense[]) => rows.reduce((s, r) => s + r.value, 0);
function Budget({ today, adding, finish }: { today: string; adding: boolean; finish: () => void }) {
  const [key, setMonth] = useState(today.slice(0, 7));
  const all = (useLiveQuery(() => listPlans('expense'), []) ?? []).map(
    (p) => ({ ...p.data, id: p.id, name: p.title }) as Expense,
  );
  const [edit, change] = useState<Expense | null>(null);

  const rows = all
    .filter((r) => r.date.slice(0, 7) === key || (r.freq === 'monthly' && r.date.slice(0, 7) < key))
    .map((r) => ({
      ...r,
      at:
        key +
        '-' +
        String(Math.min(+r.date.slice(-2), new Date(+key.slice(0, 4), +key.slice(5), 0).getDate())).padStart(
          2,
          '0',
        ),
    }))
    .sort((a, b) => a.at.localeCompare(b.at));
  const spent = rows.filter((r) => r.at <= today),
    future = rows.filter((r) => r.at > today),
    amount = total(rows);
  let stop = 0;
  const chart = categories
    .map((name, i) => {
      const value = total(rows.filter((r) => r.category === name)),
        a = stop;
      stop += amount ? (value / amount) * 100 : 0;
      return { name, value, color: colors[i], arc: colors[i] + ' ' + a + '% ' + stop + '%' };
    })
    .filter((c) => c.value > 0);
  const close = () => {
    change(null);
    finish();
  };
  async function update(next?: Expense) {
    if (next) {
      const { id, name, ...fields } = next;
      await savePlan({
        id: id || undefined,
        kind: 'expense',
        title: name,
        data: { ...fields, currency: 'TWD' },
      });
      setMonth(next.date.slice(0, 7));
    } else if (edit?.id) {
      const id = edit.id;
      await archivePlan(id);
      showToast('Expense removed', { label: 'Undo', run: () => void unarchivePlan(id) });
    }
    close();
  }
  return (
    <>
      <div class="barHead sectionBar">
        <MonthPick month={key} set={setMonth} />
        <button
          class="textBtn"
          onClick={() =>
            change({
              id: '',
              name: '',
              value: 0,
              category: 'Food',
              freq: 'once',
              date: key === today.slice(0, 7) ? today : key + '-01',
            })
          }
        >
          <Plus size={17} />
          Expense
        </button>
      </div>
      <div class="split cash">
        <div class="panel">
          <h2>
            <Wallet />
            Monthly spending
          </h2>
          <div class="donutWrap">
            <div
              class="donut"
              style={{
                background: amount
                  ? 'conic-gradient(' + chart.map((c) => c.arc).join(',') + ')'
                  : 'var(--border)',
              }}
            >
              <span>
                <small>Full month · TWD</small>
                <strong>{fmt(amount)}</strong>
              </span>
            </div>
            <div class="keyList">
              {chart.map((c) => (
                <div key={c.name}>
                  <i style={{ background: c.color }} />
                  {c.name}
                  <b>{fmt(c.value)}</b>
                </div>
              ))}
            </div>
          </div>
          <div class="miniStats">
            <div>
              <small>Through today</small>
              <b>{fmt(total(spent))}</b>
            </div>
            <div>
              <small>Scheduled</small>
              <b>{fmt(total(future))}</b>
            </div>
          </div>
          <p class="helper">Monthly payments count on their due date. Amounts are in TWD.</p>
        </div>
        <div class="panel">
          <h2>
            <Receipt />
            Expenses
          </h2>
          {!rows.length && <p>No expenses this month.</p>}
          {rows.map((e) => (
            <button class="ledgerRow" key={e.id} onClick={() => change(all.find((r) => r.id === e.id)!)}>
              <span class="dateNum">{e.at.slice(-2)}</span>
              <span>
                {e.name}
                <small>
                  {e.category}
                  {e.freq === 'monthly' ? ' · Monthly' : ''}
                  {e.at > today ? ' · Upcoming' : ''}
                </small>
              </span>
              <b>{fmt(e.value)}</b>
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
      </div>
      <Sheet title={edit?.id ? 'Edit expense' : 'New expense'} open={adding || !!edit} onClose={close}>
        {(adding || edit) && (
          <ExpenseEditor
            entry={
              edit ?? {
                id: '',
                name: '',
                value: 0,
                category: 'Food',
                freq: 'once',
                date: key === today.slice(0, 7) ? today : key + '-01',
              }
            }
            save={(v) => void update(v)}
            remove={() => void update()}
          />
        )}
      </Sheet>
    </>
  );
}
function Progress({
  p,
  edit,
  index,
  habits,
  children,
}: {
  p: Plan;
  edit: () => void;
  index: number;
  habits: Habit[];
  children?: import('preact').ComponentChildren;
}) {
  const linked = p.data.habitId;
  const [choosing, choose] = useState(false);
  const h = habits.find((h) => h.id === linked);
  const amount = Number(p.data.percent);
  return (
    <section class={'panel goalProgress tone' + (index % 6)}>
      <div class="barHead">
        <small>
          {String(p.data.area || 'Personal')} · {String(p.data.quarter || 'Any time')}
        </small>
        <button class="textBtn" onClick={edit}>
          Edit
        </button>
      </div>
      <div class="ringLine">
        <Ring value={amount} />
        <h2>{p.title}</h2>
      </div>
      {p.data.note ? <p>{String(p.data.note)}</p> : null}
      {children}
      <div class="barHead">
        <button class="subLink" onClick={() => choose(true)}>
          <Link2 size={16} />
          {h?.name || 'Link habit'}
        </button>
        {amount < 100 && (
          <button
            class="addChip"
            onClick={async () => {
              await patchPlanData(p.id, { percent: Math.min(100, amount + 5) });
              showToast('Progress saved', {
                label: 'Undo',
                run: () => void patchPlanData(p.id, { percent: amount }),
              });
            }}
          >
            +5%
          </button>
        )}
      </div>
      <Sheet title="Linked habit" open={choosing} onClose={() => choose(false)}>
        <p>Pick a routine that supports this goal. You control the goal percentage.</p>
        {[{ id: '', name: 'No linked habit' }, ...habits].map((a) => (
          <button
            class="choice"
            key={a.id}
            onClick={() => {
              void patchPlanData(p.id, { habitId: a.id });
              choose(false);
            }}
          >
            {a.name}
            {a.id === linked && <Check />}
          </button>
        ))}
      </Sheet>
    </section>
  );
}
type Editor = { type: GoalType; p?: Plan } | 'choose' | null;
export function Goals({ today }: { today: string }) {
  const plans = useLiveQuery(() => listPlans(), []) ?? [];
  const tracking = useLiveQuery(
    async () => ({
      habits: await listHabits(),
      schedules: await allSchedules(),
      checks: await entriesBetween(weekStartOf(today), today),
    }),
    [today],
  );
  const start = planYear(today) + '-01-01';
  const asOf = start > today ? start : today;
  const weekly = tracking?.habits.flatMap((h) => {
    const value = weeklyProgress(h, tracking.schedules, tracking.checks, asOf);
    return value?.goalId ? [{ h, value }] : [];
  });
  const [target, open] = useState<Editor>(null);
  const [adding, add] = useState(false);
  const { tab, control, pick } = useView(['Overview', 'Money'], 'goals-tab');
  useAddIntent('goal', () => (tab === 'Money' ? add(true) : open('choose')));
  useAddIntent('commitment', () => {
    pick('Overview');
    open({ type: 'monthly' });
  });
  const progress = plans.filter((p) => p.kind === 'progress'),
    savings = plans.filter((p) => p.kind === 'money'),
    obligations = plans.filter((p) => p.kind === 'obligation');
  const edit = (p: Plan) => open({ type: typeOf(p), p });
  const close = () => open(null);
  return (
    <Page
      title="Goals"
      subtitle={
        progress.length +
        savings.length +
        (progress.length + savings.length === 1 ? ' goal · ' : ' goals · ') +
        obligations.length +
        (obligations.length === 1 ? ' recurring commitment' : ' recurring commitments')
      }
      tools={control}
    >
      {tab === 'Money' ? (
        <>
          <Forecast plans={plans} year={planYear(today)} />
          <Budget today={today} adding={adding} finish={() => add(false)} />
        </>
      ) : (
        <>
          <div class="split">
            <div class="column">
              <div class="barHead">
                <h2>
                  <Target />
                  In progress
                </h2>
                <button class="textBtn" onClick={() => open('choose')}>
                  New goal
                </button>
              </div>
              {progress.map((p, i) => (
                <Progress p={p} index={i + 2} edit={() => edit(p)} key={p.id} habits={tracking?.habits ?? []}>
                  {weekly
                    ?.filter((w) => w.value.goalId === p.id)
                    .map(({ h, value }) => (
                      <div class="weeklySupport" key={h.id}>
                        {h.name}
                        <WeeklyProgress value={value} upcoming={asOf > today ? asOf : undefined} />
                      </div>
                    ))}
                </Progress>
              ))}
              {!progress.length && <p>Add a goal and choose a habit to support it.</p>}
            </div>
            <div class="column">
              <div class="barHead">
                <h2>
                  <PiggyBank />
                  Savings
                </h2>
                <button class="textBtn" onClick={() => open({ type: 'money' })}>
                  Add target
                </button>
              </div>
              {savings.map((p) => {
                const amount = Number(p.data.saved),
                  target = Number(p.data.target),
                  step = Number(p.data.step),
                  pct = Math.floor((amount / target) * 100);
                return (
                  <div key={p.id} class="panel saved">
                    <div class="barHead">
                      <h2>{p.title}</h2>
                      <button class="textBtn" onClick={() => edit(p)}>
                        Edit
                      </button>
                    </div>
                    <strong>
                      {fmt(amount)}{' '}
                      <small>
                        {String(p.data.currency)} of {fmt(target)}
                      </small>
                    </strong>
                    <div class="railLine">
                      <i style={{ width: Math.min(pct, 100) + '%' }} />
                    </div>
                    <div class="barHead">
                      <small>{pct}% saved</small>
                      <button
                        class="addChip"
                        onClick={async () => {
                          await addToSaved(p.id, step);
                          showToast('Savings updated', {
                            label: 'Undo',
                            run: () => void addToSaved(p.id, -step),
                          });
                        }}
                      >
                        +{fmt(step)}
                      </button>
                    </div>
                  </div>
                );
              })}
              <div class="panel">
                <div class="barHead">
                  <h2>
                    <Repeat2 />
                    Commitments
                  </h2>
                  <button class="textBtn" onClick={() => open({ type: 'monthly' })}>
                    Add
                  </button>
                </div>
                {obligations.map((p) => {
                  const active =
                    (!p.data.year || p.data.year === +today.slice(0, 4)) &&
                    !(p.data.dueAtEnd && p.data.every === 2 && +today.slice(5, 7) % 2);
                  const { key, label } = commitmentMonth(
                      p.data.year && +today.slice(0, 4) !== p.data.year
                        ? String(p.data.year) + '-01-01'
                        : today,
                      p.data.every,
                    ),
                    done = !!(p.data.checks as Record<string, boolean>)[key];
                  return (
                    <div key={p.id} class="barHead">
                      <button
                        class="obligation"
                        disabled={!active}
                        aria-pressed={done}
                        onClick={() => void toggleCheck(p.id, key)}
                      >
                        <span class="tick">{done && <Check size={15} />}</span>
                        <span>
                          {p.title}
                          <small>
                            {label}
                            {p.data.dueAtEnd ? ' · due at period end' : ''}
                          </small>
                        </span>
                      </button>
                      <button class="textBtn" onClick={() => edit(p)}>
                        Edit
                      </button>
                    </div>
                  );
                })}
              </div>
              <button class="panel jumpMoney" onClick={() => pick('Money')}>
                <Wallet />
                <span>
                  Monthly spending<small>Expenses and subscriptions</small>
                </span>
                <ChevronRight />
              </button>
            </div>
          </div>
          <Sheet
            open={!!target}
            onClose={close}
            title={target === 'choose' ? 'Add to Goals' : target?.p ? 'Edit goal' : 'New goal'}
          >
            {target === 'choose'
              ? (
                  [
                    ['progress', 'Progress goal', Target],
                    ['money', 'Savings target', PiggyBank],
                    ['monthly', 'Monthly commitment', CalendarDays],
                    ['bimonthly', 'Every two months', Repeat2],
                  ] as const
                ).map(([type, label, Glyph]) => (
                  <button key={type} class="choice" onClick={() => open({ type })}>
                    <Glyph />
                    {label}
                    <ChevronRight />
                  </button>
                ))
              : target && (
                  <GoalForm
                    type={target.type}
                    plan={target.p ?? null}
                    quarter={
                      'Q' +
                      (planYear(today) > +today.slice(0, 4) ? 1 : Math.ceil(Number(today.slice(5, 7)) / 3))
                    }
                    onCancel={close}
                    onDone={close}
                  />
                )}
          </Sheet>
        </>
      )}
    </Page>
  );
}
