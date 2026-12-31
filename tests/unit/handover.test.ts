import { test, expect, afterEach } from "vitest";
// @ts-expect-error The unified workspace's calculations are plain JavaScript.
import * as domain from "../../src/unified/domain.js";
// @ts-expect-error As above.
import * as handover from "../../src/unified/handover.js";
import {
  planOf,
  ownPlan,
  addHabit,
  retireHabit,
  saveGoal,
  logCount,
  markAchieved,
  // @ts-expect-error As above.
} from "../../src/unified/plan.js";

const d = domain as any,
  h = handover as any;
afterEach(() => d.setYear(d.FIRST_YEAR));

// The account's definition: three pillars, two goals and a short rhythm.
const bundle = {
  plans: [
    {
      id: "p1",
      kind: "pillar",
      title: "Faith",
      data: {
        milestones: [
          { id: "m1", title: "Finish the plan" },
          { id: "m2", title: "Retreat" },
        ],
      },
    },
    { id: "p2", kind: "pillar", title: "Money", data: { milestones: [] } },
    {
      id: "p3",
      kind: "pillar",
      title: "Health",
      data: { milestones: [{ id: "m3", title: "Run 10 km" }] },
    },
    { id: "g1", kind: "progress", title: "Read it all", data: {} },
    { id: "g2", kind: "progress", title: "Get strong", data: {} },
    { id: "g3", kind: "progress", title: "Learn German", data: {} },
    {
      id: "r1",
      kind: "rhythm",
      title: "Morning prayer",
      data: { time: "05:45" },
    },
    {
      id: "r2",
      kind: "rhythm",
      title: "Cook breakfast",
      data: { time: "07:30" },
    },
  ],
};
const cat = (
  id: string,
  ruleType: string,
  defaultAmount: number,
  sort: number,
) => ({
  id,
  name: id,
  ruleType,
  defaultAmount,
  active: true,
  sort,
});
// A year with money in every state it can be left in: savings set aside,
// tithe held, a card balance, a reimbursement half settled, a deposit, and
// money in a travel pot.
const account = () => ({
  version: 1,
  rev: 41,
  accounts: [
    { id: "salary", name: "Salary Account", value: 40000 },
    { id: "saving", name: "Saving Account", value: 100000 },
    { id: "cash", name: "Cash", value: 3000 },
  ],
  openSaved: 50000,
  openTithe: 4000,
  rows: [
    {
      id: "i1",
      type: "income",
      cat: "Salary",
      from: "salary",
      date: "2027-01-05",
      amount: 60000,
      tithe: 6000,
      save: 10000,
    },
    {
      id: "t1",
      type: "tithe",
      from: "salary",
      date: "2027-01-10",
      amount: 7000,
    },
    {
      id: "e1",
      type: "expense",
      cat: "food",
      from: "salary",
      date: "2027-01-12",
      amount: 1200,
    },
    {
      id: "e2",
      type: "expense",
      cat: "food",
      from: "card",
      date: "2027-11-20",
      amount: 2500,
    },
    {
      id: "x1",
      type: "transfer",
      from: "salary",
      to: "card",
      date: "2027-12-01",
      amount: 1000,
    },
    {
      id: "e3",
      type: "expense",
      cat: "food",
      from: "cash",
      date: "2027-12-03",
      amount: 900,
      fund: "Reimbursable",
      detail: "Client dinner",
    },
    {
      id: "r1",
      type: "recover",
      from: "salary",
      parent: "e3",
      date: "2027-12-20",
      amount: 400,
    },
    {
      id: "e4",
      type: "expense",
      cat: "rent",
      from: "salary",
      date: "2027-12-05",
      amount: 5000,
      fund: "Deposit",
      detail: "Flat deposit",
    },
    {
      id: "a1",
      type: "allocate",
      to: "travel",
      date: "2027-06-01",
      amount: 8000,
    },
    {
      id: "a2",
      type: "allocate",
      to: "saving",
      date: "2027-06-01",
      amount: 5000,
    },
  ],
  closed: {},
  budgets: { "2027-03": { food: 9500 } },
  asset: 80000,
  bonus: { "2027-02": 60000, "2027-09": 30000 },
  events: [{ date: "2027-03-01", label: "Asset update", amount: 80000 }],
  trips: [
    {
      id: "trip1",
      name: "Ludwigsburg, Germany",
      start: "2027-01-25",
      end: "2027-02-12",
      visited: true,
    },
    {
      id: "trip2",
      name: "Addis Ababa, Ethiopia",
      purpose: "ethiopia",
      visited: false,
    },
    {
      id: "trip3",
      name: "Seattle, United States",
      start: "2027-10-01",
      end: "2027-10-09",
      visited: false,
    },
    { id: "trip4", name: "Home", visited: false },
    { id: "trip5", name: "Kyoto, Japan", country: "Japan", visited: false },
  ],
  prefs: {
    salary: 60000,
    target: 300000,
    theme: "Auto",
    special: { ethiopia: 40000, cert: 10000 },
    rates: { utility: {}, annual: {}, months: { ethiopia: 3, cert: 9 } },
  },
  cats: [
    cat("tithe", "percentage", 10, 1),
    cat("rent", "fixed", 15000, 2),
    cat("food", "cap", 9000, 3),
    cat("buffer", "buffer", 2000, 4),
  ],
  checks: {
    "2026-12-30": { am: 1 },
    "2027-01-01": { am: 1, read: 1, pm: 1, sleep: 1 },
    "2027-01-02": { am: 1, read: 1, pm: 1, sleep: 1, work: 1 },
    "2027-01-04": { am: 1 },
  },
  exceptions: { "2027-02-02": true },
  goals: { 0: 100, 1: 40, 2: 15 },
  focus: [0, 2],
  milestones: { m1: true },
  tasks: [
    { id: "k1", title: "Buy a study Bible", done: true, goal: "g1" },
    { id: "k2", title: "Book the squat rack", done: false, goal: "g2" },
    { id: "k3", title: "Find a tutor", done: false, goal: "g3" },
    { id: "k4", title: "Renew passport", done: false },
    { id: "k5", title: "Meal prep", done: false, meal: true, repeat: "Weekly" },
  ],
  ex: [{ id: "squat" }],
  programs: [{ id: "prog", days: [] }],
  program: 0,
  sessions: [
    { id: "s1", date: "2027-01-02", finished: 1, items: [] },
    { id: "s2", date: "2027-06-02", finished: 1, items: [] },
    { id: "s3", date: "2027-06-03", finished: 0, items: [] },
  ],
  measures: [{ date: "2027-01-03", kg: "68" }],
  active: { id: "running" },
  timer: null,
});
const moved = (choice = {}) =>
  h.startYear(account(), bundle, choice, "2028-01-01");

