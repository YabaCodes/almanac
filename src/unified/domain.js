import {
  shares,
  utility,
  schedule,
  annual,
  events,
  planned,
  predicted,
  spendingKey,
} from "./groups.js";

import {
  buildBudgetPlan,
  aggregateExpenses,
  budgetSummary,
  calculateSweep,
} from "./wealth/calc.js";
import { flexPace } from "./wealth/pacing.js";
import { countries } from "./countries.js";
export const id = () => crypto.randomUUID(),
  sum = (ar, f = (x) => x) => ar.reduce((s, x) => s + f(x), 0),
  pad = (n) => ("0" + n).slice(-2);
export const iso = (d) =>
    [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-"),
  asDate = (s) => new Date(s + "T12:00:00"),
  dayname = (d) => asDate(d).getDay(),
  shift = (d, n) => {
    let t = asDate(d);
    t.setDate(t.getDate() + n);
    return iso(t);
  },
  monday = (d) => shift(d, -((dayname(d) + 6) % 7)),
  month = (d) => d.slice(0, 7);
export const ordinal = (d) =>
  Math.round(
    (Date.parse(d) - Date.parse(d.slice(0, 4) + "-01-01")) / 86400000,
  ) + 1;
// The plan covers one calendar year: the one the account is on, or a
// finished one being looked at. The weeks before it are a run-in: the app
// shows the real day and takes daily entries (habits, water, tasks,
// training) from LEAD on, while everything in Money keeps to the year's
// budget, so a run-in day maps to the first budget day.
//
// One year is in force at a time. The screens set it from the account before
// anything is worked out, and every range and month below follows it.
export const FIRST_YEAR = 2027;
export let YEAR = FIRST_YEAR,
  START = "2027-01-01",
  END = "2027-12-31",
  LEAD = "2026-12-01";
// `lead` is whether the year has a run-in. Only an account's first year
// does: a later year follows straight on from the one before it, whose
// December is its own.
export function setYear(y, lead = true) {
  YEAR = y;
  START = y + "-01-01";
  END = y + "-12-31";
  LEAD = lead ? y - 1 + "-12-01" : START;
  return y;
}
export const runIn = (s, y = yearOf(s)) =>
  !Object.keys(s?.past || {}).some((k) => +k < y);
// Put a year of an account in force: the one it is on, or a finished one.
export const enterYear = (s, y = yearOf(s)) => setYear(y, runIn(s, y));
// The year in force, as something to return to after a check made under
// another one.
export function holdYear() {
  const y = YEAR,
    lead = LEAD !== START;
  return () => setYear(y, lead);
}
// The year an account is on. One saved before years were recorded is on the
// first.
export const yearOf = (s) =>
  Number.isInteger(s?.year) && s.year >= FIRST_YEAR && s.year < 2200
    ? s.year
    : FIRST_YEAR;
// The finished years an account still holds, newest first.
export const pastYears = (s) =>
  Object.keys(s?.past || {})
    .map(Number)
    .filter(
      (y) =>
        Number.isInteger(y) &&
        y < yearOf(s) &&
        // A year stored on its own leaves a marker until it is on the device.
        (s.past[y]?.version === s.version || s.past[y]?.archived === true),
    )
    .sort((a, b) => b - a);
export const daysInYear = (y = YEAR) =>
  new Date(y, 1, 29).getMonth() === 1 ? 366 : 365;
// The day to open a year on: today while the year is running, otherwise the
// nearer end of it.
export const homeDay = (y, today, lead = true) =>
  today < (lead ? y - 1 + "-12-01" : y + "-01-01")
    ? y + "-01-01"
    : today > y + "-12-31"
      ? y + "-12-31"
      : today;
// The month of the year in force, by number. Month 0 is "before January":
// no entry falls in it, so balances up to it are the opening ones.
const mid = (j) => monthId(YEAR, j);
export const inRange = (d) => !!d && d >= LEAD && d <= END,
  fy = (d) => (d < START ? START : d);
export const realday = () => {
  let t = new Date();
  if (t.getHours() < 4) t.setDate(t.getDate() - 1);
  return iso(t);
};
export const actual = () => iso(new Date()),
  stamp = (d, opts = { month: "short", day: "numeric" }) =>
    asDate(d).toLocaleDateString("en-US", opts);
export function categories(s, period) {
  if (s.closed[period]?.categories) return s.closed[period].categories;
  let amounts = s.budgets[period] || {};
  return s.cats.map((c) => ({
    ...c,
    defaultAmount: amounts[c.id] ?? schedule(s, c, period),
  }));
}
export const monthId = (y, j) => y + "-" + pad(j);
// Pay day. A salary that arrives in the closing days of a month is the next
// month's salary: it pays for the month ahead, not the one ending. Such an
// entry keeps the day it arrived and names the month it is for in `period`.
// The cash is in the account from the day it arrived, so a month still
// closes on what the bank shows; everything else about it (the month's plan,
// the tithe, the savings set aside) belongs to the month it is for.
export const PAY_WINDOW = 7;
// The month an entry is budgeted in.
export const budgetMonth = (r) =>
  (r.type === "income" && r.period) || month(r.date);
// The month a salary received on this day is for.
export function salaryMonth(d) {
  const y = +d.slice(0, 4),
    j = +d.slice(5, 7),
    last = new Date(y, j, 0).getDate();
  if (+d.slice(8, 10) <= last - PAY_WINDOW) return month(d);
  return j === 12 ? monthId(y + 1, 1) : monthId(y, j + 1);
}
// The salary to ask for on a day: the next month's in the closing days of a
// month, this month's otherwise, and none once it is recorded or the day's
// month is closed.
export function salaryDue(s, d) {
  const p = salaryMonth(d);
  if (
    Object.keys(s.closed || {}).some((k) => k >= month(d)) ||
    s.rows.some(
      (r) => r.type === "income" && r.cat === "Salary" && budgetMonth(r) === p,
    )
  )
    return null;
  return p;
}
export const monthName = (p, opts = { month: "long" }) =>
  stamp(p + "-01", opts);
export const earnType = (t) =>
  ["Salary", "Bonus", "Other earned income"].includes(t);
// What a year starts with besides its account balances, carried over from
// the year before: money already spoken for, and what is still owed either
// way. An account in its first year has none of it.
//   kept    savings from earlier years: set aside, but not part of this
//           year's savings goal
//   unpaid  owed on the card on January 1
//   claims  reimbursements and deposits still to come back
export const openingOf = (s) => s.opening || {};
export const carriedClaims = (s) => openingOf(s).claims || [];
export function balances(s, until = "9999-12") {
  const o = openingOf(s);
  let a = Object.fromEntries(s.accounts.map((x) => [x.id, x.value])),
    tithe = s.openTithe || 0,
    reserve = o.reserve || 0,
    saving = s.openSaved || 0,
    kept = o.kept || 0,
    held = o.held || 0,
    unpaid = o.unpaid || 0,
    claim = sum(carriedClaims(s), (c) => c.amount),
    buckets = { travel: 0, equipment: 0, ...(o.buckets || {}) },
    // Salary already received for a month after `until`: in the account, and
    // not yet anyone's to spend, give or save. One received in December for
    // next January stays ahead to the end of the year it arrived in.
    ahead = 0,
    aheadTithe = 0,
    aheadIn = {};
  const through = until > month(END) ? month(END) : until;
  for (let r of s.rows.filter((r) => month(r.date) <= until)) {
    let v = r.amount,
      from = r.from;
    if (r.type === "income") {
      a[from] += v;
      if (r.period && r.period > through) {
        ahead += v;
        aheadTithe += r.tithe || 0;
        aheadIn[from] = (aheadIn[from] || 0) + v;
        continue;
      }
      tithe += r.tithe || 0;
      saving += r.save || 0;
      reserve += r.reserve || 0;
    }
    if (r.type === "expense") {
      if (r.fund === "Company") continue;
      if (from === "card") unpaid += v;
      else a[from] -= v;
      if (["Reimbursable", "Deposit"].includes(r.fund)) claim += v;
      if (r.fund === "Personal" || !r.fund) {
        if (r.legacyReserve) reserve -= r.legacyReserve;
        if (r.bucket) buckets[r.bucket] = (buckets[r.bucket] || 0) - v;
      }
    }
    if (r.type === "transfer") {
      a[from] -= v;
      if (r.to === "card") unpaid -= v;
      else a[r.to] += v;
    }
    if (r.type === "tithe") {
      a[from] -= v;
      tithe -= v;
    }
    if (r.type === "adjust") a[from] += v;
    if (r.type === "recover") {
      claim -= v;
      a[from] += v;
    }
    if (r.type === "allocate") {
      if (r.to === "reserve") reserve += v;
      else if (r.to === "saving") saving += v;
      else buckets[r.to] = (buckets[r.to] || 0) + v;
    }
    if (r.type === "hold") held += v;
  }
  let cash = sum(Object.values(a)),
    free =
      cash -
      unpaid -
      reserve -
      tithe -
      saving -
      kept -
      sum(Object.values(buckets)) -
      held -
      ahead;
  return {
    a,
    cash,
    free,
    unpaid,
    tithe,
    reserve,
    saving,
    kept,
    held,
    claim,
    buckets,
    ahead,
    aheadIn,
    net: cash - unpaid + claim + s.asset - tithe - aheadTithe,
  };
}
export const expBudget = (r) =>
  r.type === "expense" && (!r.fund || r.fund === "Personal") && !r.bucket;
// The starting position on the first day of the plan: what each account
// holds, and how much of that is already spoken for, as annual savings and
// as tithe not yet given. Both are part of the account balances, not money
// on top of them. Closing a month fixes the balances that follow from these,
// so they are locked from then on.
export function setOpening(x, { values, saved, tithe, kept }) {
  if (Object.keys(x.closed).length)
    throw Error("Opening amounts are locked after closing a month.");
  const whole = (v) => {
    const n = Number(v === "" || v == null ? 0 : v);
    if (!Number.isSafeInteger(n) || n < 0 || n > 1e10)
      throw Error("Enter whole amounts of zero or more.");
    return n;
  };
  // An account can be carried over overdrawn. It may stay as it is, but a
  // changed amount follows the rule.
  const next = Object.fromEntries(
    x.accounts.map((a) => [
      a.id,
      Number(values[a.id] ?? a.value) === a.value
        ? a.value
        : whole(values[a.id]),
    ]),
  );
  saved = whole(saved);
  tithe = whole(tithe);
  kept = whole(kept ?? openingOf(x).kept);
  if ("saving" in next && saved > next.saving)
    throw Error("Reserved savings cannot exceed opening cash.");
  if (saved + tithe + kept > sum(Object.values(next)))
    throw Error(
      "Savings and held tithe together cannot exceed your starting balances.",
    );
  for (const a of x.accounts) a.value = next[a.id];
  x.openSaved = saved;
  x.openTithe = tithe;
  if (kept || x.opening) x.opening = { ...openingOf(x), kept };
}
export function calc(s, d) {
  let p = month(d),
    // A salary is one of the month's entries in the month it is for.
    rows = s.rows.filter((r) => budgetMonth(r) === p),
    inc = rows.filter((r) => r.type === "income");
  let earned = sum(inc, (r) => (earnType(r.cat) ? r.amount : 0)),
    paid = sum(inc, (r) => r.tithe || 0),
    salary = sum(inc, (r) => (r.cat === "Salary" ? r.amount : 0));
  let cats = categories(s, p),
    plan =
      s.closed[p]?.plan ||
      // Once the month's salary is recorded, the plan is built on that exact
      // amount. Until then it runs on the expected salary from Preferences,
      // the same rule the savings forecast follows.
      buildBudgetPlan({
        income: salary || s.prefs.salary,
        categories: cats,
        settings: s.prefs,
      });
  let booked = rows.filter(expBudget).flatMap((r) => [
    ...(r.split
      ? [
          {
            categoryId: shares[r.split.cat] || r.split.cat,
            amount: r.split.amount,
            budgetPeriodId: p,
          },
        ]
      : []),
    {
      categoryId: spendingKey(s, r),
      amount: r.amount - (r.split?.amount || 0),
      budgetPeriodId: p,
    },
  ]);
  let totals = aggregateExpenses(booked, p),
    lines = budgetSummary({ planLines: plan.lines, expenseTotals: totals });
  // A salary can round to a fractional tithe in the original calculator.
  const rounding = Math.round(plan.tithe) - plan.tithe;
  if (rounding) {
    plan.tithe += rounding;
    // Keep both totals in whole NT$. Subtracting the fractional adjustment
    // from an already-subtracted salary can leave a tiny negative balance.
    plan.assignedBeforeWealth = Math.round(
      plan.assignedBeforeWealth + rounding,
    );
    plan.immediateWealth = plan.salary - plan.assignedBeforeWealth;
  }
  let pace = flexPace({ id: p }, plan, totals, d);
  // For drawing only: the month's flexible spending by day, from the same
  // bookings as the totals above, so it adds up to pace.capsSpent.
  const capIds = new Set(
      plan.lines.filter((x) => x.ruleType === "cap").map((x) => x.id),
    ),
    flexDays = {},
    // The same bookings by budget line and day, for one line's own day.
    lineDays = {};
  for (const r of rows.filter(expBudget))
    for (const [k, v] of [
      [r.split && (shares[r.split.cat] || r.split.cat), r.split?.amount || 0],
      [spendingKey(s, r), r.amount - (r.split?.amount || 0)],
    ]) {
      if (!k || !v) continue;
      (lineDays[k] ??= {})[r.date] = (lineDays[k][r.date] || 0) + v;
      if (capIds.has(k)) flexDays[r.date] = (flexDays[r.date] || 0) + v;
    }
  let remaining = plan.caps - pace.capsSpent,
    days = pace.ctx.days - Number(d.slice(-2)) + 1;
  let sweep = calculateSweep({
    budgetLines: plan.lines,
    expenseTotals: totals,
    includeFixedBills: true,
  });
  let bal = balances(s, p),
    fixedDue = sum(
      lines.filter((x) => x.ruleType === "fixed"),
      (x) => Math.max(0, x.remaining),
    );
  let actualSaved =
    sum(inc, (r) => r.save || 0) +
    sum(
      rows.filter((r) => r.type === "allocate" && r.to === "saving"),
      (r) => r.amount,
    );
  return {
    p,
    days,
    plan,
    cats,
    earned,
    paid,
    salary,
    rows,
    lines,
    pace,
    flexDays,
    lineDays,
    sweep,
    remaining,
    actualSaved,
    bal,
    fixedDue,
    totals,
    daily: Math.floor(Math.max(0, remaining) / days),
  };
}
export function annualSpent(s, k, p = mid(12)) {
  return sum(
    s.rows.filter((r) => month(r.date) <= p && expBudget(r)),
    (r) =>
      (spendingKey(s, r) === k ? r.amount - (r.split?.amount || 0) : 0) +
      ((shares[r.split?.cat] || r.split?.cat) === k ? r.split?.amount || 0 : 0),
  );
}
export function annualBudget(s, k) {
  if (k in events) return planned(s, k);
  return sum(
    Array.from({ length: 12 }, (_, i) => mid(i + 1)),
    (p) =>
      categories(s, p).find((c) => c.id === k && c.active)?.defaultAmount || 0,
  );
}
// A budget line judged over the whole year: trips and one-off events with a
// planned total, and purchases that accrue a twelfth each month.
export const yearly = (c) => c.id in events || c.id in annual;
// How far a line is past its limit, or 0. A yearly line is measured against
// its yearly budget, so one large purchase is not an overrun in its month. A
// line that draws on another's budget has no limit of its own.
export function lineOver(s, m, c) {
  if (yearly(c)) {
    let limit = annualBudget(s, c.id);
    return limit > 0 ? Math.max(0, annualSpent(s, c.id, m.p) - limit) : 0;
  }
  if (c.id in shares || !["cap", "fixed"].includes(c.ruleType)) return 0;
  let over = (c.actual || 0) - (c.budgetAmount || 0);
  return c.budgetAmount > 0 && over > 0.5 ? over : 0;
}
// A category group at a glance. Monthly lines are set against the month's
// plan; yearly lines are totalled apart, so they cannot make the month read
// as overspent.
export function groupSummary(s, m, lines) {
  const spent = (l) => (l.ruleType === "percentage" ? m.paid : l.actual || 0),
    monthly = lines.filter((l) => !yearly(l));
  return {
    paid: sum(monthly, spent),
    limit: sum(monthly, (l) => l.budgetAmount || 0),
    extra: sum(lines.filter(yearly), spent),
    over: sum(lines, (l) => lineOver(s, m, l)),
    items: lines.filter((l) => lineOver(s, m, l) > 0).length,
  };
}
// One flexible budget line's day. Today's allowance is what the line had left
// this morning, spread over the days left in the month, today included; what
// is spent today comes off that allowance alone, so one expense shows at its
// full size. Nothing when the line has no monthly limit.
export function lineToday(s, d, id) {
  const m = calc(s, d),
    l = m.lines.find((x) => x.id === id);
  if (!l || l.ruleType !== "cap" || !(l.budgetAmount > 0)) return null;
  const today = m.lineDays[id]?.[d] || 0,
    spent = l.actual || 0,
    allowance = Math.floor(
      Math.max(0, l.budgetAmount - (spent - today)) / m.days,
    );
  return {
    name: l.name,
    allowance,
    today,
    left: allowance - today,
    monthLeft: Math.round(l.budgetAmount - spent),
    share: Math.min(100, Math.round((spent / l.budgetAmount) * 100)),
  };
}
// What is left for an expense's category once it is saved, as the words for
// the confirmation: "Food · NT$3,570 left". Empty when it has no limit.
export function leftAfter(s, when, cat) {
  let m = calc(s, when),
    key = cat in events ? cat : shares[cat] || cat,
    c = m.lines.find((l) => l.id === key);
  if (!c) return "";
  let left;
  if (yearly(c)) {
    let limit = annualBudget(s, c.id);
    if (!(limit > 0)) return "";
    left = limit - annualSpent(s, c.id, m.p);
  } else if (c.budgetAmount > 0 && ["cap", "fixed"].includes(c.ruleType))
    left = c.budgetAmount - (c.actual || 0);
  else return "";
  const n = Math.abs(Math.round(left)).toLocaleString("en-US");
  return (
    c.name +
    " · NT$" +
    n +
    (left < 0 ? " over" : " left") +
    (yearly(c) ? " this year" : "")
  );
}
// Keep accrued amounts for occasional purchases available at close.
function accrued(s, p, current = true) {
  return sum(Object.keys(annual), (k) =>
    Math.max(
      0,
      sum(
        Array.from({ length: +p.slice(5) }, (_, i) => mid(i + 1)),
        (key) =>
          (current && key === p) ||
          s.rows.some(
            (r) =>
              budgetMonth(r) === key && r.type === "income" && earnType(r.cat),
          )
            ? categories(s, key).find((c) => c.id === k && c.active)
                ?.defaultAmount || 0
            : 0,
      ) - annualSpent(s, k, p),
    ),
  );
}
const unplanned = (m) =>
  sum(
    m.lines.filter((x) => x.ruleType === "expense_only"),
    (x) => x.actual,
  );
const plannedCosts = (m) =>
  sum(
    m.lines.filter((x) =>
      ["cap", "fixed", "buffer", "sinking_contribution"].includes(x.ruleType),
    ),
    (x) => Math.max(x.budgetAmount, x.actual),
  );
// Only real receipts can fund a recommendation. A later deposit can complete a partial pay.
export function suggest(s, d, cat, amount) {
  if (!earnType(cat)) return 0;
  const m = calc(s, d),
    net = amount - Math.round(amount / 10);
  const required =
    m.fixedDue +
    sum(
      m.lines.filter((x) => x.ruleType === "cap" && !(x.id in annual)),
      (x) => Math.max(0, x.remaining),
    ) +
    accrued(s, m.p) +
    m.plan.buffer +
    m.plan.sinking;
  const expenses =
    unplanned(m) -
    sum(
      m.lines.filter((l) => l.id in events),
      (l) => l.actual,
    );
  const funded =
    m.earned - m.paid + net - m.actualSaved - plannedCosts(m) - expenses;
  // A bonus is a funding source for annual commitments. Keep that money liquid.
  const committed = sum(Object.keys(events), (k) =>
    Math.max(0, predicted(s, k) - annualSpent(s, k, m.p)),
  );
  const bonus =
    sum(
      s.rows.filter(
        (r) => month(r.date) <= m.p && r.type === "income" && r.cat === "Bonus",
      ),
      (r) => r.amount - r.tithe,
    ) + (cat === "Bonus" ? net : 0);
  const bonusMonth =
    sum(
      m.rows.filter((r) => r.type === "income" && r.cat === "Bonus"),
      (r) => r.amount - r.tithe,
    ) + (cat === "Bonus" ? net : 0);
  const used = sum(Object.keys(events), (k) => annualSpent(s, k, m.p));
  const hold = Math.min(committed, Math.max(0, bonus - used));
  return Math.floor(
    Math.max(
      0,
      Math.min(
        net,
        funded - Math.min(hold, bonusMonth),
        m.bal.free + net - required - hold,
      ),
    ),
  );
}
export function surplus(s, d, diff = 0) {
  const m = calc(s, d),
    prior = balances(s, mid(+m.p.slice(5) - 1));
  const bonus = sum(
    m.rows.filter((r) => r.type === "income" && r.cat === "Bonus"),
    (r) => r.amount - r.tithe,
  );
  const committed = sum(Object.keys(events), (k) =>
    Math.max(0, predicted(s, k) - annualSpent(s, k, m.p)),
  );
  const carry = accrued(s, m.p) - accrued(s, mid(+m.p.slice(5) - 1), false);
  return Math.max(
    0,
    Math.floor(
      m.bal.free +
        diff -
        Math.max(0, prior.free) -
        m.fixedDue -
        Math.max(0, carry) -
        Math.min(bonus, committed),
    ),
  );
}
export function outlook(s, d, extra = 0) {
  const p = month(d),
    start = +p.slice(5),
    base = balances(s, mid(start - 1)).saving;
  const priorSpending = sum(Object.keys(events), (k) =>
    annualSpent(s, k, mid(start - 1)),
  );
  const retained = sum(
    s.rows.filter(
      (r) => month(r.date) < p && r.type === "income" && r.cat === "Bonus",
    ),
    (r) => Math.max(0, r.amount - r.tithe - (r.save || 0)),
  );
  const liquid = Math.min(
    Math.max(0, balances(s, mid(start - 1)).free),
    Math.max(0, retained - priorSpending),
  );
  let expected = base + liquid,
    conservative = base,
    max = base + liquid,
    forecast = [];
  const left = Object.fromEntries(
    Object.keys(events).map((k) => [
      k,
      Math.max(0, predicted(s, k) - annualSpent(s, k)),
    ]),
  );
  const annualOver = sum(Object.keys(annual), (k) =>
    Math.max(0, annualSpent(s, k) - annualBudget(s, k)),
  );
  for (let j = start; j <= 12; j++) {
    const key = mid(j),
      m = calc(s, key + "-01");
    const bonuses = sum(
      m.rows.filter((r) => r.type === "income" && r.cat === "Bonus"),
      (r) => r.amount,
    );
    const b = Math.max(0, (s.bonus[key] || 0) - bonuses);
    const closed = !!s.closed[key];
    const salary = m.salary || s.prefs.salary;
    const other = m.earned - m.salary;
    const costs =
      plannedCosts(m) -
      sum(
        m.lines.filter((x) => x.id in annual),
        (x) => Math.max(0, x.actual - x.budgetAmount),
      ) +
      unplanned(m);
    const pay = salary - Math.round(salary / 10);
    const gain = closed
      ? m.actualSaved +
        Math.max(
          0,
          Math.min(
            m.bal.free,
            bonuses -
              sum(
                m.rows.filter((r) => r.type === "income" && r.cat === "Bonus"),
                (r) => r.tithe + (r.save || 0),
              ),
          ),
        )
      : pay -
        costs +
        other -
        (m.paid -
          sum(
            m.rows.filter((r) => r.type === "income" && r.cat === "Salary"),
            (r) => r.tithe,
          )) +
        b -
        Math.round(b / 10);
    const due = sum(
      Object.keys(events).filter(
        (k) => Math.max(start, s.prefs.rates.months[k]) === j,
      ),
      (k) => left[k],
    );
    const over = j === 12 ? annualOver : 0;
    conservative += closed ? m.actualSaved : pay - costs;
    expected += gain - due - over;
    max +=
      gain -
      due -
      over +
      sum(
        ["parents", "shop"].filter(
          (k) => Math.max(start, s.prefs.rates.months[k]) === j,
        ),
        (k) => left[k],
      );
    forecast.push({ key, expected, max, bonus: b });
  }
  return { forecast, conservative, expected, max, after: expected - extra };
}

export function post(s, r) {
  if (
    s.closed[month(r.date)] ||
    Object.keys(s.closed).some((k) => k >= month(r.date))
  )
    throw Error("Reopen the affected months first.");
  if (
    !Number.isSafeInteger(r.amount) ||
    (!["adjust", "allocate"].includes(r.type) && r.amount <= 0)
  )
    throw Error("Use a positive, whole NT$ amount.");
  if (
    r.type === "income" &&
    [r.save ?? 0, r.reserve ?? 0].some((v) => !Number.isSafeInteger(v) || v < 0)
  )
    throw Error("Invalid allocation.");
  if (
    r.split &&
    (!Number.isSafeInteger(r.split.amount) ||
      r.split.amount <= 0 ||
      r.split.amount >= r.amount ||
      r.split.cat === r.cat)
  )
    throw Error("Invalid category split.");
  if (r.period !== undefined) {
    if (r.period === month(r.date) || r.period == null) delete r.period;
    else if (r.type !== "income" || r.cat !== "Salary")
      throw Error("Only a salary can count toward another month.");
    else if (r.period !== salaryMonth(r.date) || r.period < month(r.date))
      throw Error(
        "A salary counts toward the next month only in the last " +
          PAY_WINDOW +
          " days of a month.",
      );
  }
  if (r.type === "income")
    r.tithe = earnType(r.cat) ? Math.round(r.amount * 0.1) : 0;
  if (r.type === "transfer" && r.from === r.to)
    throw Error("Choose two different accounts.");
  if (
    r.type === "income" &&
    (r.save || 0) + (r.reserve || 0) > r.amount - r.tithe
  )
    throw Error("Assigned funds exceed this deposit.");
  if (r.type === "tithe" && r.amount > balances(s).tithe)
    throw Error("Payment exceeds the tithe held.");
  if (r.type === "transfer" && r.to === "card" && r.amount > balances(s).unpaid)
    throw Error("Payment exceeds unsettled purchases.");
  if (r.type === "recover" && r.amount > pending(s, r.parent))
    throw Error("Settlement exceeds the outstanding amount.");
  if (s.rows.some((x) => x.id === r.id)) throw Error("Already recorded.");
  s.rows.push(r);
  const b = balances(s);
  if (
    r.type === "allocate" &&
    ((b.free < 0 && r.amount > 0) ||
      Math.min(b.saving, b.reserve, ...Object.values(b.buckets)) < 0)
  )
    throw Error("Insufficient unrestricted or reserved funds.");
}
export function pending(s, k) {
  let src =
    s.rows.find((r) => r.id === k) || carriedClaims(s).find((c) => c.id === k);
  return (
    (src?.amount || 0) -
    sum(
      s.rows.filter((r) => r.parent === k),
      (r) => r.amount,
    )
  );
}
export function definitions(payload, cats) {
  let raw = payload?.data?.categories || payload?.categories;
  if (!Array.isArray(raw) || !raw.length)
    throw Error("Choose an exported Wealth OS JSON with categories.");
  let out = [],
    seen = new Set(cats.map((c) => c.name.trim().toLowerCase()));
  for (let c of raw) {
    let name = typeof c.name === "string" ? c.name.trim().slice(0, 80) : "";
    if (
      !name ||
      seen.has(name.toLowerCase()) ||
      c.hiddenFromManualEntry ||
      ![
        "fixed",
        "cap",
        "expense_only",
        "buffer",
        "sinking_contribution",
      ].includes(c.ruleType)
    )
      continue;
    out.push({
      id: id(),
      name,
      defaultAmount: 0,
      ruleType: c.ruleType,
      group: String(c.group || "Imported"),
      active: c.active !== false,
      sort: 200 + out.length,
    });
    seen.add(name.toLowerCase());
  }
  return out;
}
export function trainingSession(x, d) {
  return (
    x.date === d &&
    !!x.finished &&
    x.items.some((i) => i.logs.some((l) => l.done && l.kind !== "warmup"))
  );
}
export function trained(s, d) {
  return s.sessions.some((x) => trainingSession(x, d));
}
// A workout fulfils its original program slot, but all activity, sets and
// volume belong to the actual date. Sessions saved before ELIO only have date.
export function sessionForPlan(s, d) {
  return s.sessions.find(
    (w) => (w.plannedDate ?? w.date) === d && trainingSession(w, w.date),
  );
}

export function missedWorkouts(s, today) {
  // Look through the previous seven days, including the previous week.
  // Older dates are still available through the date picker.
  const missed = [];
  for (let i = 1; i <= 7; i++) {
    const date = shift(today, -i);
    if (
      !inRange(date) ||
      (s.active && (s.active.plannedDate ?? s.active.date) === date)
    )
      continue;
    const day = openDay(s, date);
    if (day && !sessionForPlan(s, date)) missed.push({ date, day });
  }
  return missed;
}

export function trainingWeek(s, date, target) {
  const first = monday(date);
  const days = Array.from({ length: 7 }, (_, i) => shift(first, i));
  const sessions = s.sessions.filter(
    (w) => days.includes(w.date) && trainingSession(w, w.date),
  );
  return {
    sessions,
    strengthDays: new Set(sessions.map((w) => w.date)).size,
    activeDays: days.filter((d) => value(s, d, "work")).length,
    target: target || days.filter((d) => openDay(s, d)).length || 5,
  };
}

export function value(s, d, k) {
  let v = s.checks[d]?.[k] || 0;
  return k === "work" && trained(s, d) ? 1 : v;
}
export function weekSum(s, d, k) {
  let first = monday(d);
  return sum(Array.from({ length: 7 }, (_, j) => value(s, shift(first, j), k)));
}
// The day's plan is a list of rows in time order, each { time: "HH:MM", k }.
// The row in progress is the last one that has started; -1 before the first.
export function currentBlock(rows, hhmm) {
  let at = -1;
  rows.forEach((r, j) => {
    if (r.time && r.time <= hhmm) at = j;
  });
  return at;
}
// Essentials whose time has passed without a tick. They stay on show until
// done, so a missed morning habit is not lost when the day moves on.
export function stillOpen(rows, keys, done, hhmm, skip) {
  let at = currentBlock(rows, hhmm);
  return rows
    .filter(
      (r, j) => j < at && keys.includes(r.k) && r.k !== skip && !done(r.k),
    )
    .map((r) => r.k)
    .filter((k, j, all) => all.indexOf(k) === j);
}
export const setsOf = (s) =>
  s.items.flatMap((i) =>
    i.logs
      .filter((l) => l.done && l.kind !== "warmup")
      .map((l) => ({ ...l, ex: i.ex })),
  );
// A goal measured by what was done: its next actions ticked off, and the
// minutes logged on the habit that feeds it. `hand` is true only when there
// is nothing to count, and the stored percentage is all there is.
export function goalProgress(s, goal, track) {
  let tasks = s.tasks.filter((t) => t.goal === goal.id && !t.meal),
    done = tasks.filter((t) => t.done).length,
    minutes = track
      ? sum(Object.entries(s.checks), ([d, x]) =>
          d >= START && d <= END ? Number(x?.[track]) || 0 : 0,
        )
      : 0;
  return {
    total: tasks.length,
    done,
    minutes,
    pct: tasks.length ? Math.round((100 * done) / tasks.length) : null,
    hand: !tasks.length && !minutes,
  };
}
// The words for that measure, e.g. "2 of 5 actions · 6.5 h logged". With
// nothing to count there is nothing to report yet; a percentage set by hand
// in an earlier version is still shown.
export function goalLine(p, stored = 0) {
  if (p.hand) return stored ? stored + "% · set by hand" : "No actions yet";
  let hours = Math.round(p.minutes / 6) / 10;
  return [
    p.total ? p.done + " of " + p.total + " actions done" : "",
    p.minutes ? hours + " h logged" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
// A goal counted toward a number: what was logged, oldest first.
export const goalLog = (s, goal) =>
  (s.tally?.[goal.key]?.log || [])
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));
// The day a goal was reached: marked by hand, or, for a counted goal, the
// day of the entry that brought it to its number.
export function reachedOn(s, goal) {
  if (goal.kind === "count") {
    const log = goalLog(s, goal);
    return log.length >= goal.target ? log[goal.target - 1].date : null;
  }
  return s.tally?.[goal.key]?.done || null;
}
// "2 of 6 books".
export const countLine = (n, goal) =>
  n + " of " + goal.target + (goal.unit ? " " + goal.unit : "");
// What is left of a counted goal and the rhythm that would finish it by
// the end of the year, e.g. "4 to go · about one every 9 weeks".
export function countPace(n, goal, today) {
  const left = goal.target - n;
  if (left <= 0) return "";
  const from = today < START ? START : today,
    days = Math.max(
      1,
      Math.round((Date.parse(END) - Date.parse(from)) / 864e5) + 1,
    ),
    weeks = days / 7 / left;
  return (
    left +
    " to go · " +
    (today > END
      ? "the year has ended"
      : weeks >= 2
        ? "about one every " + Math.floor(weeks) + " weeks"
        : weeks >= 1
          ? "about one a week"
          : "about " + Math.ceil(1 / weeks) + " a week")
  );
}
// Estimated one-rep max from one set (Epley). Sets past 20 reps say little
// about strength, so they are left out.
export const oneRep = (l) =>
  l.weight > 0 && l.reps > 0 && l.reps <= 20 ? l.weight * (1 + l.reps / 30) : 0;
// Strength over time for the lifts with a history: the best estimate from
// each session, oldest first. Favourites lead, then the most-trained lifts.
export function liftTrends(sessions, exercises, limit = 4) {
  let by = new Map();
  for (const w of sessions
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))) {
    let best = new Map();
    for (const l of setsOf(w)) {
      let v = l.ex.trackingType === "weight_reps" ? oneRep(l) : 0;
      if (v) best.set(l.ex.id, Math.max(best.get(l.ex.id) || 0, v));
    }
    for (const [k, v] of best) {
      if (!by.has(k)) by.set(k, []);
      by.get(k).push({ date: w.date, v });
    }
  }
  return exercises
    .filter((e) => (by.get(e.id)?.length || 0) >= 2)
    .map((ex) => {
      let points = by.get(ex.id),
        first = points[0].v,
        last = points.at(-1).v;
      return { ex, points, first, last, change: last - first };
    })
    .sort(
      (a, b) =>
        Number(!!b.ex.favorite) - Number(!!a.ex.favorite) ||
        b.points.length - a.points.length ||
        b.last - a.last,
    )
    .slice(0, limit);
}
// Working sets per muscle for sessions dated from..to, both inclusive. A set
// counts once for its primary muscle and `secondary` for each secondary one.
export function muscleVolume(sessions, muscles, from, to, secondary) {
  let sets = sessions
    .filter((t) => t.date >= from && t.date <= to)
    .flatMap(setsOf);
  return muscles.map((m) => ({
    ...m,
    count: sum(sets, (l) =>
      l.ex.primaryMuscle === m.id
        ? 1
        : l.ex.secondaryMuscles.includes(m.id)
          ? secondary
          : 0,
    ),
  }));
}
// Where a muscle sits against the most-worked one: 0 untrained, then 1 to 3.
export const heatLevel = (count, max) =>
  !(count > 0) || !(max > 0)
    ? 0
    : count >= max * 0.75
      ? 3
      : count >= max * 0.4
        ? 2
        : 1;
