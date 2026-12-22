import { useState } from 'preact/hooks';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowUpRight,
  Check,
  Compass,
  Pencil,
  Sun,
  Heart,
  BookOpen,
  Camera,
  Users,
  Globe,
  Star,
  Plus,
  NotebookPen,
} from 'lucide-preact';
import { listPlans, savePlan, toggleMilestone } from '../data/plans';
import {
  allSchedules,
  entriesBetween,
  listHabits,
  listReviews,
  createEntry,
  updateEntry,
} from '../data/repo';
import { addDays, daysInYear, dayOfYear, weekday, formatDay } from '../domain/day';
import { dayFraction } from '../domain/scoring';
import { checkinFor, weekStartOf } from '../domain/review';
import { planYear } from '../domain/planYear';
import type { Entry } from '../domain/types';
import { useAddIntent } from '../ui/common/addIntent';
import { PillarSheet, type PillarTarget } from '../ui/focus/PillarSheet';
import { toPillars } from '../ui/focus/pillars';
import { MONTHS } from '../ui/atlas/atlasModel';
import { Sheet } from '../ui/common/Sheet';
import { showToast } from '../ui/common/Toast';
import { monthId, Page, useView, Switch } from './shared';
const symbols = [Heart, BookOpen, Camera, Users, Globe, Star];
function Calendar({ today }: { today: string }) {
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  const [filter, change] = useState('Habits');
  const data = useLiveQuery(
    async () => ({
      entries: year > +today.slice(0, 4) ? [] : await entriesBetween(year + '-01-01', year + '-12-31'),
      habits: await listHabits(true),
      rules: await allSchedules(),
    }),
    [today, year],
  );
  if (!data) return null;
  const { entries, habits, rules } = data;
  const tones = ['var(--surface-2)', '#425968', '#468e88', '#60bb9e', '#a2e0ac'];
  return (
    <>
      <div class="barHead sectionBar">
        <div class="monthChoice">
          <button aria-label="Previous year" disabled={year <= 1} onClick={() => setYear(year - 1)}>
            ‹
          </button>
          {year} in pixels
          <button aria-label="Next year" disabled={year >= planYear(today)} onClick={() => setYear(year + 1)}>
            ›
          </button>
        </div>
        <Switch tabs={['Habits', 'Mood', 'Memories']} value={filter} pick={change} />
      </div>
      <p class="helper">
        {filter === 'Habits'
          ? 'Brighter days mean more habits completed.'
          : filter === 'Mood'
            ? 'Brighter days indicate a higher mood check-in.'
            : 'Gold marks days with a memory.'}{' '}
        Select a day to open it.
      </p>
      <div class="yearTiles">
        {MONTHS.map((name, m) => {
          const key = monthId(m, year),
            first = key + '-01';
          return (
            <section key={name} class="panel monthTile">
              <a href={'#/month/' + key}>
                {name}
                <ArrowUpRight size={14} />
              </a>
              <div>
                {Array.from({ length: new Date(year, m + 1, 0).getDate() }, (_, i) => {
                  const day = addDays(first, i),
                    e = entries.filter((v) => v.day === day);
                  const fraction = day <= today ? dayFraction(day, habits, rules, e) : null;
                  const mood = checkinFor(e, day)?.mood;
                  const moment = e.some((v) => v.type === 'moment');
                  const bg =
                    filter === 'Mood'
                      ? mood
                        ? ['#c68185', '#b49a87', '#aed0b5', '#70c4ae', '#ffda8b'][mood - 1]
                        : tones[0]
                      : filter === 'Memories'
                        ? moment
                          ? 'var(--brand)'
                          : tones[0]
                        : tones[Math.ceil((fraction ?? 0) * 4)];
                  const hint =
                    formatDay(day, 'short') +
                    ' · ' +
                    (filter === 'Mood'
                      ? mood
                        ? 'Mood ' + mood
                        : 'No check-in'
                      : filter === 'Memories'
                        ? moment
                          ? 'Memory'
                          : 'No memory'
                        : fraction === null
                          ? 'No score'
                          : Math.round(fraction * 100) + '% complete');
                  return (
                    <a
                      key={day}
                      href={'#/day/' + day}
                      aria-label={hint}
                      title={hint}
                      aria-current={today === day ? 'date' : undefined}
                      style={{
                        background: bg,
                        gridColumn: i === 0 ? ((weekday(first) + 6) % 7) + 1 : undefined,
                      }}
                    />
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
function Reflection({
  period,
  start,
  label,
  record,
}: {
  period: string;
  start: string;
  label: string;
  record?: Entry;
}) {
  const answers = record?.extra.answers as { wentWell?: string; learned?: string; next?: string } | undefined;
  const saved = [answers?.wentWell ?? '', answers?.learned ?? '', answers?.next ?? ''];
  const [busy, setBusy] = useState(false);
  const [draft, write] = useState<string[] | null>(null);
  const prompts = ['What went well?', 'What did you learn?', 'What comes next?'];
  const values = draft ?? saved;
  return (
    <div class="panel reflect">
      <h2>
        <NotebookPen />
        {label}
      </h2>
      {prompts.map((p, i) => (
        <label class="field" key={p}>
          {p}
          <textarea
            rows={2}
            value={values[i] ?? ''}
            onInput={(e) => {
              const next = [...values];
              next[i] = e.currentTarget.value;
              write(next);
            }}
          />
        </label>
      ))}
      <button
        class="btn btn-primary"
        disabled={!draft || busy}
        onClick={async () => {
          if (busy) return;
          setBusy(true);
          try {
            const extra = {
              ...record?.extra,
              period: period.toLowerCase(),
              start,
              ...(period === 'Week' ? { weekStart: start } : {}),
              answers: { wentWell: values[0], learned: values[1], next: values[2] },
            };
            if (record) await updateEntry(record.id, { extra });
            else
              await createEntry({
                type: 'review',
                text: '',
                day: period === 'Week' ? addDays(start, 6) : start,
                extra,
              });
            write(null);
            showToast('Reflection saved');
          } finally {
            setBusy(false);
          }
        }}
      >
        Save reflection
      </button>
    </div>
  );
}
function Review({ today }: { today: string }) {
  const [period, change] = useState('Week');
  const year = today.slice(0, 4),
    month = Number(today.slice(5, 7)) - 1,
    q = Math.floor(month / 3);
  const starts: Record<string, string> = {
    Week: weekStartOf(today),
    Month: today.slice(0, 7) + '-01',
    Quarter: monthId(q * 3, +year) + '-01',
    Year: year + '-01-01',
  };
  const [old, choose] = useState('');
  const start = old || starts[period];
  const records = useLiveQuery(() => listReviews(), []);
  const matching = (records ?? [])
    .filter((e) => e.extra.period === period.toLowerCase())
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const getStart = (e: Entry) => String(e.extra.weekStart ?? e.extra.start ?? e.day);
  const record = matching.find((e) => getStart(e) === start);
  const history = [...new Set(matching.map(getStart))]
    .filter((d) => d < starts[period])
    .sort()
    .reverse();
  const m = +start.slice(5, 7) - 1,
    y = +start.slice(0, 4);
  const end = !old
    ? today
    : period === 'Week'
      ? addDays(start, 6)
      : new Date(Date.UTC(y, m + (period === 'Month' ? 1 : period === 'Quarter' ? 3 : 12), 0))
          .toISOString()
          .slice(0, 10);
  const label =
    period === 'Week'
      ? formatDay(start, 'short') + ' – ' + formatDay(end, 'short') + ' ' + end.slice(0, 4)
      : period === 'Month'
        ? MONTHS[m] + ' ' + y
        : period === 'Quarter'
          ? 'Q' + (Math.floor(m / 3) + 1) + ' · ' + y
          : String(y);
  const entries = useLiveQuery(() => entriesBetween(start, end), [start, end]) ?? [];
  const moments = entries.filter((e) => e.type === 'moment' || e.extra.dayLine === true).reverse();
  return (
    <>
      <div class="barHead sectionBar">
        <h2>Review</h2>
        <Switch
          value={period}
          pick={(v) => {
            choose('');
            change(v);
          }}
          tabs={['Week', 'Month', 'Quarter', 'Year']}
        />
      </div>
      <div class="split">
        <div class="column">
          {!!history.length && (
            <label class="field">
              Review history
              <select value={old} onChange={(e) => choose(e.currentTarget.value)}>
                <option value="">This {period.toLowerCase()}</option>
                {history.map((d) => (
                  <option value={d} key={d}>
                    {period} starting {d}
                  </option>
                ))}
              </select>
            </label>
          )}
          {records && (
            <Reflection key={period + start} period={period} label={label} start={start} record={record} />
          )}
        </div>
        <section class="panel highlight">
          <h2>
            <Sun />
            Highlights
          </h2>
          <div class="miniStats">
            <div>
              <small>Days with habits logged</small>
              <b>{new Set(entries.filter((e) => e.type === 'habit_check').map((e) => e.day)).size}</b>
            </div>
            <div>
              <small>Memories</small>
              <b>{entries.filter((e) => e.type === 'moment').length}</b>
            </div>
          </div>
          {moments.length === 0 && <p>Save a memory or a day line to see it here.</p>}
          {moments.slice(0, 6).map((e) => (
            <a class="reviewLine" key={e.id} href={'#/day/' + e.day}>
              <small>{formatDay(e.day, 'short')}</small>
              {e.text}
            </a>
          ))}
        </section>
      </div>
    </>
  );
}
export function Year({ today }: { today: string }) {
  const plans = useLiveQuery(() => listPlans('pillar'), []) ?? [],
    pillars = toPillars(plans);
  const { tab, control, pick } = useView(['Focus', 'Calendar', 'Review'], 'year-tab');
  const [id, select] = useState('');
  const [target, setTarget] = useState<PillarTarget>(null);
  const year = planYear(today);
  const intention = (useLiveQuery(() => listPlans('intention'), []) ?? [])
    .filter((p) => p.data.year === year)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const theme = intention?.title ?? '';
  const total = daysInYear(year);
  const [draft, write] = useState<string | null>(null);
  const active = pillars.find((p) => p.id === id) ?? pillars[0];
  function add() {
    pick('Focus');
    if (pillars.length < 6) setTarget({ mode: 'edit', id: null });
    else showToast('Six focus areas already. Edit an existing one to make room.');
  }
  useAddIntent('pillar', add);
  const Symbol = symbols[pillars.indexOf(active)] ?? Star;
  return (
    <Page
      title={String(year)}
      subtitle={
        year > +today.slice(0, 4)
          ? 'Plan the year ahead'
          : 'Day ' + dayOfYear(today) + ' of ' + total + ' · ' + (total - dayOfYear(today)) + ' days left'
      }
      tools={control}
    >
      {tab === 'Focus' ? (
        <>
          {year === 2027 && (
            <a class="previewLink" href="#/preview/2027-01-01">
              Preview Today in 2027 →
            </a>
          )}
          <div class="split yearFocus">
            <div class="cosmos panel">
              <div class="barHead">
                <h2>
                  <Compass />
                  Focus Map
                </h2>
                {pillars.length < 6 && (
                  <button class="textBtn" onClick={add}>
                    <Plus size={16} />
                    Pillar
                  </button>
                )}
              </div>
              <div class="sky">
                <svg viewBox="0 0 400 400" aria-hidden="true">
                  {Array.from({ length: 150 }, (_, i) => (
                    <circle
                      key={i}
                      cx={200 + 196 * Math.sin(i * i * 12)}
                      cy={200 + 195 * Math.cos(i * 7)}
                      r={0.3 + (i % 7) * 0.11}
                      fill="#ffefd3"
                      opacity=".7"
                    />
                  ))}
                  {[70, 101, 141, 173].map((n) => (
                    <circle
                      key={n}
                      cx="200"
                      cy="200"
                      r={n}
                      stroke="#cad8ff"
                      stroke-opacity=".2"
                      stroke-dasharray={n === 141 ? 'none' : '2 4'}
                      fill="none"
                    />
                  ))}
                  {pillars.map((p, i) => (
                    <line
                      key={p.id}
                      x1="200"
                      y1="200"
                      x2={200 + 141 * Math.sin((i * 2 * Math.PI) / pillars.length)}
                      y2={200 - 141 * Math.cos((i * 2 * Math.PI) / pillars.length)}
                      stroke={p === active ? '#efca84' : '#72839d'}
                      stroke-width={p === active ? 1.7 : 0.65}
                    />
                  ))}
                </svg>
                <div class="core">
                  <span>{year}</span>
                  <small>{pillars.length} pillars</small>
                </div>
                {pillars.map((p, i) => {
                  const Glyph = symbols[i % 6],
                    angle = (i * 2 * Math.PI) / pillars.length;
                  return (
                    <button
                      key={p.id}
                      class={'planet tone' + i}
                      aria-pressed={active === p}
                      style={{
                        left: 50 + 35.25 * Math.sin(angle) + '%',
                        top: 50 - 35.25 * Math.cos(angle) + '%',
                      }}
                      onClick={() => {
                        select(p.id);
                        if (innerWidth <= 850)
                          requestAnimationFrame(() =>
                            document
                              .querySelector('.studio .pillarDetails')
                              ?.scrollIntoView({ block: 'center' }),
                          );
                      }}
                    >
                      <i>
                        <Glyph />
                      </i>
                      <span>{p.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div class="column">
              <button class="panel motto" onClick={() => write(theme)}>
                <small>
                  Theme for the year <Pencil size={15} />
                </small>
                <strong>{theme || 'Set your intention'}</strong>
              </button>
              {active && (
                <div class={'panel pillarDetails tone' + pillars.indexOf(active)}>
                  <div class="barHead">
                    <h2>
                      <Symbol />
                      {active.title}
                    </h2>
                    <button class="textBtn" onClick={() => setTarget({ mode: 'edit', id: active.id })}>
                      Edit
                    </button>
                  </div>
                  <p>{active.subtitle}</p>
                  <div class="railLine">
                    <i style={{ width: (100 * active.done) / (active.milestones.length || 1) + '%' }} />
                  </div>
                  <small>
                    {active.done} of {active.milestones.length} milestones
                  </small>
                  {active.milestones.map((m) => (
                    <button
                      key={m.id}
                      class="obligation"
                      aria-pressed={m.done}
                      onClick={() => void toggleMilestone(active.id, m.id)}
                    >
                      <span class="tick">{m.done && <Check size={15} />}</span>
                      {m.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <Sheet open={draft !== null} title="Theme for the year" onClose={() => write(null)}>
            <form
              class="habit-form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (draft?.trim()) {
                  await savePlan({
                    id: intention?.id,
                    kind: 'intention',
                    title: draft.trim(),
                    data: { year },
                  });
                  write(null);
                }
              }}
            >
              <label class="field">
                Your intention
                <input
                  type="text"
                  required
                  value={draft ?? ''}
                  maxLength={100}
                  onInput={(e) => write(e.currentTarget.value)}
                />
              </label>
              <button class="btn btn-primary">Save</button>
            </form>
          </Sheet>
          <PillarSheet target={target} pillars={pillars} onTarget={setTarget} />
        </>
      ) : tab === 'Calendar' ? (
        <Calendar today={today} />
      ) : (
        <Review today={today} />
      )}
    </Page>
  );
}