test("a year can be handed over only after its last day", () => {
  expect(h.yearOver(account(), "2027-12-31")).toBe(false);
  expect(h.yearOver(account(), "2028-01-01")).toBe(true);
  expect(() => h.startYear(account(), bundle, {}, "2027-12-31")).toThrow(
    "2028 can be started from January 1.",
  );
});

test("every amount of money is carried exactly where it was", () => {
  const before = d.balances(account()),
    x = moved(),
    after = d.balances(x);
  expect(x.year).toBe(2028);
  expect(x.rows).toEqual([]);
  expect(after.a).toEqual(before.a);
  for (const k of [
    "cash",
    "net",
    "free",
    "tithe",
    "unpaid",
    "reserve",
    "held",
    "claim",
  ])
    expect([k, after[k]]).toEqual([k, before[k]]);
  expect(after.buckets).toEqual(before.buckets);
  // The figures themselves, so a rule that changed both sides would show.
  expect(before.a).toEqual({ salary: 86200, saving: 100000, cash: 2100 });
  expect(before.unpaid).toBe(1500);
  expect(before.tithe).toBe(3000);
  expect(before.claim).toBe(5500);
  expect(before.buckets.travel).toBe(8000);
  expect(before.saving).toBe(65000);
});

test("savings stay set aside, and only the chosen part counts toward the new goal", () => {
  const fresh = d.balances(moved());
  expect(fresh.saving).toBe(0);
  expect(fresh.kept).toBe(65000);
  const part = d.balances(moved({ count: 20000 }));
  expect(part.saving).toBe(20000);
  expect(part.kept).toBe(45000);
  expect(part.free).toBe(fresh.free);
  expect(() => moved({ count: 65001 })).toThrow(
    "Only savings already set aside",
  );
  expect(() => moved({ count: -1 })).toThrow("whole amount");
  // A second year later, earlier savings keep adding up.
  const second = moved({ count: 20000 });
  second.rows.push({
    id: "n1",
    type: "income",
    cat: "Salary",
    from: "salary",
    date: "2028-01-05",
    amount: 60000,
    tithe: 6000,
    save: 9000,
  });
  const third = h.startYear(second, bundle, {}, "2029-01-02");
  expect(third.year).toBe(2029);
  expect(d.balances(third).kept).toBe(45000 + 20000 + 9000);
  expect(Object.keys(third.past).sort()).toEqual(["2027", "2028"]);
});

