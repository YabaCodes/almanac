// The handover: closing one year and opening the next.
//
// A year ends on December 31 and the next can be started from January 1.
// Starting it does three things. The finished year is put away as it ended,
// to be read but never changed. The new year takes what continues: the plan
// as it stands, the goals chosen to carry over, the tasks still open, the
// trips not yet taken, and every amount of money exactly where it was. And
// everything recorded day by day starts empty.
//
// Training is not part of any one year. Exercises, programs, sessions and
// body measurements are one continuous history, so they stay with the
// account, and a finished year reads them from there.
import {
  balances,
  pending,
  sum,
  shift,
  value,
  yearOf,
  daysInYear,
  pinnedTrips,
} from "./domain.js";
import { planOf, living, essentialsOn } from "./plan.js";

export const SHARED = ["ex", "programs", "program", "sessions", "measures"];
// Kept with the account, not with a year: the saved revision and whatever
// is running right now.
const LIVE = ["rev", "active", "timer"];

const first = (y) => y + "-01-01",
  last = (y) => y + "-12-31";
// A year can be handed over once its last day has passed.
export const yearOver = (s, today) => today > last(yearOf(s));

// A finished year as the screens read it: its own records, with the
// account's training history.
export function pastState(s, y) {
  const out = { ...s.past[y], active: null, timer: null };
  for (const k of SHARED) if (!(k in out)) out[k] = s[k];
  return out;
}

const claimed = (r) => ["Reimbursable", "Deposit"].includes(r.fund);
// Where the money stands at the end of the year: every balance, and every
// amount still owed in either direction.
export function closing(s) {
  const b = balances(s);
  return {
    accounts: b.a,
    cash: b.cash,
    free: b.free,
    net: b.net,
    tithe: b.tithe,
    saving: b.saving,
    kept: b.kept,
    reserve: b.reserve,
    held: b.held,
    unpaid: b.unpaid,
    buckets: b.buckets,
    claim: b.claim,
    // Next January's salary, already received: in the accounts above, and
    // the next year's to count.
    ahead: b.ahead,
    aheadIn: b.aheadIn,
    aheadRows: s.rows.filter(
      (r) => r.type === "income" && r.period > last(yearOf(s)).slice(0, 7),
    ),
    claims: [
      ...(s.opening?.claims || []),
      ...s.rows
        .filter((r) => r.type === "expense" && claimed(r))
        .map((r) => ({
          id: r.id,
          title: r.detail || r.note || r.fund,
          fund: r.fund,
          date: r.date,
          amount: r.amount,
        })),
    ]
      .map((c) => ({ ...c, amount: pending(s, c.id) }))
      .filter((c) => c.amount > 0),
  };
}

// The year in a few numbers, for looking back before moving on.
export function yearSummary(s, plan, today) {
  const y = yearOf(s),
    end = today < last(y) ? today : last(y),
    days = [];
  for (let d = first(y); d <= end; d = shift(d, 1)) days.push(d);
  const scored = days.filter((d) => essentialsOn(plan, d).length),
    kept = scored.filter((d) =>
      essentialsOn(plan, d).every((k) => value(s, d, k)),
    ).length,
    b = balances(s),
    inYear = (d) => d >= first(y) && d <= last(y);
  return {
    year: y,
    days: scored.length,
    kept,
    length: daysInYear(y),
    sessions: s.sessions.filter((t) => t.finished && inYear(t.date)).length,
    saved: b.saving,
    target: s.prefs.target || 0,
    given: sum(
      s.rows.filter((r) => r.type === "tithe"),
      (r) => r.amount,
    ),
    tithe: b.tithe,
    tasks: s.tasks.filter((t) => t.done && !t.meal).length,
    visited: s.trips.filter((t) => t.visited).length,
  };
}

// What starting the next year would carry and leave, before anything is
// changed. `goals` are the goal keys to carry; all of them by default.
export function handoverPlan(s, bundle, goals) {
  const y = yearOf(s),
    plan = planOf(s, bundle),
    day = first(y + 1),
    keep = new Set((goals ?? plan.goals.map((g) => g.key)).map(String)),
    left = new Set(
      plan.goals.filter((g) => !keep.has(String(g.key))).map((g) => g.id),
    ),
    done = s.milestones || {};
  return {
    year: y,
    next: y + 1,
    keep,
    habits: plan.habits.filter((h) => living(h, day)),
    retired: plan.habits.filter((h) => !living(h, day)),
    goals: plan.goals.filter((g) => keep.has(String(g.key))),
    left: plan.goals.filter((g) => !keep.has(String(g.key))),
    tasks: s.tasks.filter((t) => !t.done && !left.has(t.goal)),
    trips: s.trips.filter((t) => !t.visited && !(t.end && t.end <= last(y))),
    milestones: sum(
      plan.pillars,
      (p) => p.milestones.filter((m) => !done[m.id]).length,
    ),
    closing: closing(s),
  };
}

const amount = (v, what, max = 1e10) => {
  const n = Number(v === "" || v == null ? 0 : v);
  if (!Number.isSafeInteger(n) || n < 0 || n > max)
    throw Error("Enter " + what + " as a whole amount of zero or more.");
  return n;
};

