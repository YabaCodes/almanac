import { useDraft, PreviewContext, usePreview } from '../ui/today/preview';
import { PreviewBar } from './Preview';
import { Eye } from 'lucide-preact';
import { DayMode, Flexible, guideFor, hint, routine, Shortcuts } from './Companion';
import { commitmentMonth } from './shared';
import { demo } from '../layout';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  Smartphone,
  X,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronRight,
  CircleCheck,
  Droplet,
  FileText,
  Footprints,
  Moon,
  Plus,
  Repeat2,
  Settings,
  Smile,
  Sun,
  Sunrise,
  Target,
} from 'lucide-preact';
import {
  allSchedules,
  entriesBetween,
  listCommitments,
  listHabitChecks,
  listHabits,
  listTrips,
  setHabitValue,
  addToHabitValue,
} from '../data/repo';
import { addToSaved, listPlans, toggleCheck } from '../data/plans';
import { addDays, formatDay, weekdayName, dayOfYear, daysInYear } from '../domain/day';
import { habitDay, isDone, isWeeklyTarget, ruleOn } from '../domain/scoring';
import { checkinFor, weekStartOf } from '../domain/review';
import { stepsHabit, waterHabit, todayModel, trailOf, percent } from '../domain/todayModel';
import { streakOf } from '../domain/streaks';
import { tripsOn } from '../domain/trips';
import type { Entry, Habit, Plan } from '../domain/types';
import { useTheme } from '../ui/theme';
import { useSetting } from '../ui/hooks';
import { Icon } from '../ui/common/Icon';
import { showToast } from '../ui/common/Toast';
import { activeTab, navItems } from '../ui/common/nav';
import type { Rail } from '../ui/common/Rail';
import { iconName } from '../ui/habits/options';
import { CheckinSheet } from '../ui/checkin/CheckinSheet';
import { ConsistencyCurve } from '../ui/today/ConsistencyCurve';
import { NumberSheet } from '../ui/today/NumberSheet';
import { StreakCard } from '../ui/today/StreakCard';
import { TodayRhythm } from '../ui/today/TodayRhythm';
import { OneLineCard } from '../ui/today/OneLineCard';
import { selectRings, valueOf } from '../ui/today/selection';
import { EntryList } from '../ui/today/EntryList';
import { EditEntrySheet } from '../ui/today/EditEntrySheet';
import { fmt } from '../ui/today/format';
import { Tasks, tasksForDay, projectTasks } from './Tasks';
import { Lake } from './Lake';

export function Header({ route, year, onAdd, onNote }: Parameters<typeof Rail>[0]) {
  const [theme, setTheme] = useTheme();
  const [phone, showPhone] = useState(false);
  const light = theme === 'horizon-light';
  useEffect(() => window.scrollTo(0, 0), [route]);
  return (
    <header class="mast">
      <a href="#/today" class="word">
        <Sunrise size={29} />
        Almanac
      </a>
      <nav aria-label="Sections">
        {navItems(year).map((n) => (
          <a key={n.to} href={'#/' + n.to} aria-current={activeTab(route) === n.to ? 'page' : undefined}>
            <Icon name={n.icon} size={17} />
            {n.label}
          </a>
        ))}
      </nav>
      <div class="tools">
        {demo && window === window.top && (
          <button
            class="plain phoneBtn"
            aria-label="Phone preview"
            title="Phone preview"
            onClick={() => showPhone(true)}
          >
            <Smartphone />
          </button>
        )}
        <button
          disabled={route.name === 'preview'}
          class="plain"
          title="Obsidian daily note"
          aria-label="Obsidian daily note"
          onClick={onNote}
        >
          <FileText />
        </button>
        <button
          class="plain"
          aria-label={light ? 'Dark theme' : 'Light theme'}
          onClick={() => setTheme(light ? 'obsidian-dark' : 'horizon-light')}
        >
          {light ? <Moon /> : <Sun />}
        </button>
        <a class="plain" aria-label="Settings" href="#/settings">
          <Settings />
        </a>
        <button disabled={route.name === 'preview'} class="create" onClick={onAdd}>
          <Plus size={18} />
          Add
        </button>
      </div>
      {phone && (
        <dialog
          class="phonePreview"
          ref={(d) => {
            if (d && !d.open) d.showModal();
          }}
          onCancel={() => showPhone(false)}
        >
          <div>
            <span>Phone preview</span>
            <button class="plain" aria-label="Close phone preview" onClick={() => showPhone(false)}>
              <X size={18} />
            </button>
          </div>
          <iframe title="Almanac on mobile" src={location.href} />
        </dialog>
      )}
    </header>
  );
}