test("what is owed either way can still be settled in the new year", () => {
  const x = moved();
  d.setYear(2028, false);
  expect(x.opening.claims).toEqual([
    {
      id: "e3",
      title: "Client dinner",
      fund: "Reimbursable",
      date: "2027-12-03",
      amount: 500,
    },
    {
      id: "e4",
      title: "Flat deposit",
      fund: "Deposit",
      date: "2027-12-05",
      amount: 5000,
    },
  ]);
  expect(d.pending(x, "e3")).toBe(500);
  d.post(x, {
    id: "n1",
    type: "recover",
    from: "salary",
    parent: "e3",
    date: "2028-01-08",
    amount: 500,
  });
  expect(d.pending(x, "e3")).toBe(0);
  expect(d.balances(x).claim).toBe(5000);
  expect(() =>
    d.post(x, {
      id: "n2",
      type: "recover",
      from: "salary",
      parent: "e3",
      date: "2028-01-09",
      amount: 1,
    }),
  ).toThrow("Settlement exceeds");
  // The card balance from last year is paid off like any other.
  d.post(x, {
    id: "n3",
    type: "transfer",
    from: "salary",
    to: "card",
    date: "2028-01-10",
    amount: 1500,
  });
  expect(d.balances(x).unpaid).toBe(0);
  expect(() =>
    d.post(x, {
      id: "n4",
      type: "transfer",
      from: "salary",
      to: "card",
      date: "2028-01-11",
      amount: 1,
    }),
  ).toThrow("Payment exceeds");
  // Held tithe can be given.
  d.post(x, {
    id: "n5",
    type: "tithe",
    from: "salary",
    date: "2028-01-12",
    amount: 3000,
  });
  expect(d.balances(x).tithe).toBe(0);
  expect(() => d.auditLedger(x)).not.toThrow();
  // A settled claim is not carried a second time.
  const again = h.startYear(x, bundle, {}, "2029-01-01");
  expect(again.opening.claims.map((c: any) => c.id)).toEqual(["e4"]);
});

test("the finished year is kept as it ended, without the training history", () => {
  const s = account(),
    x = moved(),
    kept = x.past[2027];
  expect(kept.year).toBe(2027);
  expect(kept.rows).toEqual(s.rows);
  expect(kept.checks).toEqual(s.checks);
  expect(kept.goals).toEqual(s.goals);
  expect(kept.tasks).toEqual(s.tasks);
  expect(kept.trips.map((t: any) => t.id)).toEqual([
    "trip1",
    "trip2",
    "trip3",
    "trip4",
    "trip5",
  ]);
  expect(kept.accounts).toEqual(s.accounts);
  expect(kept.plan).toEqual(planOf(s, bundle));
  for (const k of [
    "sessions",
    "measures",
    "ex",
    "programs",
    "program",
    "past",
    "rev",
    "active",
    "timer",
  ])
    expect([k, k in kept]).toEqual([k, false]);
  // Training stays with the account, and a finished year reads it there.
  expect(x.sessions).toEqual(s.sessions);
  expect(x.measures).toEqual(s.measures);
  expect(x.active).toEqual({ id: "running" });
  const read = h.pastState(x, 2027);
  expect(read.sessions).toBe(x.sessions);
  expect(read.active).toBe(null);
  expect(d.pastYears(x)).toEqual([2027]);
  // Its own money still adds up under its own year.
  d.setYear(2027);
  expect(() => d.auditLedger(read)).not.toThrow();
  expect(d.balances(read).a).toEqual(d.balances(s).a);
});

test("the daily record and the year's money entries start empty", () => {
  const x = moved();
  expect(x.checks).toEqual({});
  expect(x.exceptions).toEqual({});
  expect(x.closed).toEqual({});
  expect(x.budgets).toEqual({});
  expect(x.events).toEqual([]);
  expect(x.milestones).toEqual({});
  expect(x.bonus).toEqual({ "2028-02": 60000, "2028-09": 30000 });
  expect(x.asset).toBe(80000);
  expect(x.cats).toEqual(account().cats);
  expect(x.setup).toEqual({ year: 2028, seen: [] });
  d.enterYear(x);
  expect([d.YEAR, d.LEAD]).toEqual([2028, "2028-01-01"]);
  expect(() => d.auditLedger(x)).not.toThrow();
  expect(d.calc(x, "2028-01-15").p).toBe("2028-01");
});

