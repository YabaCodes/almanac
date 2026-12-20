import { useState } from 'preact/hooks';
import { archivePlan, PlanError, savePlan, unarchivePlan } from '../../data/plans';
import type { Plan, PlanKind } from '../../domain/types';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { showToast } from '../common/Toast';

export type GoalType = 'money' | 'progress' | 'monthly' | 'bimonthly';
export const GOAL_TYPES: { type: GoalType; label: string }[] = [
  { type: 'money', label: 'Money' }, { type: 'progress', label: 'Progress' },
  { type: 'monthly', label: 'Monthly' }, { type: 'bimonthly', label: 'Every 2 months' },
];
export const typeOf = (p: Plan): GoalType =>
  p.kind === 'money' ? 'money' : p.kind === 'progress' ? 'progress' : (p.data as { every?: number }).every === 2 ? 'bimonthly' : 'monthly';

const num = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(/,/g, '')));

type Field = 'title' | 'target' | 'currency' | 'step' | 'saved' | 'percent';

/**
 * Adds a goal of `type`, or edits `plan`. State starts from the plan on mount, so typing is never overwritten; an edit
 * sends `saved` and `percent` only when they were edited and never sends obligation checks, so a change made meanwhile
 * (a tap on the card, another device) is kept.
 */
export function GoalForm({ type, plan, quarter, onDone, onCancel }: {
  type: GoalType; plan: Plan | null; quarter: string; onDone: () => void; onCancel: () => void;
}) {
  const d = (plan?.data ?? {}) as Record<string, unknown>;
  const str = (k: string, f = '') => (typeof d[k] === 'string' ? (d[k] as string) : f);
  const n = (k: string, f: number) => String(typeof d[k] === 'number' ? d[k] : f);
  const [title, setTitle] = useState(plan?.title ?? '');
  const [target, setTarget] = useState(n('target', 0) === '0' ? '' : n('target', 0));
  const [currency, setCurrency] = useState(str('currency', 'NTD'));
  const [step, setStep] = useState(n('step', 1000));
  const [saved, setSaved] = useState(n('saved', 0));
  const [area, setArea] = useState(str('area'));
  const [qtr, setQtr] = useState(str('quarter', quarter));
  const [note, setNote] = useState(str('note'));
  const [percent, setPercent] = useState(n('percent', 0));
  const [edited, setEdited] = useState<{ saved?: boolean; percent?: boolean }>({});
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  // A new goal sends every field; an edit sends `saved` / `percent` only once they were edited.
  const sends = (k: 'saved' | 'percent') => plan === null || edited[k] === true;

  /** Plain words for each field that would not save. */
  function check(): Partial<Record<Field, string>> {
    const e: Partial<Record<Field, string>> = {};
    if (title.trim() === '') e.title = 'Give the goal a title.';
    if (type === 'money') {
      if (!(num(target) > 0)) e.target = 'Enter a target above 0.';
      if (currency.trim() === '') e.currency = 'Enter a currency, like USD.';
      if (!(num(step) > 0)) e.step = 'Enter a step above 0.';
      if (sends('saved') && !(num(saved) >= 0)) e.saved = 'Enter 0 or more.';
    }
    if (type === 'progress' && sends('percent')) {
      const p = num(percent);
      if (!(p >= 0 && p <= 100)) e.percent = 'Enter a number from 0 to 100.';
    }
    return e;
  }

  async function save() {
    const found = check();
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    try {
      let kind: PlanKind;
      let data: Record<string, unknown>;
      const keep: string[] = [];
      if (type === 'money') {
        kind = 'money';
        data = { target: num(target), currency: currency.trim(), step: num(step) };
        if (sends('saved')) data.saved = num(saved); else keep.push('saved');
      } else if (type === 'progress') {
        kind = 'progress';
        if (plan) keep.push('habitId');
        data = { area: area.trim(), quarter: qtr.trim(), note: note.trim() };
        if (sends('percent')) data.percent = num(percent); else keep.push('percent');
      } else {
        kind = 'obligation';
        data = { every: type === 'monthly' ? 1 : 2, area: area.trim() };
        if (plan) keep.push('checks'); else data.checks = {};
      }
      await savePlan({ id: plan?.id, kind, title, data, keep });
      onDone();
    } catch (err) {
      if (!(err instanceof PlanError)) console.error('goal save failed', err);
      setError(err instanceof PlanError ? "Couldn't save. Check the fields and try again." : "Couldn't save the goal.");
    }
  }

  async function archive() {
    if (!plan) return;
    const id = plan.id;
    await archivePlan(id);
    onDone();
    showToast('Goal archived', { label: 'Undo', run: () => { void unarchivePlan(id); } });
  }

  const field = (id: string, label: string, value: string, set: (v: string) => void, mode: 'text' | 'decimal' = 'text', key?: Field) => {
    const message = key ? errors[key] : undefined;
    return (
      <div class="field">
        <label for={id}>{label}</label>
        <input
          id={id} type="text" inputMode={mode} value={value} aria-invalid={message ? 'true' : undefined}
          aria-describedby={message ? `${id}-error` : undefined}
          onInput={(e) => {
            set(e.currentTarget.value); setError(null);
            if (key) setErrors((cur) => ({ ...cur, [key]: undefined }));
            if (key === 'saved' || key === 'percent') setEdited((cur) => ({ ...cur, [key]: true }));
          }}
        />
        {message && <p id={`${id}-error`} class="field-error" role="alert">{message}</p>}
      </div>
    );
  };

  return (
    <>
      <form class="habit-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        {field('goal-title', 'Title', title, setTitle, 'text', 'title')}
        {type === 'money' && (
          <>
            {field('goal-target', 'Target', target, setTarget, 'decimal', 'target')}
            <div class="field-row">
              {field('goal-currency', 'Currency', currency, setCurrency, 'text', 'currency')}
              {field('goal-step', 'Step', step, setStep, 'decimal', 'step')}
            </div>
            {field('goal-saved', 'Saved so far', saved, setSaved, 'decimal', 'saved')}
          </>
        )}
        {type === 'progress' && (
          <>
            <div class="field-row">
              {field('goal-area', 'Area', area, setArea)}
              {field('goal-quarter', 'Quarter', qtr, setQtr)}
            </div>
            {field('goal-note', 'Note', note, setNote)}
            {field('goal-percent', 'Percent done (0–100)', percent, setPercent, 'decimal', 'percent')}
          </>
        )}
        {(type === 'monthly' || type === 'bimonthly') && field('goal-area', 'Area', area, setArea)}
        {error && <p class="field-error" role="alert">{error}</p>}
        <div class="form-actions">
          {plan ? <button type="button" class="btn btn-quiet" onClick={() => setConfirming(true)}>Archive</button> : <button type="button" class="btn btn-quiet" onClick={onCancel}>Cancel</button>}
          <button type="submit" class="btn btn-primary">Save</button>
        </div>
      </form>
      <ConfirmDialog
        open={confirming} message="Archive this goal? It leaves the Goals tab; you can undo right away."
        confirmLabel="Archive" onCancel={() => setConfirming(false)}
        onConfirm={() => { setConfirming(false); void archive(); }}
      />
    </>
  );
}