// Kilograms moved in a list of working sets. Only lifts count: a timed hold
// keeps seconds where reps go, and an assisted lift keeps the help, not a load.
export const liftedKg = (sets) =>
  sum(sets, (l) =>
    ["weight_reps", "bodyweight_added"].includes(l.ex.trackingType)
      ? l.weight * l.reps
      : 0,
  );
export function nextLoad(ex, logs, item) {
  let vals = logs.filter((l) => l.done && l.kind !== "warmup");
  // Reps-only and timed exercises carry no load to suggest.
  if (!vals.length || !/weight/.test(ex.trackingType)) return null;
  let last = vals.at(-1),
    assisted = ex.trackingType === "assisted_bodyweight",
    blank = last.weight === "" || last.weight == null,
    w = +last.weight;
  if (
    vals.some((l) => l.flag || (l.rir !== "" && Number(l.rir) < 1)) ||
    vals.length < item.sets ||
    vals.some((l) => Number(l.reps) < item.max)
  )
    return blank ? null : w;
  return Math.max(
    0,
    Math.round((w + ex.incrementKg * (assisted ? -1 : 1)) * 100) / 100,
  );
}
// Countries by the names people type. Accents and case are ignored.
const fold = (t) =>
  String(t ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const alias = {
  usa: "United States",
  "united states of america": "United States",
  america: "United States",
  uk: "United Kingdom",
  "great britain": "United Kingdom",
  britain: "United Kingdom",
  england: "United Kingdom",
  scotland: "United Kingdom",
  wales: "United Kingdom",
  "northern ireland": "United Kingdom",
  "czech republic": "Czechia",
  turkiye: "Turkey",
  korea: "South Korea",
  holland: "Netherlands",
  uae: "United Arab Emirates",
  "ivory coast": "Côte d'Ivoire",
  burma: "Myanmar",
  swaziland: "Eswatini",
  "cape verde": "Cabo Verde",
  macau: "Macao",
  "democratic republic of the congo": "DR Congo",
};
const byName = new Map(countries.map((c) => [fold(c[0]), c]));
for (const [k, v] of Object.entries(alias)) byName.set(k, byName.get(fold(v)));
// Longest names first, so "South Korea" is found before "Korea" and
// "Papua New Guinea" before "Guinea".
const known = [...byName.keys()].sort((a, b) => b.length - a.length);
export const countryNames = countries.map((c) => c[0]);
// The country a typed name stands for, as [name, x, y], or undefined.
export const findCountry = (text) => byName.get(fold(text));
// The first country named as a whole word inside a longer title.
export function countryIn(text) {
  const t = " " + fold(text).replace(/[^a-z0-9']+/g, " ") + " ";
  const hit = known.find((k) =>
    t.includes(" " + k.replace(/[^a-z0-9']+/g, " ") + " "),
  );
  return hit && byName.get(hit);
}
// What to store for a typed country: its proper name, or nothing.
export function resolveCountry(text) {
  if (!fold(text)) return "";
  const c = findCountry(text);
  if (!c) throw Error("Choose a country from the list, or leave it empty.");
  return c[0];
}
// Where a trip sits on the Atlas map: by its chosen country, or, for a trip
// that was never asked, by a country named in its title ("Kyoto, Japan").
// An emptied country means no dot.
export function tripSpot(trip) {
  const c =
    trip.country === undefined
      ? countryIn(trip.name)
      : findCountry(trip.country);
  return c ? { name: c[0], x: c[1], y: c[2] } : null;
}
// The map has four fixed places, and the original trips hold them by their
// position in the list. Before any trip is removed, each trip's place is
// written onto it, so the others keep theirs whatever goes. A trip added
// later holds none and is placed by its country.
export const pinnedTrips = 4;
export function pinOf(s, t) {
  if (typeof t.pin === "number") return t.pin;
  if (t.pin === false) return null;
  const j = s.trips.findIndex((v) => v.id === t.id);
  return j >= 0 && j < pinnedTrips ? j : null;
}
// The fourth place is home, where every route on the map starts.
const HOME = 3;
// Countries visited toward "Visit three countries": the planned places
// abroad, and any trip added since that sits on the map away from home.
export function visitedCount(s) {
  const seen = new Set();
  for (const t of s.trips) {
    if (!t.visited) continue;
    const pin = pinOf(s, t);
    if (pin === HOME) continue;
    if (pin != null) seen.add("pin" + pin);
    else {
      const at = tripSpot(t);
      if (at && Math.hypot(at.x - 301, at.y - 60) > 6) seen.add(at.name);
    }
  }
  return seen.size;
}
// What removing a trip does to its budget: the part not yet spent stops
// being held back in the savings forecast. Zero for a trip with no budget.
export function tripRelease(s, trip) {
  if (!trip?.purpose || !(trip.purpose in events)) return 0;
  if (s.trips.some((v) => v.id !== trip.id && v.purpose === trip.purpose))
    return 0;
  return Math.max(0, planned(s, trip.purpose) - annualSpent(s, trip.purpose));
}
// Any trip can be removed, unless expenses are still linked to it: those
// would be left pointing at nothing. Its own budget goes with it: what was
// already spent stays as the plan, so nothing more is reserved for it.
export function removeTrip(x, tid) {
  let trip = x.trips.find((v) => v.id === tid);
  if (!trip) return;
  let n = x.rows.filter((r) => r.trip === tid).length;
  if (n)
    throw Error(
      "Unlink or undo this trip’s " +
        n +
        (n === 1 ? " expense" : " expenses") +
        " first.",
    );
  x.trips.forEach((t, j) => {
    if (t.pin === undefined) t.pin = j < pinnedTrips ? j : false;
  });
  if (tripRelease(x, trip) > 0)
    (x.prefs.special ??= {})[trip.purpose] = annualSpent(x, trip.purpose);
  x.trips = x.trips.filter((v) => v.id !== tid);
}
export function tripFor(s, d) {
  return s.trips.find((t) => t.start && t.end && t.start <= d && t.end >= d);
}
export function openDay(s, d) {
  let t = tripFor(s, d);
  return s.programs[t?.program ?? s.program]?.days.find(
    (w) => w.weekday === dayname(d),
  );
}

export function auditLedger(s) {
  const ids = new Set(),
    keys = s.accounts.map((a) => a.id),
    // A claim carried over from last year can be settled like this year's.
    seen = new Set(carriedClaims(s).map((c) => c.id));
  for (const r of [...s.rows].sort((a, b) => a.date.localeCompare(b.date))) {
    if (
      typeof r.id !== "string" ||
      ids.has(r.id) ||
      !/^\d{4}-\d\d-\d\d$/.test(r.date) ||
      +r.date.slice(0, 4) !== YEAR ||
      iso(asDate(r.date)) !== r.date
    )
      throw Error("Invalid or duplicate transaction.");
    if (
      r.period !== undefined &&
      (r.type !== "income" ||
        r.cat !== "Salary" ||
        r.period === month(r.date) ||
        r.period !== salaryMonth(r.date))
    )
      throw Error("A salary names a month it cannot count toward.");
    if (
      !Number.isSafeInteger(r.amount) ||
      r.amount === 0 ||
      Math.abs(r.amount) > 1e10 ||
      (r.amount < 0 && !["adjust", "allocate"].includes(r.type))
    )
      throw Error("Invalid amount.");
    if (
      !keys.includes(r.from) &&
      !["allocate"].includes(r.type) &&
      !(r.type === "expense" && r.from === "card")
    )
      throw Error("Invalid account.");
    if (
      r.type === "transfer" &&
      (![...keys, "card"].includes(r.to) || r.from === r.to)
    )
      throw Error("Invalid transfer.");
    if (
      r.type === "allocate" &&
      !["saving", "reserve", "travel", "equipment"].includes(r.to)
    )
      throw Error("Unknown reserve.");
    if (
      r.type === "income" &&
      r.tithe !== (earnType(r.cat) ? Math.round(r.amount / 10) : 0)
    )
      throw Error("Tithe does not match earned income.");
    if (
      r.type === "recover" &&
      (!seen.has(r.parent) || pending(s, r.parent) < 0)
    )
      throw Error("Check the original claim or deposit date.");
    if (r.type === "expense" && ["Reimbursable", "Deposit"].includes(r.fund))
      seen.add(r.id);
    ids.add(r.id);
  }
  for (let p of new Set(
    s.rows.flatMap((r) => [month(r.date), budgetMonth(r)]),
  )) {
    let b = balances(s, p);
    if (
      [
        b.unpaid,
        b.saving,
        b.tithe,
        b.claim,
        b.buckets.travel,
        b.buckets.equipment,
      ].some((n) => !Number.isFinite(n) || n < 0)
    )
      throw Error("This edit would create a negative reserve or liability.");
  }
}
export function paidSummary(s, date) {
  let a = calc(s, date),
    e = a.lines.filter((l) => l.ruleType === "fixed" && l.budgetAmount);
  return {
    lines: e,
    total: sum(e, (v) => v.budgetAmount),
    open: e.filter((x) => x.remaining > 0),
    due: sum(e, (x) => Math.max(0, x.remaining)),
  };
}
export function contributions(s, d) {
  let p = month(d);
  return s.rows
    .filter((r) => budgetMonth(r) === p && r.type === "income")
    .map((r) => ({
      label: r.cat,
      amount: r.amount,
      tithe: r.tithe,
      posted: r.date,
    }));
}
export function recentProgress(s, w) {
  const past = s.sessions
    .filter((a) => a.date <= w.date && a.id !== w.id)
    .flatMap(setsOf);
  return w.items.flatMap((i) => {
    let list = past.filter((l) => l.ex.id === i.ex.id),
      logs = setsOf(w).filter((l) => l.ex.id === i.ex.id);
    if (!list.length || !logs.length) return [];
    let assisted = i.ex.trackingType === "assisted_bodyweight";
    let best = (ls) =>
      Math.max(...ls.map((l) => Number(l.weight) * (assisted ? -1 : 1)));
    if (best(logs) > best(list))
      return [
        i.ex.name + " · " + (assisted ? "less assistance" : "new weight best"),
      ];
    if (
      logs.some((l) => {
        let at = list.filter((t) => +t.weight === +l.weight);
        return at.length && +l.reps > Math.max(...at.map((t) => +t.reps));
      })
    )
      return [i.ex.name + " · reps at load"];
    return [];
  });
}