test("a later year has no run-in: last December belongs to the year before", () => {
  const x = moved();
  expect(d.runIn(account())).toBe(true);
  expect(d.runIn(x)).toBe(false);
  expect(d.runIn(x, 2027)).toBe(true);
  d.enterYear(x);
  expect(d.inRange("2027-12-31")).toBe(false);
  expect(d.inRange("2028-01-01")).toBe(true);
  expect(d.fy("2028-03-03")).toBe("2028-03-03");
  d.enterYear(x, 2027);
  expect(d.inRange("2026-12-30")).toBe(true);
  expect(d.homeDay(2028, "2027-12-20", false)).toBe("2028-01-01");
  expect(d.homeDay(2028, "2028-02-02", false)).toBe("2028-02-02");
  const back = (d.setYear(2030, false), d.holdYear());
  d.setYear(2027);
  back();
  expect([d.YEAR, d.LEAD]).toEqual([2030, "2030-01-01"]);
});

test("chosen goals carry over with their open actions; the rest stay behind", () => {
  const x = moved({ goals: [1, 2] });
  expect(x.plan.goals.map((g: any) => g.title)).toEqual([
    "Get strong",
    "Learn German",
  ]);
  expect(x.goals).toEqual({ 1: 40, 2: 15 });
  expect(x.focus).toEqual([2]);
  expect(x.tasks.map((t: any) => t.id)).toEqual(["k2", "k3", "k4", "k5"]);
  // Leaving a goal behind leaves its open actions with it.
  const fewer = moved({ goals: [1] });
  expect(fewer.tasks.map((t: any) => t.id)).toEqual(["k2", "k4", "k5"]);
  expect(fewer.past[2027].tasks).toHaveLength(5);
  // By default every goal continues.
  expect(moved().plan.goals).toHaveLength(3);
  const plan = h.handoverPlan(account(), bundle, [1]);
  expect(plan.left.map((g: any) => g.title)).toEqual([
    "Read it all",
    "Learn German",
  ]);
  expect(plan.tasks).toHaveLength(3);
});

test("the plan continues without retired habits and without reached milestones", () => {
  const s: any = account();
  s.plan = structuredClone(planOf(s, bundle));
  const added = addHabit(
    s.plan,
    { title: "Stretch", kind: "check", essential: true, days: null },
    "2027-03-01",
  );
  s.checks["2027-03-02"] = { [added.id]: 1 };
  retireHabit(s, s.plan, added.id, "2027-06-01");
  retireHabit(s, s.plan, "sugar", "2027-06-01");
  s.plan.rhythm.push({
    id: "b9",
    title: "Stretching",
    time: "06:30",
    note: "",
    days: null,
    habit: added.id,
    quiet: false,
  });
  s.plan.goals[1].habit = added.id;
  const x = h.startYear(s, bundle, {}, "2028-01-01");
  const ids = x.plan.habits.map((v: any) => v.id);
  expect(ids).not.toContain(added.id);
  expect(ids).not.toContain("sugar");
  expect(ids).toContain("am");
  for (const v of x.plan.habits)
    for (const k of ["was", "from", "until", "gaps"])
      expect(k in v).toBe(false);
  expect(x.plan.rhythm.find((b: any) => b.id === "b9").habit).toBe(null);
  expect(x.plan.goals[1].habit).toBe(null);
  expect(
    x.plan.pillars.map((p: any) => p.milestones.map((m: any) => m.id)),
  ).toEqual([["m2"], [], ["m3"]]);
  // The finished year still has all of it.
  expect(x.past[2027].plan.habits.map((v: any) => v.id)).toContain(added.id);
  expect(x.past[2027].plan.pillars[0].milestones).toHaveLength(2);
  expect(x.past[2027].milestones).toEqual({ m1: true });
});

test("trips not yet taken carry over and keep their place on the map", () => {
  const x = moved();
  expect(x.trips.map((t: any) => t.id)).toEqual(["trip2", "trip4", "trip5"]);
  expect(x.trips.map((t: any) => t.pin)).toEqual([1, 3, false]);
  expect(d.pinOf(x, x.trips[0])).toBe(1);
  expect(d.pinOf(x, x.trips[2])).toBe(null);
  expect(d.visitedCount(x)).toBe(0);
});

