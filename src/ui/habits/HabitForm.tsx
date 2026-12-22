import { useRef, useState } from 'preact/hooks';
import type { Habit, HabitIcon, HabitKind, ScheduleRule } from '../../domain/types';
import { Icon } from '../common/Icon';
import { HABIT_ICONS, WEEK_TOGGLES, sameRule } from './options';

export interface HabitFormValues {
  name: string; icon: HabitIcon; kind: HabitKind; target: number | null; unit: string | null; rule: ScheduleRule;
}

interface Props {
  habit?: Habit;
  rule?: ScheduleRule;
  /** Resolves once saved; Save stays disabled until then, and a second submit meanwhile is ignored. */
  onSave: (values: HabitFormValues, ruleChanged: boolean) => Promise<void>;
  onArchive?: () => void;
}

type ScheduleKind = 'daily' | 'weekdays' | 'perWeek';

export function HabitForm({ habit, rule, onSave, onArchive }: Props) {
  const initialRule: ScheduleRule = rule && rule.type !== 'none' ? rule : { type: 'daily' };
  const [name, setName] = useState(habit?.name ?? '');
  const [icon, setIcon] = useState<HabitIcon>(habit?.icon ?? 'dumbbell');
  const [kind, setKind] = useState<HabitKind>(habit?.kind ?? 'done');
  const [target, setTarget] = useState(habit?.target ? String(habit.target) : '');
  const [unit, setUnit] = useState(habit?.unit ?? '');
  const [sched, setSched] = useState<ScheduleKind>(initialRule.type as ScheduleKind);
  const [days, setDays] = useState<number[]>(initialRule.type === 'weekdays' ? initialRule.days : []);
  const [times, setTimes] = useState(initialRule.type === 'perWeek' ? String(initialRule.times) : '3');
  const [minimum, setMinimum] = useState(initialRule.type === 'perWeek' && initialRule.minimum ? String(initialRule.minimum) : '');
  const weekly = sched === 'perWeek' && kind === 'done' && minimum.trim() !== '';
  const [essential, setEssential] = useState(!!initialRule.essential);
  const [errors, setErrors] = useState<{ name?: string; target?: string; days?: string; times?: string }>({});
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  async function submit(e: Event) {
    e.preventDefault();
    if (inFlight.current) return; // a double tap must not create the habit twice
    const next: typeof errors = {};
    const trimmed = name.trim();
    if (!trimmed) next.name = 'Give the habit a name';
    const targetNum = Number(target);
    if ((kind === 'count' || kind === 'minutes') && !(target.trim() !== '' && Number.isFinite(targetNum) && targetNum > 0)) {
      next.target = 'Set a target above 0';
    }
    let newRule: ScheduleRule = { type: 'daily' };
    if (sched === 'weekdays') {
      if (days.length === 0) next.days = 'Pick at least one weekday';
      newRule = { type: 'weekdays', days: [...days].sort() };
      if (initialRule.type === 'weekdays' && initialRule.goalId) newRule.goalId = initialRule.goalId;
    } else if (sched === 'perWeek') {
      const n = Number(times);
      if (!Number.isInteger(n) || n < 1 || n > 6) next.times = 'Choose 1 to 6 times a week';
      newRule = { type: 'perWeek', times: n };
      if (weekly) {
        const min = Number(minimum);
        if (!Number.isInteger(min) || min < 1 || min > n) next.times = 'Use a minimum from 1 to your weekly target.';
        if (initialRule.type === 'perWeek') newRule = { ...initialRule, times: n, essential: false };
        newRule.minimum = min;
      }
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    inFlight.current = true;
    setSaving(true);
    try {
      await onSave(
        {
          name: trimmed, icon, kind,
          target: kind === 'count' || kind === 'minutes' ? targetNum : null,
          unit: kind === 'count' && unit.trim() ? unit.trim() : null,
          rule: essential && !weekly ? { ...newRule, essential } : newRule,
        },
        !habit || essential !== !!initialRule.essential || !sameRule(newRule, initialRule),
      );
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  const toggleDay = (d: number, on: boolean) =>
    setDays((cur) => (on ? [...new Set([...cur, d])] : cur.filter((x) => x !== d)));

  return (
    <form class="habit-form" onSubmit={(e) => void submit(e)} noValidate>
      <div class="field">
        <label for="habit-name">Name</label>
        <input
          id="habit-name" type="text" maxLength={24} value={name} autocomplete="off"
          aria-invalid={errors.name ? 'true' : undefined}
          aria-describedby={errors.name ? 'habit-name-err' : undefined}
          onInput={(e) => setName(e.currentTarget.value)}
        />
        {errors.name && <p class="field-error" id="habit-name-err">{errors.name}</p>}
      </div>

      <fieldset class="field">
        <legend>Icon</legend>
        <div class="icon-grid">
          {HABIT_ICONS.map((i) => (
            <label class="icon-choice" key={i.value}>
              <input type="radio" name="icon" checked={icon === i.value} onChange={() => setIcon(i.value)} />
              <Icon name={i.icon} size={22} />
              <span class="sr-only">{i.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset class="field">
        <legend>Tracked as</legend>
        <div class="seg">
          {([['done', 'Done'], ['count', 'Count'], ['minutes', 'Minutes'], ['streak', 'Streak (held / slipped)']] as const).map(([v, label]) => (
            <label class="seg-choice" key={v}>
              <input type="radio" name="kind" checked={kind === v} onChange={() => setKind(v)} />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {(kind === 'count' || kind === 'minutes') && (
        <div class="field-row">
          <div class="field">
            <label for="habit-target">{kind === 'minutes' ? 'Target (minutes)' : 'Target'}</label>
            <input
              id="habit-target" type="number" inputMode="decimal" min="0" value={target}
              aria-invalid={errors.target ? 'true' : undefined}
              aria-describedby={errors.target ? 'habit-target-err' : undefined}
              onInput={(e) => setTarget(e.currentTarget.value)}
            />
            {errors.target && <p class="field-error" id="habit-target-err">{errors.target}</p>}
          </div>
          {kind === 'count' && (
            <div class="field">
              <label for="habit-unit">Unit, such as pages</label>
              <input id="habit-unit" type="text" maxLength={16} value={unit} onInput={(e) => setUnit(e.currentTarget.value)} />
            </div>
          )}
        </div>
      )}

      <fieldset class="field">
        <legend>Schedule</legend>
        <div class="seg">
          {([['daily', 'Daily'], ['weekdays', 'Chosen weekdays'], ['perWeek', 'Times a week']] as const).map(([v, label]) => (
            <label class="seg-choice" key={v}>
              <input type="radio" name="schedule" checked={sched === v} onChange={() => setSched(v)} />
              <span>{label}</span>
            </label>
          ))}
        </div>
        {sched === 'weekdays' && (
          <>
            <div class="day-row">
              {WEEK_TOGGLES.map((t) => (
                <label class="day-toggle" key={t.day}>
                  <input type="checkbox" checked={days.includes(t.day)} onChange={(e) => toggleDay(t.day, e.currentTarget.checked)} />
                  <span>{t.label}</span>
                </label>
              ))}
            </div>
            {errors.days && <p class="field-error">{errors.days}</p>}
          </>
        )}
        {sched === 'perWeek' && (
          <div class="field">
            <label for="habit-times">Times per week</label>
            <input
              id="habit-times" type="number" inputMode="numeric" min="1" max="6" value={times}
              aria-invalid={errors.times ? 'true' : undefined}
              onInput={(e) => setTimes(e.currentTarget.value)}
            />
            {kind === 'done' && <>
              <label for="habit-minimum">Minimum days (optional)</label>
              <input id="habit-minimum" type="number" inputMode="numeric" min="1" max={times}
                value={minimum} onInput={e => setMinimum(e.currentTarget.value)} />
            </>}
            {errors.times && <p class="field-error">{errors.times}</p>}
          </div>
        )}
      </fieldset>

      {weekly ? <small>Weekly progress is separate from the daily score.</small> : <>
      <label><input type="checkbox" checked={essential} onChange={e => setEssential(e.currentTarget.checked)} /> Daily essential</label>
      <small>When you choose essentials, only those habits count toward your daily score.</small></>}
      <div class="form-actions">
        <button type="submit" class="btn btn-primary" disabled={saving}>Save</button>
        {habit && onArchive && (
          <button type="button" class="btn btn-quiet" onClick={onArchive}>Archive</button>
        )}
      </div>
    </form>
  );
}
