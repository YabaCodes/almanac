import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'preact/hooks';
import { listPlans } from '../../data/plans';
import { planYear } from '../../domain/planYear';
import type { Plan } from '../../domain/types';
import { Sheet } from '../common/Sheet';
import { SettingsButton } from '../common/SettingsButton';
import { useAddIntent } from '../common/addIntent';
import { useToday } from '../hooks';
import { GOAL_TYPES, GoalForm, typeOf, type GoalType } from './GoalForm';
import { MoneyCard } from './MoneyCard';
import { ObligationCard } from './ObligationCard';
import { ProgressCard } from './ProgressCard';
import './goals.css';

/** What the sheet is doing: closed, choosing a type, adding one of a type, or editing a plan. */
type Pick = { mode: 'pick'; types?: GoalType[]; title?: string };
type Target = null | Pick | { mode: 'add'; type: GoalType; back?: Pick } | { mode: 'edit'; id: string };

export function GoalsScreen() {
  const today = useToday();
  const year = planYear(today);
  const quarter = `Q${Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1}`;
  const money = useLiveQuery(() => listPlans('money'), []);
  const progress = useLiveQuery(() => listPlans('progress'), []);
  const oblig = useLiveQuery(() => listPlans('obligation'), []);
  const [target, setTarget] = useState<Target>(null);
  useAddIntent('commitment', () => setTarget({ mode: 'pick', types: ['monthly', 'bimonthly'], title: 'Add commitment' }));
  useAddIntent('goal', () => setTarget({ mode: 'pick', types: ['money', 'progress'], title: 'Add goal' }));
  const ready = money !== undefined && progress !== undefined && oblig !== undefined;
  const all: Plan[] = [...(money ?? []), ...(progress ?? []), ...(oblig ?? [])];
  const editing = target?.mode === 'edit' ? all.find((p) => p.id === target.id) ?? null : null;
  const close = () => setTarget(null);
  const sheetOpen = target !== null && (target.mode !== 'edit' || editing !== null);
  const isCommitment = (t: GoalType) => t === 'monthly' || t === 'bimonthly';
  const title = target?.mode === 'pick' ? target.title ?? 'Add goal'
    : target?.mode === 'add'
      ? `Add ${GOAL_TYPES.find((g) => g.type === target.type)?.label.toLowerCase()} ${isCommitment(target.type) ? 'commitment' : 'goal'}`
      : editing && isCommitment(typeOf(editing)) ? 'Edit commitment' : 'Edit goal';

  return (
    <section class="goals" aria-labelledby="goals-title">
      <div class="screen-head goals-head">
        <div>
          <p class="kicker">NORTH STAR &amp; LEDGER</p>
          <h1 id="goals-title" class="goals-title">{year} Goals &amp; Commitments</h1>
        </div>
        <SettingsButton />
      </div>
      <div class="goals-bar">
        <button type="button" class="btn btn-primary" onClick={() => setTarget({ mode: 'pick' })}>Add goal</button>
      </div>

      {ready && all.length === 0 && <p class="empty">No goals yet. Add one.</p>}

      <div class="goals-body">
      {(money ?? []).length > 0 && (
        <div class="goals-grid">
          {money!.map((p) => <MoneyCard key={p.id} plan={p} onEdit={() => setTarget({ mode: 'edit', id: p.id })} />)}
        </div>
      )}
      {(progress ?? []).length > 0 && (
        <div class="goals-grid">
          {progress!.map((p) => <ProgressCard key={p.id} plan={p} onEdit={() => setTarget({ mode: 'edit', id: p.id })} />)}
        </div>
      )}
      {(oblig ?? []).length > 0 && (
        <div class="goals-grid">
          {oblig!.map((p) => <ObligationCard key={p.id} plan={p} year={year} onEdit={() => setTarget({ mode: 'edit', id: p.id })} />)}
        </div>
      )}
      </div>

      <Sheet open={sheetOpen} onClose={close} title={title}>
        {target?.mode === 'pick' && (
          <div class="goal-pick">
            {GOAL_TYPES.filter((g) => !target.types || target.types.includes(g.type)).map((g) => (
              <button key={g.type} type="button" class="btn" onClick={() => setTarget({ mode: 'add', type: g.type, back: target })}>{g.label}</button>
            ))}
          </div>
        )}
        {target?.mode === 'add' && (
          <GoalForm key={`new:${target.type}`} type={target.type} plan={null} quarter={quarter} onDone={close} onCancel={() => setTarget(target.back ?? { mode: 'pick' })} />
        )}
        {target?.mode === 'edit' && editing && (
          <GoalForm key={editing.id} type={typeOf(editing)} plan={editing} quarter={quarter} onDone={close} onCancel={close} />
        )}
      </Sheet>
    </section>
  );
}