test("the new year's salary, goal and commitments can be set on the way", () => {
  const x = moved({
    salary: 64000,
    target: 320000,
    special: { ethiopia: 0, cert: 12000 },
  });
  expect(x.prefs.salary).toBe(64000);
  expect(x.prefs.target).toBe(320000);
  expect(x.prefs.special).toEqual({ ethiopia: 0, cert: 12000 });
  expect(x.past[2027].prefs.salary).toBe(60000);
  expect(x.past[2027].prefs.special).toEqual({ ethiopia: 40000, cert: 10000 });
  expect(() => moved({ salary: 1.5 })).toThrow("whole amount");
  expect(moved().prefs.salary).toBe(60000);
});

test("going back is possible until something is recorded in the new year", () => {
  const s = account(),
    x = moved({ goals: [1], salary: 70000 });
  expect(h.canUndo(s)).toBe(false);
  expect(h.canUndo(x)).toBe(true);
  // Training done meanwhile is kept.
  x.sessions.push({ id: "s9", date: "2028-01-02", finished: 1, items: [] });
  x.rev = 44;
  const back = h.undoYear(structuredClone(x));
  expect(back.year).toBe(2027);
  expect("past" in back).toBe(false);
  expect(back.rev).toBe(44);
  expect(back.sessions).toHaveLength(4);
  expect(back.active).toEqual({ id: "running" });
  const { year, plan, sessions, rev, ...rest } = back;
  const { sessions: _s, rev: _r, ...orig } = s as any;
  expect(rest).toEqual(orig);
  expect(plan).toEqual(planOf(s, bundle));
  d.setYear(2027);
  expect(() => d.auditLedger(back)).not.toThrow();
  // Once a day or an entry is recorded, the new year stands.
  const ticked = structuredClone(x);
  ticked.checks["2028-01-02"] = { am: 1 };
  expect(h.canUndo(ticked)).toBe(false);
  expect(() => h.undoYear(ticked)).toThrow(
    "only possible before anything is recorded in 2028",
  );
  const spent = structuredClone(x);
  spent.rows.push({
    id: "n1",
    type: "expense",
    cat: "food",
    from: "cash",
    date: "2028-01-02",
    amount: 100,
  });
  expect(h.canUndo(spent)).toBe(false);
});

test("a goal carried over starts its count afresh, and the old year keeps its own", () => {
  const s: any = account();
  saveGoal(ownPlan(s, bundle), {
    title: "Read four books",
    kind: "count",
    target: 4,
    unit: "books",
  });
  const plan = planOf(s, bundle),
    books = plan.goals.find((g: any) => g.kind === "count"),
    strong = plan.goals.find((g: any) => g.title === "Get strong");
  logCount(s, books, { title: "Emma", date: "2027-05-02" });
  markAchieved(s, strong, "2027-10-01");
  const x = h.startYear(s, bundle, {}, "2028-01-01");
  expect(x.tally).toEqual({});
  expect(d.goalLog(x, books)).toEqual([]);
  expect(d.reachedOn(x, strong)).toBeNull();
  // The goal itself, with its number, is still in the plan.
  expect(
    planOf(x, bundle).goals.find((g: any) => g.kind === "count"),
  ).toMatchObject({ title: "Read four books", target: 4, unit: "books" });
  // The finished year reads as it ended.
  const past = x.past[2027];
  expect(d.goalLog(past, books).map((e: any) => e.title)).toEqual(["Emma"]);
  expect(d.reachedOn(past, strong)).toBe("2027-10-01");
  // Counting in the new year is a record of that year: no going back.
  expect(h.canUndo(x)).toBe(true);
  logCount(x, books, { date: "2028-01-03" });
  expect(h.canUndo(x)).toBe(false);
});

test("the year in a few numbers", () => {
  const s = account(),
    sum = h.yearSummary(s, planOf(s, bundle), "2028-01-03");
  expect(sum.year).toBe(2027);
  expect(sum.length).toBe(365);
  expect(sum.days).toBe(365);
  // January 1 is a Friday with no workout due... the rest day decides.
  expect(sum.kept).toBeGreaterThanOrEqual(1);
  expect(sum.sessions).toBe(2);
  expect(sum.saved).toBe(65000);
  expect(sum.target).toBe(300000);
  expect(sum.given).toBe(7000);
  expect(sum.tithe).toBe(3000);
  expect(sum.tasks).toBe(1);
  expect(sum.visited).toBe(1);
  // Part-way through the year it only counts the days so far.
  expect(h.yearSummary(s, planOf(s, bundle), "2027-01-10").days).toBe(10);
});

