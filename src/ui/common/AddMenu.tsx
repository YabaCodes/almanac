import { modern } from '../../layout';
import { useLiveQuery } from 'dexie-react-hooks';
import { listPlans } from '../../data/plans';
import { navigate, type Route } from '../../router';
import { MAX_PILLARS, toPillars } from '../focus/pillars';
import { Icon, type IconName } from './Icon';
import { requestAdd, type AddKind } from './addIntent';
import { Sheet } from './Sheet';
import './addMenu.css';

const OPTIONS: { kind: AddKind; to: Route['name']; label: string; sub: string; icon: IconName }[] = [
  ...(modern ? [
    { kind: 'task', to: 'today', label: 'Task', sub: 'Add to today’s list', icon: 'Check' } as const,
  ] : []),
  { kind: 'habit', to: 'habits', label: 'Habit', sub: 'Something to do each day', icon: 'Repeat' },
  { kind: 'commitment', to: 'goals', label: 'Commitment', sub: 'Monthly or every 2 months', icon: 'CalendarCheck' },
  { kind: 'goal', to: 'goals', label: 'Goal', sub: 'Money or progress', icon: 'Target' },
  { kind: 'trip', to: 'atlas', label: 'Trip', sub: 'Plan a journey', icon: 'Plane' },
  { kind: 'pillar', to: 'year', label: 'Focus pillar', sub: "One of your year's big areas", icon: 'Orbit' },
];

/** The + menu: what do you want to add? Each choice goes to its tab and opens that tab's own form. */
export function AddMenu({ open, onClose, onNote }: { open: boolean; onClose: () => void; onNote: () => void }) {
  const plans = useLiveQuery(() => listPlans('pillar'), []);
  const full = plans !== undefined && toPillars(plans).length >= MAX_PILLARS;

  function choose(o: (typeof OPTIONS)[number]) {
    onClose();
    requestAdd(o.kind);
    navigate(o.to);
  }

  return (
    <Sheet open={open} onClose={onClose} title="Add">
      <div class="add-menu">
        {OPTIONS.map((o) => {
          const disabled = o.kind === 'pillar' && full;
          return (
            <button key={o.kind} type="button" class="add-row" disabled={disabled} onClick={() => choose(o)}>
              <span class="add-glyph"><Icon name={o.icon} size={22} /></span>
              <span class="add-text">
                <span class="add-label">{o.label}</span>
                <span class="add-sub">{disabled ? 'Six pillars already' : o.sub}</span>
              </span>
            </button>
          );
        })}
        <hr class="add-rule" />
        <button type="button" class="add-row add-note" onClick={() => { onClose(); onNote(); }}>
          <span class="add-glyph"><Icon name="PenLine" size={20} /></span>
          <span class="add-text">
            <span class="add-label">Note</span>
            <span class="add-sub">Jot something down</span>
          </span>
        </button>
      </div>
    </Sheet>
  );
}
