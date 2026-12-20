import { toggleCheck } from '../../data/plans';
import type { Plan } from '../../domain/types';
import { obligationDone, obligationSlots } from './goalMath';

export function ObligationCard({ plan, year, onEdit }: { plan: Plan; year: number; onEdit: () => void }) {
  const d = plan.data as { every: 1 | 2; area: string; checks: Record<string, boolean> };
  const slots = obligationSlots(year, d.every);
  const done = obligationDone(d.checks, year, d.every);
  return (
    <section class="card goal-card goal-oblig" data-testid="goal-obligation" aria-label={plan.title}>
      <div class="goal-top">
        <span class="kicker">{d.every === 1 ? 'Monthly' : 'Every 2 months'}{d.area ? ` · ${d.area}` : ''}</span>
        <button type="button" class="goal-edit" onClick={onEdit} aria-label={`Edit ${plan.title}`}>Edit</button>
      </div>
      <div class="goal-oblig-head">
        <h2 class="goal-title">{plan.title}</h2>
        <span class="goal-count" aria-label={`${done} of ${slots.length} done`}>{done}/{slots.length}</span>
      </div>
      <div class="goal-chips" data-every={d.every}>
        {slots.map((s) => {
          const on = d.checks[s.key] === true;
          return (
            <button key={s.key} type="button" class="goal-chip" aria-pressed={on} aria-label={s.name} onClick={() => void toggleCheck(plan.id, s.key)}>
              {s.short}
            </button>
          );
        })}
      </div>
    </section>
  );
}