test("starting balances can still be adjusted, within what the accounts hold", () => {
  const x = moved();
  // Unchanged, they save as they are.
  d.setOpening(x, {
    values: { salary: 86200, saving: 100000, cash: 2100 },
    saved: 0,
    tithe: 3000,
  });
  expect(x.opening.kept).toBe(65000);
  expect(x.opening.unpaid).toBe(1500);
  d.setOpening(x, { values: {}, saved: 10000, tithe: 3000, kept: 55000 });
  expect(d.balances(x).kept).toBe(55000);
  expect(() =>
    d.setOpening(x, { values: {}, saved: 90000, tithe: 3000, kept: 100000 }),
  ).toThrow("cannot exceed your starting balances");
  // A first-year account gains nothing it did not have.
  const first: any = account();
  d.setOpening(first, { values: {}, saved: 50000, tithe: 4000 });
  expect("opening" in first).toBe(false);
});

// ---- A December salary that is next January's ----

const decemberPay = () => {
  const s = account();
  d.post(s, {
    id: "pay28",
    type: "income",
    cat: "Salary",
    from: "salary",
    date: "2027-12-31",
    amount: 62000,
    save: 7000,
    note: "",
    period: "2028-01",
  });
  return s;
};

test("a salary received on December 31 for January is held through the year's end", () => {
  const before = d.balances(account()),
    after = d.balances(decemberPay());
  expect(after.a.salary).toBe(before.a.salary + 62000);
  expect(after.ahead).toBe(62000);
  for (const k of ["free", "tithe", "saving"])
    expect([k, after[k]]).toEqual([k, before[k]]);
  // December's own figures do not see it.
  expect(d.calc(decemberPay(), "2027-12-31").salary).toBe(0);
  const c = h.closing(decemberPay());
  expect(c.ahead).toBe(62000);
  expect(c.aheadIn).toEqual({ salary: 62000 });
  expect(c.saving).toBe(before.saving);
});

test("starting the next year makes it January's first entry, and no money moves", () => {
  const old = decemberPay(),
    before = d.balances(old),
    x = h.startYear(decemberPay(), bundle, {}, "2028-01-01");
  expect(x.rows).toHaveLength(1);
  expect(x.rows[0]).toMatchObject({
    id: "pay28",
    date: "2028-01-01",
    received: "2027-12-31",
    carried: true,
    amount: 62000,
    tithe: 6200,
    save: 7000,
  });
  expect("period" in x.rows[0]).toBe(false);
  // The year opens on what was held before that salary.
  expect(x.accounts.find((a: { id: string }) => a.id === "salary").value).toBe(
    before.a.salary - 62000,
  );
  d.enterYear(x);
  const after = d.balances(x);
  // The same cash in the same accounts, now with January's tithe and savings.
  expect(after.a).toEqual(before.a);
  expect(after.cash).toBe(before.cash);
  expect(after.ahead).toBe(0);
  expect(after.tithe).toBe(before.tithe + 6200);
  expect(after.saving).toBe(7000);
  expect(d.balances(x, "2028-00").a.salary).toBe(before.a.salary - 62000);
  const jan = d.calc(x, "2028-01-10");
  expect(jan.salary).toBe(62000);
  expect(d.salaryDue(x, "2028-01-10")).toBe(null);
  d.auditLedger(x);
  // The finished year still reads as it ended.
  expect(
    x.past[2027].rows.find((r: { id: string }) => r.id === "pay28").period,
  ).toBe("2028-01");
});

test("a year that holds only the salary brought over can still be undone", () => {
  const x = h.startYear(decemberPay(), bundle, {}, "2028-01-01");
  expect(h.canUndo(x)).toBe(true);
  const back = h.undoYear(structuredClone(x));
  d.enterYear(back);
  expect(back.year).toBe(2027);
  expect(back.rows.find((r: { id: string }) => r.id === "pay28")).toMatchObject(
    {
      date: "2027-12-31",
      period: "2028-01",
    },
  );
  expect(d.balances(back).ahead).toBe(62000);
  // Anything recorded in the new year itself closes the way back.
  d.enterYear(x);
  d.post(x, {
    id: "n9",
    type: "expense",
    cat: "food",
    from: "salary",
    date: "2028-01-02",
    amount: 100,
  });
  expect(h.canUndo(x)).toBe(false);
});