// Start the next year. `choice` holds what only the person can decide:
//   goals    the goal keys to carry over (default: all)
//   count    how much of the savings set aside so far counts toward the new
//            year's goal (default: none; it stays set aside either way)
//   salary, target, special   the new year's expected salary, savings goal
//            and planned annual commitments, where they change
export function startYear(x, bundle, choice = {}, today) {
  const y = yearOf(x);
  if (today && !yearOver(x, today))
    throw Error(y + 1 + " can be started from January 1.");
  const h = handoverPlan(x, bundle, choice.goals),
    c = h.closing,
    ny = h.next,
    day = first(ny),
    count = amount(choice.count, "the savings to count");
  if (count > c.saving)
    throw Error("Only savings already set aside can count toward the goal.");

  // 1. The finished year, as it ended. Its plan is written out in full, so
  // it reads the same whatever changes later.
  const snap = {};
  for (const k of Object.keys(x))
    if (k !== "past" && !SHARED.includes(k) && !LIVE.includes(k))
      snap[k] = structuredClone(x[k]);
  snap.year = y;
  snap.plan = structuredClone(planOf(x, bundle));

  // 2. The plan continues without what was retired, and with a clean
  // record: nothing in the new year happened under earlier settings.
  const plan = structuredClone(snap.plan),
    done = x.milestones || {};
  plan.habits = plan.habits
    .filter((v) => living(v, day))
    .map(({ was, from, until, gaps, ...rest }) => rest);
  const ids = new Set(plan.habits.map((v) => v.id));
  for (const b of plan.rhythm) if (b.habit && !ids.has(b.habit)) b.habit = null;
  for (const p of plan.pillars)
    p.milestones = p.milestones.filter((m) => !done[m.id]);
  const left = new Set(h.left.map((g) => g.id));
  plan.goals = plan.goals.filter((g) => h.keep.has(String(g.key)));
  for (const g of plan.goals) if (g.habit && !ids.has(g.habit)) g.habit = null;
  x.plan = plan;
  x.goals = Object.fromEntries(
    Object.entries(x.goals || {}).filter(([k]) => h.keep.has(String(k))),
  );
  x.focus = (x.focus || []).filter((k) => h.keep.has(String(k)));
  x.milestones = {};
  // A goal carried over starts its count, and its achieved mark, afresh.
  x.tally = {};
  // A goal left behind keeps its open next actions with it.
  x.tasks = x.tasks.filter((t) => !t.done && !left.has(t.goal));
  // Each trip keeps its place on the map whichever others stay behind.
  x.trips.forEach((t, j) => {
    if (t.pin === undefined) t.pin = j < pinnedTrips ? j : false;
  });
  x.trips = x.trips.filter((t) => !t.visited && !(t.end && t.end <= last(y)));

  // 3. The money, exactly where it was. Savings stay set aside; only the
  // part chosen counts toward the new goal.
  // A salary already received for the new January is not part of what the
  // year starts with: it arrives as January's first entry, on its first day.
  for (const a of x.accounts)
    a.value = c.accounts[a.id] - (c.aheadIn[a.id] || 0);
  x.openTithe = c.tithe;
  x.openSaved = count;
  x.opening = {
    kept: c.kept + c.saving - count,
    unpaid: c.unpaid,
    reserve: c.reserve,
    held: c.held,
    buckets: { ...c.buckets },
    claims: c.claims,
  };
  x.rows = c.aheadRows.map(({ period, ...r }) => ({
    ...structuredClone(r),
    date: day,
    received: r.date,
    carried: true,
  }));
  x.closed = {};
  x.budgets = {};
  x.events = [];
  x.bonus = Object.fromEntries(
    Object.entries(x.bonus || {}).map(([k, v]) => [ny + k.slice(4), v]),
  );
  if (choice.salary != null)
    x.prefs.salary = amount(choice.salary, "the salary");
  if (choice.target != null)
    x.prefs.target = amount(choice.target, "the savings goal");
  for (const [k, v] of Object.entries(choice.special || {}))
    (x.prefs.special ??= {})[k] = amount(v, "each annual commitment");

  // 4. The daily record starts empty.
  x.checks = {};
  x.exceptions = {};
  delete x.daysOff;
  x.year = ny;
  x.past = { ...(x.past || {}), [y]: snap };
  // A short list of things worth a look in a new year, ticked off as seen.
  x.setup = { year: ny, seen: [] };
  return x;
}

// Going back is possible while the new year holds nothing of its own: no
// money entry and no day recorded. Changes made to the new plan are lost.
export const canUndo = (s) =>
  !!s.past?.[yearOf(s) - 1] &&
  // A year stored on its own, and not on this device, cannot be reopened.
  !s.past[yearOf(s) - 1].archived &&
  // A salary brought over from last December is not something recorded here.
  s.rows.every((r) => r.carried) &&
  Object.keys(s.checks || {}).length === 0 &&
  Object.values(s.tally || {}).every((t) => !t.log?.length && !t.done);
export function undoYear(x) {
  const y = yearOf(x) - 1;
  if (!canUndo(x))
    throw Error(
      "Going back is only possible before anything is recorded in " +
        (y + 1) +
        ".",
    );
  const snap = structuredClone(x.past[y]),
    past = { ...x.past };
  delete past[y];
  // Training and whatever is running now stay as they are.
  for (const k of [...SHARED, ...LIVE]) delete snap[k];
  for (const k of Object.keys(x))
    if (!SHARED.includes(k) && !LIVE.includes(k)) delete x[k];
  Object.assign(x, snap);
  x.year = y;
  if (Object.keys(past).length) x.past = past;
  return x;
}