function Counter({
  habit,
  day,
  value,
  water = false,
  edit,
}: {
  habit: Habit;
  day: string;
  value: number;
  water?: boolean;
  edit: () => void;
}) {
  const draft = usePreview();
  const goal = habit.target ?? 0;
  const fill = Math.min(1, value / (goal || (water ? 8 : 10000)));
  const step = water ? 1 : 1000;
  return (
    <section class={'pane meter ' + (water ? 'water' : 'steps')}>
      <h2>
        {water ? <Droplet /> : <Footprints />}
        {water ? 'Water' : 'Steps'}
      </h2>
      <div class="reading">
        {water ? (
          <div class="glass-cup">
            <div class="glass-liquid" hidden={!value} style={{ height: fill * 100 + '%' }} />
            <div class="glass-shine" />
          </div>
        ) : (
          <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="27" fill="none" stroke="currentColor" opacity=".16" stroke-width="6" />
            <circle
              cx="32"
              cy="32"
              r="27"
              fill="none"
              stroke="currentColor"
              stroke-width="6"
              stroke-linecap="round"
              stroke-dasharray="169.65"
              stroke-dashoffset={169.65 * (1 - fill)}
              transform="rotate(-90 32 32)"
            />
            <text x="32" y="36" fill="currentColor" font-size="12" text-anchor="middle">
              {goal ? percent(fill) + '%' : '–'}
            </text>
          </svg>
        )}
        <button class="measure" aria-label={'Edit ' + habit.name} onClick={edit}>
          <strong>{fmt(value)}</strong>
          <small>
            {goal ? '/ ' + fmt(goal) : ''}
            {water ? ' cups' : ''}
            {water && habit.target === 8 && habit.name.includes('250 ml') && (
              <span> · {Number((value / 4).toFixed(2))} L</span>
            )}
          </small>
        </button>
      </div>
      <div class="adjust">
        <button
          aria-label={'Subtract ' + step + ' from ' + habit.name}
          disabled={value <= 0}
          onClick={() =>
            draft ? draft.set(habit.id, -step, true) : void addToHabitValue(habit.id, day, -step)
          }
        >
          −
        </button>
        <button
          onClick={() =>
            draft ? draft.set(habit.id, step, true) : void addToHabitValue(habit.id, day, step)
          }
        >
          {water ? '+1 cup' : '+1,000'}
        </button>
      </div>
    </section>
  );
}

function Goals({ plans, today }: { plans: Plan[]; today: string }) {
  const draft = usePreview();
  plans = plans.filter((p) => !p.data.year || p.data.year === Number(today.slice(0, 4)));
  const goals = plans.filter((p) => p.kind === 'progress' || p.kind === 'money').slice(0, 2);
  const recurring = plans.filter(
    (p) => p.kind === 'obligation' && !(p.data.dueAtEnd && p.data.every === 2 && +today.slice(5, 7) % 2),
  );
  if (!goals.length && !recurring.length) return null;
  return (
    <section class="pane goalsMini">
      <div class="paneHead">
        <h2>
          <Target />
          Goals
        </h2>
        <a href="#/goals">
          View all <ArrowUpRight size={15} />
        </a>
      </div>
      {goals.map((p) => {
        const money = p.kind === 'money';
        const {
          saved,
          target,
          step,
          currency,
          percent: progress,
        } = p.data as { saved: number; target: number; step: number; currency: string; percent: number };
        const amount = money ? percent(saved / target) : progress;
        return (
          <div class="goalLine" key={p.id}>
            <a href="#/goals">
              {p.title}
              <span>
                {money ? fmt(saved) + ' ' + currency + ' · ' : ''}
                {amount}%
              </span>
              <i>
                <b style={{ width: Math.min(amount, 100) + '%' }} />
              </i>
            </a>
            {money && (
              <button
                class="plain"
                aria-label={'Add ' + step + ' ' + currency + ' to ' + p.title}
                title={'Add ' + step + ' ' + currency}
                onClick={async () => {
                  if (draft) return draft.update(p, { saved: saved + step });
                  await addToSaved(p.id, step);
                  showToast('Added ' + step + ' ' + currency, {
                    label: 'Undo',
                    run: () => void addToSaved(p.id, -step),
                  });
                }}
              >
                +{fmt(step)}
              </button>
            )}
          </div>
        );
      })}
      {recurring.map((p) => {
        const { key } = commitmentMonth(today, p.data.every);
        const checked = (p.data.checks as Record<string, boolean>)[key] === true;
        return (
          <button
            key={p.id}
            class="tickTask"
            aria-pressed={checked}
            onClick={() =>
              draft
                ? draft.update(p, {
                    checks: { ...(p.data.checks as Record<string, boolean>), [key]: !checked },
                  })
                : void toggleCheck(p.id, key)
            }
          >
            <span class="tick">{checked && <Check size={14} />}</span>
            <span>{p.title}</span>
            <small>{p.data.every === 2 ? 'Every 2 months' : 'Monthly'}</small>
          </button>
        );
      })}
    </section>
  );
}

