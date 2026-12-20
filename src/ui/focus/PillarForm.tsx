import { useState } from 'preact/hooks';
import { PlanError, savePlan } from '../../data/plans';
import { newId } from '../../domain/ids';
import { Icon } from '../common/Icon';
import type { Milestone, PillarView } from './pillars';

/**
 * Adds a pillar, or edits one (`pillar`). Its state starts from the pillar on mount, so typing is never overwritten;
 * an edit keeps each milestone's stored tick, so one made meanwhile (in the pillar sheet, on another device) survives.
 */
export function PillarForm({ pillar, onSaved, onCancel }: {
  pillar: PillarView | null; onSaved: (id: string) => void; onCancel: () => void;
}) {
  const [title, setTitle] = useState(pillar?.title ?? '');
  const [subtitle, setSubtitle] = useState(pillar?.subtitle ?? '');
  const [items, setItems] = useState<Milestone[]>(pillar?.milestones ?? []);
  const [error, setError] = useState<string | null>(null);

  const setText = (id: string, text: string) => setItems((l) => l.map((m) => (m.id === id ? { ...m, title: text } : m)));

  async function save() {
    if (title.trim() === '') { setError('Give the pillar a title.'); return; }
    try {
      const milestones = items.map((m) => ({ ...m, title: m.title.trim() })).filter((m) => m.title !== '');
      const plan = await savePlan({ id: pillar?.id, kind: 'pillar', title, data: { subtitle: subtitle.trim(), milestones }, keepDone: true });
      onSaved(plan.id);
    } catch (err) {
      if (!(err instanceof PlanError)) console.error('pillar save failed', err);
      setError(err instanceof PlanError ? "Couldn't save. Check the fields and try again." : "Couldn't save the pillar.");
    }
  }

  return (
    <form class="habit-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div class="field">
        <label for="pillar-title">Title</label>
        <input id="pillar-title" type="text" value={title} aria-invalid={error ? 'true' : undefined} aria-describedby={error ? 'pillar-error' : undefined}
          onInput={(e) => { setTitle(e.currentTarget.value); setError(null); }} />
      </div>
      <div class="field">
        <label for="pillar-sub">Subtitle</label>
        <input id="pillar-sub" type="text" value={subtitle} onInput={(e) => setSubtitle(e.currentTarget.value)} />
      </div>
      <div class="field">
        <span class="field-label">Milestones</span>
        <ul class="pf-list">
          {items.map((m) => (
            <li key={m.id} class="pf-row">
              <input type="text" aria-label="Milestone text" value={m.title} onInput={(e) => setText(m.id, e.currentTarget.value)} />
              <button type="button" class="icon-btn" aria-label={`Remove ${m.title || 'milestone'}`}
                onClick={() => setItems((l) => l.filter((x) => x.id !== m.id))}>
                <Icon name="X" size={20} />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" class="btn pf-add" onClick={() => setItems((l) => [...l, { id: newId(), title: '', done: false }])}>
          Add milestone
        </button>
      </div>
      {error && <p id="pillar-error" class="field-error" role="alert">{error}</p>}
      <div class="form-actions">
        <button type="button" class="btn btn-quiet" onClick={onCancel}>Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button>
      </div>
    </form>
  );
}
