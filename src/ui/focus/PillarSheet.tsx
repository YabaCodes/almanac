import { useState } from 'preact/hooks';
import { archivePlan, toggleMilestone, unarchivePlan } from '../../data/plans';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { Sheet } from '../common/Sheet';
import { showToast } from '../common/Toast';
import { PillarForm } from './PillarForm';
import type { PillarView } from './pillars';

/** What the sheet is doing: null closed, a pillar's id to read it, or editing (id) / adding (null id). */
export type PillarTarget = { mode: 'view'; id: string } | { mode: 'edit'; id: string | null } | null;

export function PillarSheet({ target, pillars, onTarget }: {
  target: PillarTarget; pillars: PillarView[]; onTarget: (t: PillarTarget) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const pillar = target && target.id ? pillars.find((p) => p.id === target.id) ?? null : null;
  const close = () => onTarget(null);
  const title = target?.mode === 'edit' ? (pillar ? 'Edit pillar' : 'Add pillar') : (pillar?.title ?? 'Pillar');

  async function archive(id: string) {
    await archivePlan(id);
    close();
    showToast('Pillar archived', { label: 'Undo', run: () => { void unarchivePlan(id); } });
  }

  return (
    <>
      <Sheet open={target !== null && (target.mode === 'edit' || pillar !== null)} onClose={close} title={title}>
        {target?.mode === 'edit' ? (
          <PillarForm
            key={target.id ?? 'new'} pillar={pillar}
            onSaved={(id) => onTarget(pillar ? { mode: 'view', id } : null)}
            onCancel={() => onTarget(pillar ? { mode: 'view', id: pillar.id } : null)}
          />
        ) : pillar && (
          <div class="pillar-view">
            <p class="kicker">PILLAR {pillar.num}</p>
            {pillar.subtitle && <p class="pillar-sub">{pillar.subtitle}</p>}
            {pillar.milestones.length === 0 ? (
              <p class="empty">No milestones yet. Edit the pillar to add some.</p>
            ) : (
              <>
                <p class="pillar-count" aria-live="polite">{pillar.done} of {pillar.milestones.length}</p>
                <ul class="pillar-ms">
                  {pillar.milestones.map((m) => (
                    <li key={m.id}>
                      <label class="pillar-ms-row">
                        <input type="checkbox" checked={m.done} onChange={() => void toggleMilestone(pillar.id, m.id)} />
                        <span>{m.title}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div class="form-actions">
              <button type="button" class="btn btn-quiet" onClick={() => setConfirming(true)}>Archive</button>
              <button type="button" class="btn" onClick={() => onTarget({ mode: 'edit', id: pillar.id })}>Edit</button>
            </div>
          </div>
        )}
      </Sheet>
      <ConfirmDialog
        open={confirming}
        message="Archive this pillar? It leaves the map; the other pillars renumber."
        confirmLabel="Archive"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          if (pillar) void archive(pillar.id);
        }}
      />
    </>
  );
}
