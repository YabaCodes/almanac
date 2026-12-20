import { useState } from 'preact/hooks';
import { patchPlanData } from '../../data/plans';
import type { Plan } from '../../domain/types';

export function ProgressCard({ plan, onEdit }: { plan: Plan; onEdit: () => void }) {
  const d = plan.data as { area: string; quarter: string; note: string; percent: number };
  const [drag, setDrag] = useState<number | null>(null);
  const percent = drag ?? d.percent;
  const label = [d.area, d.quarter].filter((s) => s !== '').join(' · ');
  return (
    <section class="card goal-card goal-progress" data-testid="goal-progress" aria-label={plan.title}>
      <div class="goal-top">
        <span class="kicker">{label || 'Progress'}</span>
        <button type="button" class="goal-edit" onClick={onEdit} aria-label={`Edit ${plan.title}`}>Edit</button>
      </div>
      <h2 class="goal-title">{plan.title}</h2>
      {d.note && <p class="goal-note">{d.note}</p>}
      <div class="goal-prog-row"><span>Progress</span><strong>{percent}%</strong></div>
      <input
        type="range" min={0} max={100} step={1} value={percent} class="goal-range" aria-label={`${plan.title} progress`}
        onInput={(e) => setDrag(Number(e.currentTarget.value))}
        onChange={(e) => {
          const v = Math.max(0, Math.min(100, Math.round(Number(e.currentTarget.value))));
          void patchPlanData(plan.id, { percent: v }).finally(() => setDrag(null));
        }}
      />
    </section>
  );
}