export function Today({ today, preview = false }: { today: string; preview?: boolean }) {
  const draft = useDraft(today);
  return (
    <PreviewContext.Provider value={preview ? draft : null}>
      <TodayPage today={today} />
    </PreviewContext.Provider>
  );
}

function TodayPage({ today }: { today: string }) {
  const draft = usePreview();
  const preview = !!draft;
  const [rollover] = useSetting('rolloverHour', 4);
  const [theme] = useTheme();
  const [now, tick] = useState(() => (demo ? new Date(today + 'T18:15:00') : new Date()));
  useEffect(() => {
    if (demo) return;
    const refresh = () => tick(new Date());
    const timer = setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const [checking, setChecking] = useState(false);
  const [number, setNumber] = useState<Habit | null>(null);
  const [edit, setEdit] = useState<Entry | null>(null);
  const source = useLiveQuery(async () => {
    const [habits, schedules, entries, plans, trips, tasks] = await Promise.all([
      listHabits(true),
      allSchedules(),
      preview ? [] : entriesBetween(addDays(today, -29), today),
      listPlans(),
      listTrips(),
      listCommitments(),
    ]);
    const due = selectRings(
      habits.filter((h) => !h.archivedAt),
      schedules,
      today,
    );
    const checks = !preview && due.some((h) => h.kind === 'streak') ? await listHabitChecks() : [];
    return { habits, schedules, entries, plans, trips, tasks, due, checks };
  }, [today, preview]);
  const data =
    source && draft
      ? {
          ...source,
          entries: draft.entries,
          checks: draft.entries,
          plans: draft.plans(source.plans),
          tasks: draft.tasks(projectTasks(source.tasks, today)),
        }
      : source;
  const model = useMemo(
    () => data && todayModel({ today, now, rolloverHour: rollover, ...data }),
    [data, today, now, rollover],
  );
  if (!data || !model) return <p role="status">Opening today…</p>;
  const { entries, plans, tasks, due, schedules, trips, checks } = data;
  const current = entries.filter((e) => e.day === today);
  const checkin = draft ? draft.checkin : checkinFor(current, today);
  const list = tasksForDay(tasks, today);
  const water = waterHabit(due),
    steps = stepsHabit(due);
  const guide = guideFor(plans, Number(today.slice(0, 4)));
  const state = routine(current, tripsOn(today, trips).length > 0);
  if (draft?.mode === 'Normal' || draft?.mode === 'Busy' || draft?.mode === 'Travel') state.mode = draft.mode;
  const focused = data.habits.some((h) => !h.archivedAt && ruleOn(schedules, h.id, today).essential);
  const other = due.filter((h) => h !== water && h !== steps && h.kind !== 'streak');
  const ordinary = other.filter((h) => {
    const rule = ruleOn(schedules, h.id, today);
    return !isWeeklyTarget(rule) && (!focused || rule.essential);
  });
  const extra = other.filter((h) => !ordinary.includes(h));
  const streaks = due.filter((h) => h.kind === 'streak');
  const hour = now.getHours();
  const time = hour < rollover || hour >= 18 ? 'evening' : hour < 12 ? 'morning' : 'afternoon';
  const year = Number(today.slice(0, 4));
  const dayLine = current.find((e) => e.type === 'note' && e.extra.dayLine);
  const notes = current.filter((e) => (e.type === 'note' || e.type === 'moment') && !e.extra.dayLine);
  const past = entries
    .filter((e) => e.type === 'note' && e.extra.dayLine && e.day < today && e.day >= addDays(today, -2))
    .sort((a, b) => b.day.localeCompare(a.day));
  const upcoming = model.nextTrip;
  const active = tripsOn(today, trips);
  return (
    <div class="horizon">
      {preview ? (
        <PreviewBar day={today} />
      ) : (
        !demo &&
        year < 2027 && (
          <a class="previewLink" href="#/preview/2027-01-01">
            <Eye size={18} /> Preview 2027 <ChevronRight size={17} />
          </a>
        )
      )}
      <section class="scene">
        <Lake light={theme === 'horizon-light'} />
        <div class="welcome">
          <a href={'#/month/' + today.slice(0, 7)}>
            <CalendarDays size={15} />
            {weekdayName(today)}, {formatDay(today, 'long')} {year}
          </a>
          <h1>
            Good{' '}
            <em>
              {time}
              {demo ? ', Yaba.' : '.'}
            </em>
          </h1>
          <p aria-live="polite">
            {list.open.length
              ? list.open.length + (list.open.length === 1 ? ' task left' : ' tasks left')
              : list.closed.length
                ? 'All tasks done'
                : 'No tasks due'}
            {model.total > 0 && (
              <>
                {' '}
                <span>·</span> {model.done} of {model.total} {focused ? 'essentials' : 'habits'} done
              </>
            )}
          </p>
          <button class="checkin" onClick={() => setChecking(true)}>
            <Smile size={17} />
            {checkin ? 'Mood ' + checkin.mood + ' · Energy ' + checkin.energy : 'Daily check-in'}
            <ChevronRight size={15} />
          </button>
        </div>
        <div class="yearStamp">
          Day {dayOfYear(today)} of {daysInYear(year)}
        </div>
      </section>
      {active.map((t) => (
        <a key={t.id} class="trip-banner" href="#/atlas">
          {t.text} · Open Atlas
        </a>
      ))}
      <div class="daily">
        <div class="stack left">
          <Tasks items={list} today={today} />
          {(water || steps) && (
            <div class="counters" style={!water || !steps ? { gridTemplateColumns: '1fr' } : undefined}>
              {[water, steps].map(
                (h) =>
                  h && (
                    <Counter
                      key={h.id}
                      habit={h}
                      value={valueOf(current, h.id, today) ?? 0}
                      day={today}
                      water={h === water}
                      edit={() => setNumber(h)}
                    />
                  ),
              )}
            </div>
          )}
          <Flexible
            guide={guide}
            checks={entries}
            habits={extra}
            schedules={schedules}
            today={today}
            edit={setNumber}
            quiet={!!guide && state.mode !== 'Normal'}
          />
          {(!guide || state.mode === 'Normal') && model.rhythm.length > 0 && (
            <TodayRhythm items={model.rhythm} habits={due} rollover={rollover} />
          )}
          <div class="journal">
            <OneLineCard today={today} entry={dayLine} past={past} rollover={rollover} />
            <EntryList entries={notes} heading="Captured today" onOpen={setEdit} />
          </div>
        </div>
        <div class="stack right">
          {(ordinary.length > 0 || streaks.length > 0 || !due.length) && (
            <section class="pane habitsMini">
              <div class="paneHead">
                <h2>
                  <Repeat2 />
                  {focused ? 'Essentials' : 'Habits'}
                </h2>
                <a href="#/habits">
                  Manage <ArrowUpRight size={15} />
                </a>
              </div>
              {guide && <DayMode state={state} today={today} guide={guide} />}
              {!!ordinary.length && (
                <div class="weekHead">
                  <span>Last 7 days</span>
                  <div class="week">
                    {Array.from({ length: 7 }, (_, i) => {
                      const d = addDays(today, i - 6);
                      return (
                        <a
                          key={d}
                          title={formatDay(d, 'short')}
                          aria-label={'Open ' + formatDay(d, 'short')}
                          href={
                            preview ? (d.startsWith('2027-') ? '#/preview/' + d : undefined) : '#/day/' + d
                          }
                        >
                          {weekdayName(d)[0]}
                        </a>
                      );
                    })}
                  </div>
                  <span />
                </div>
              )}
              {ordinary.map((h) => {
                const { value, goal } = habitDay(h, current, today);
                const done = isDone(goal, value);
                const numeric = h.kind !== 'done';
                const rule = ruleOn(schedules, h.id, today);
                const trail = trailOf(h, entries, today);
                const weekly =
                  rule.type === 'perWeek'
                    ? trail.filter((v, i) => v && addDays(today, i - 6) >= weekStartOf(today)).length +
                      ' of ' +
                      rule.times +
                      ' this week'
                    : '';
                return (
                  <button
                    key={h.id}
                    class="habitRow"
                    aria-pressed={done}
                    aria-label={numeric ? 'Edit ' + h.name : h.name}
                    onClick={() =>
                      numeric
                        ? setNumber(h)
                        : draft
                          ? draft.set(h.id, done ? null : 1)
                          : void setHabitValue(h.id, today, done ? null : 1)
                    }
                  >
                    <span class="habitName">
                      <i>
                        <Icon name={iconName(h.icon)} size={19} />
                      </i>
                      <span>
                        {h.name}
                        {hint(guide, h, today, state.mode) && (
                          <small>{hint(guide, h, today, state.mode)}</small>
                        )}
                        {numeric && (
                          <small>
                            {value ?? 0} / {goal.target ?? '–'} {h.kind === 'minutes' ? 'min' : h.unit} · Edit
                          </small>
                        )}
                        {weekly && <small>{weekly}</small>}
                      </span>
                    </span>
                    <span class="week" aria-hidden="true">
                      {trail.map((v, i) => (
                        <i key={i} data-on={v} />
                      ))}
                    </span>
                    <span class="tick">
                      {done ? <Check size={14} strokeWidth={3} /> : numeric ? <Plus size={14} /> : null}
                    </span>
                  </button>
                );
              })}
              {guide && <Shortcuts guide={guide} today={today} checks={entries} due={due} />}
              {streaks.map((h) => {
                const v = valueOf(current, h.id, today);
                return (
                  <StreakCard
                    key={h.id}
                    habit={h}
                    day={today}
                    today={v === null ? null : v >= 1}
                    {...streakOf(h, checks, today)}
                  />
                );
              })}
              {!due.length && (
                <a class="empty" href="#/habits">
                  {data.habits.some((h) => !h.archivedAt)
                    ? 'No habits scheduled today'
                    : 'Add your first habit'}{' '}
                  <ChevronRight size={16} />
                </a>
              )}
            </section>
          )}
          <Goals plans={plans} today={today} />
          {upcoming && upcoming.daysAway > 0 && (
            <a class="pane trip-banner" href="#/atlas">
              {upcoming.title} · in {upcoming.daysAway} days
            </a>
          )}
          {model.curve.weekAvg !== null && (
            <div class="history">
              <ConsistencyCurve today={today} curve={model.curve} />
              <p class="curveNote">
                {focused
                  ? 'Only your scheduled essentials count.'
                  : 'Water, steps and other counters earn partial credit.'}
              </p>
            </div>
          )}
        </div>
      </div>
      {import.meta.env.MODE === 'showcase' && (
        <footer>
          <CircleCheck size={15} /> Preview · 14 May 2027 · Sample data on this device
        </footer>
      )}
      <CheckinSheet day={today} open={checking} current={checkin} onClose={() => setChecking(false)} />
      <NumberSheet
        day={today}
        habit={number}
        value={number ? valueOf(current, number.id, today) : null}
        onClose={() => setNumber(null)}
      />
      <EditEntrySheet entry={edit} onClose={() => setEdit(null)} />
    </div>
  );
}
