import { addToSaved } from '../../data/plans';
import type { Plan } from '../../domain/types';
import { showToast } from '../common/Toast';
import { compact, quarterMarks, savedPercent } from './goalMath';

export function moneyOf(p: Plan) {
  const d = p.data as { target: number; currency: string; step: number; saved: number };
  return d;
}

export function MoneyCard({ plan, onEdit }: { plan: Plan; onEdit: () => void }) {
  const { target, currency, step, saved } = moneyOf(plan);
  const pct = savedPercent(saved, target);
  const marks = quarterMarks(target);

  async function change(sign: 1 | -1) {
    // A − from less than one step only takes what is left (read inside the write); the Undo puts back what actually moved.
    const { moved } = await addToSaved(plan.id, sign * step);
    if (moved === 0) return;
    showToast(`${moved > 0 ? 'Added' : 'Removed'} ${Math.abs(moved).toLocaleString('en-US')} ${currency}`, {
      label: 'Undo', run: () => { void addToSaved(plan.id, -moved); },
    });
  }

  return (
    <section class="card card-olive goal-card goal-money" data-testid="goal-money" aria-label={plan.title}>
      <div class="goal-top">
        <span class="kicker">Finance · Goal</span>
        <button type="button" class="goal-edit" onClick={onEdit} aria-label={`Edit ${plan.title}`}>Edit</button>
      </div>
      <h2 class="goal-title">{plan.title}</h2>
      <div class="goal-big">
        <span class="goal-saved">{saved.toLocaleString('en-US')}</span>
        <span class="goal-of"> / {target.toLocaleString('en-US')} {currency}</span>
      </div>
      <div class="goal-bar" role="progressbar" aria-label={`${plan.title} saved`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div style={{ width: `${pct}%` }} />
      </div>
      <div class="goal-marks">
        {marks.map((m, i) => (
          <div key={i} class="goal-mark" data-hit={saved >= m}>
            <span class="goal-mark-q">Q{i + 1}</span>
            <span class="goal-mark-v">{compact(m)}</span>
          </div>
        ))}
      </div>
      <div class="goal-steps">
        <button type="button" class="goal-step" disabled={saved <= 0} onClick={() => void change(-1)}>−{compact(step)}</button>
        <button type="button" class="goal-step goal-step-up" onClick={() => void change(1)}>+{compact(step)}</button>
      </div>
    </section>
  );
}
