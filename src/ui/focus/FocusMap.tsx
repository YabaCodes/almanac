import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'preact/hooks';
import { listPlans } from '../../data/plans';
import { useAddIntent } from '../common/addIntent';
import { SettingsButton } from '../common/SettingsButton';
import { PillarSheet, type PillarTarget } from './PillarSheet';
import { MAX_PILLARS, orbPosition, toPillars } from './pillars';
import '../../styles/focus.css';

/** The plan year's Focus Map: the pillars as numbered circles around the year's focus, with a numbered chip row above. */
export function FocusMap({ year }: { year: number }) {
  const plans = useLiveQuery(() => listPlans('pillar'), []);
  const pillars = useMemo(() => toPillars(plans ?? []), [plans]);
  const [target, setTarget] = useState<PillarTarget>(null);
  useAddIntent('pillar', () => setTarget({ mode: 'edit', id: null }));
  const canAdd = plans !== undefined && pillars.length < MAX_PILLARS;

  return (
    <section class="focus" aria-labelledby="focus-title">
      <div class="focus-head">
        <div>
          <p class="kicker focus-kicker">INTERACTIVE CONSTELLATION</p>
          <h1 id="focus-title" class="focus-title">{year} Focus Map</h1>
        </div>
        <SettingsButton />
      </div>
      {pillars.length > 0 && (
      <div class="focus-chips">
          {pillars.map((p) => (
            <button key={p.id} type="button" class="pill" onClick={() => setTarget({ mode: 'view', id: p.id })}>
              {p.num}. {p.title.split(/\s+/)[0]}
            </button>
          ))}
          {canAdd && pillars.length > 0 && (
            <button type="button" class="pill pill-add" onClick={() => setTarget({ mode: 'edit', id: null })}>Add pillar</button>
          )}
      </div>
      )}

      <div class="card card-plum focus-card">
        {pillars.length > 0 && (
          <svg class="focus-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {pillars.map((p, i) => {
              const { x, y } = orbPosition(i, pillars.length);
              return <line key={p.id} x1="50" y1="50" x2={x} y2={y} />;
            })}
          </svg>
        )}
        <div class="focus-core">
          <span class="focus-core-title">Your {year} focus</span>
          <span class="focus-core-sub">
            {pillars.length === 0 ? 'No pillars yet' : `${pillars.length} ${pillars.length === 1 ? 'Pillar' : 'Pillars'}`}
          </span>
        </div>
        {pillars.map((p, i) => {
          const { x, y } = orbPosition(i, pillars.length);
          return (
            <button
              key={p.id} type="button" class="focus-orb" data-testid="pillar-orb"
              style={{ left: `${x}%`, top: `${y}%` }}
              aria-label={`Pillar ${p.num}: ${p.title}${p.milestones.length ? `, ${p.done} of ${p.milestones.length} milestones` : ''}`}
              onClick={() => setTarget({ mode: 'view', id: p.id })}
            >
              <span class="focus-num" aria-hidden="true">{p.num}</span>
              <span class="focus-orb-title" aria-hidden="true">{p.title}</span>
              {p.subtitle && <span class="focus-orb-sub" aria-hidden="true">{p.subtitle}</span>}
              {p.milestones.length > 0 && <span class="focus-orb-count" aria-hidden="true">{p.done}/{p.milestones.length}</span>}
            </button>
          );
        })}
        {plans !== undefined && pillars.length === 0 && (
          <button type="button" class="btn btn-primary focus-first" onClick={() => setTarget({ mode: 'edit', id: null })}>
            Add your first pillar
          </button>
        )}
        {pillars.length > 0 && <p class="focus-hint">Tap any pillar orb to open it and check off milestones</p>}
      </div>

      <PillarSheet target={target} pillars={pillars} onTarget={setTarget} />
    </section>
  );
}
