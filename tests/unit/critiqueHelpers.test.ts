import { test, expect } from "vitest";
import {
  calc,
  currentBlock,
  stillOpen,
  lineOver,
  lineToday,
  groupSummary,
  leftAfter,
  liftTrends,
  oneRep,
  goalProgress,
  goalLine,
  // @ts-expect-error The unified workspace's calculations are plain JavaScript.
} from "../../src/unified/domain.js";

// ---- Today: which block is current, and which essentials were missed ----

const rows = [
  { title: "Morning prayer", k: "am", time: "06:00" },
  { title: "Workout", k: "work", time: "06:30" },
  { title: "Read", k: "read", time: "08:00" },
  { title: "Lunch", k: "", time: "12:30" },
  { title: "Wind down", k: "pm", time: "21:00" },
];
const essentials = ["am", "work", "read", "pm"];

test("the current block is the last one whose time has come", () => {
  expect(currentBlock(rows, "05:10")).toBe(-1);
  expect(currentBlock(rows, "06:00")).toBe(0);
  expect(currentBlock(rows, "09:15")).toBe(2);
  expect(currentBlock(rows, "23:30")).toBe(4);
});

test("an essential missed earlier in the day stays open", () => {
  const done = (k: string) => k === "am";
  expect(stillOpen(rows, essentials, done, "13:00")).toEqual(["work", "read"]);
});

test("the block in progress and later blocks are not counted as missed", () => {
  const none = () => false;
  expect(stillOpen(rows, essentials, none, "06:40")).toEqual(["am"]);
  expect(stillOpen(rows, essentials, none, "05:00")).toEqual([]);
});

test("the action already offered as up next is not repeated", () => {
  const none = () => false;
  expect(stillOpen(rows, essentials, none, "13:00", "work")).toEqual([
    "am",
    "read",
  ]);
});

// ---- Money: over a limit, group totals, what is left ----

const cat = (
  id: string,
  name: string,
  ruleType: string,
  defaultAmount: number,
  sort: number,
) => ({ id, name, ruleType, defaultAmount, active: true, sort });
const state = (rows: Record<string, unknown>[] = []) => ({
  accounts: [{ id: "salary", name: "Salary Account", value: 0 }],
  rows,
  closed: {} as Record<string, unknown>,
  budgets: {},
  asset: 0,
  bonus: {},
  trips: [],
  // Clothing is bought now and then, so it is budgeted by the year.
  prefs: { salary: 60000, rates: { utility: {}, annual: { clothing: 6000 } } },
  cats: [
    cat("tithe", "Tithe", "percentage", 10, 1),
    cat("rent", "Rent", "fixed", 15000, 2),
    cat("food", "Food", "cap", 9000, 3),
    cat("medical", "Medical", "cap", 300, 4),
    cat("clothing", "Clothing", "cap", 500, 5),
  ],
});
const spend = (id: string, catId: string, amount: number) => ({
  id,
  type: "expense",
  cat: catId,
  from: "salary",
  date: "2027-03-08",
  amount,
});
const line = (s: object, id: string) => {
  const m = calc(s, "2027-03-17");
  return { m, c: m.lines.find((l: { id: string }) => l.id === id) };
};

test("a line's day: today's share of what is left, less what is spent today", () => {
  // Food is 9,000 a month. March 17 leaves 15 days, today included.
  const on = (id: string, date: string, amount: number) => ({
    ...spend(id, "food", amount),
    date,
  });
  const quiet = lineToday(state([]), "2027-03-17", "food");
  expect(quiet).toMatchObject({
    allowance: 600,
    today: 0,
    left: 600,
    monthLeft: 9000,
  });
  // Earlier spending lowers the share of every day still to come.
  const after = lineToday(
    state([on("e1", "2027-03-08", 1500)]),
    "2027-03-17",
    "food",
  );
  expect(after).toMatchObject({ allowance: 500, left: 500, monthLeft: 7500 });
  // Today's spending comes off today's share at its full size.
  const over = lineToday(
    state([on("e1", "2027-03-08", 1500), on("e2", "2027-03-17", 610)]),
    "2027-03-17",
    "food",
  );
  expect(over).toMatchObject({
    allowance: 500,
    today: 610,
    left: -110,
    monthLeft: 6890,
  });
  // Once the month's limit is passed, that is what the day reports.
  const spent = lineToday(
    state([on("e1", "2027-03-08", 9400)]),
    "2027-03-17",
    "food",
  );
  expect(spent).toMatchObject({ allowance: 0, left: 0, monthLeft: -400 });
  // A fixed bill, or a line that is not there, has no day of its own.
  expect(lineToday(state([]), "2027-03-17", "rent")).toBeNull();
  expect(lineToday(state([]), "2027-03-17", "nothing")).toBeNull();
});

test("a monthly line is over once spending passes its limit", () => {
  const s = state([spend("e1", "medical", 650)]);
  const { m, c } = line(s, "medical");
  expect(lineOver(s, m, c)).toBe(350);
});

test("a line within its limit is not over", () => {
  const s = state([spend("e1", "food", 4000)]);
  const { m, c } = line(s, "food");
  expect(lineOver(s, m, c)).toBe(0);
});

test("a yearly line is judged against the year, not the month", () => {
  // 6,000 a year: one 2,400 purchase is far past March's 500 share, and
  // still not an overrun.
  const s = state([spend("e1", "clothing", 2400)]);
  const { m, c } = line(s, "clothing");
  expect(lineOver(s, m, c)).toBe(0);
});

test("a yearly line is over once the year's budget is spent", () => {
  const s = state([spend("e1", "clothing", 6400)]);
  const { m, c } = line(s, "clothing");
  expect(lineOver(s, m, c)).toBe(400);
});

test("a group totals monthly lines and keeps yearly spending apart", () => {
  const s = state([
    spend("e1", "medical", 650),
    spend("e2", "food", 4000),
    spend("e3", "clothing", 2400),
  ]);
  const m = calc(s, "2027-03-17");
  const pick = (...ids: string[]) =>
    m.lines.filter((l: { id: string }) => ids.includes(l.id));
  expect(groupSummary(s, m, pick("food", "medical", "clothing"))).toEqual({
    paid: 4650,
    limit: 9300,
    extra: 2400,
    over: 350,
    items: 1,
  });
});

test("the expense confirmation says what is left in the category", () => {
  const s = state([spend("e1", "food", 5430)]);
  expect(leftAfter(s, "2027-03-17", "food")).toBe("Food · NT$3,570 left");
});

test("it says so when the category has gone over", () => {
  const s = state([spend("e1", "medical", 650)]);
  expect(leftAfter(s, "2027-03-17", "medical")).toBe("Medical · NT$350 over");
});

test("a yearly category reports what is left for the year", () => {
  const s = state([spend("e1", "clothing", 2400)]);
  expect(leftAfter(s, "2027-03-17", "clothing")).toBe(
    "Clothing · NT$3,600 left this year",
  );
});

test("a category with no limit adds nothing to the confirmation", () => {
  expect(leftAfter(state(), "2027-03-17", "tithe")).toBe("");
  expect(leftAfter(state(), "2027-03-17", "unknown")).toBe("");
});

// ---- Train: strength trends ----

const bench = { id: "bench", name: "Bench", trackingType: "weight_reps" };
const row = { id: "row", name: "Row", trackingType: "weight_reps" };
const plank = { id: "plank", name: "Plank", trackingType: "duration" };
const done = (weight: number, reps: number, over = {}) => ({
  done: true,
  kind: "normal",
  weight,
  reps,
  ...over,
});
const session = (date: string, ...items: [object, object[]][]) => ({
  date,
  items: items.map(([ex, logs]) => ({ ex, logs })),
});

test("the estimate follows Epley and ignores very long sets", () => {
  expect(oneRep({ weight: 60, reps: 10 })).toBe(80);
  expect(oneRep({ weight: 60, reps: 25 })).toBe(0);
  expect(oneRep({ weight: 0, reps: 10 })).toBe(0);
});

test("a lift's trend is its best set per session, oldest first", () => {
  const sessions = [
    session("2027-03-10", [bench, [done(60, 10), done(62.5, 6)]]),
    session("2027-03-03", [bench, [done(60, 6), done(55, 8)]]),
  ];
  const [t] = liftTrends(sessions, [bench]);
  expect(t.points.map((p: { date: string }) => p.date)).toEqual([
    "2027-03-03",
    "2027-03-10",
  ]);
  expect(t.first).toBe(72);
  expect(t.last).toBe(80);
  expect(t.change).toBe(8);
});

test("a lift needs two sessions, and warm-ups and timed holds are left out", () => {
  const sessions = [
    session(
      "2027-03-03",
      [bench, [done(60, 6)]],
      [row, [done(40, 10, { kind: "warmup" })]],
      [plank, [done(0, 60)]],
    ),
    session("2027-03-10", [row, [done(50, 8)]], [plank, [done(0, 70)]]),
  ];
  expect(liftTrends(sessions, [bench, row, plank])).toEqual([]);
});

test("favourites lead the list", () => {
  const sessions = [
    session("2027-03-03", [bench, [done(60, 6)]], [row, [done(40, 8)]]),
    session("2027-03-10", [bench, [done(62, 6)]], [row, [done(42, 8)]]),
  ];
  const list = liftTrends(sessions, [bench, { ...row, favorite: true }]);
  expect(list.map((t: { ex: { id: string } }) => t.ex.id)).toEqual([
    "row",
    "bench",
  ]);
});

// ---- Goals: progress from what was done ----

const goal = { id: "g-german" };
const tasks = (n: number, doneCount: number) =>
  Array.from({ length: n }, (_, j) => ({
    id: "t" + j,
    goal: "g-german",
    done: j < doneCount,
  }));

test("a goal with next actions is measured by the ones completed", () => {
  const p = goalProgress({ tasks: tasks(4, 1), checks: {} }, goal, null);
  expect(p).toMatchObject({ total: 4, done: 1, pct: 25, hand: false });
  expect(goalLine(p)).toBe("1 of 4 actions done");
});

test("logged minutes within the year count toward the goal", () => {
  const s = {
    tasks: [],
    checks: {
      "2026-12-20": { german: 600 },
      "2027-01-05": { german: 90 },
      "2027-02-01": { german: 300 },
    },
  };
  const p = goalProgress(s, goal, "german");
  expect(p.minutes).toBe(390);
  expect(p.hand).toBe(false);
  expect(goalLine(p)).toBe("6.5 h logged");
});

test("with nothing to count the stored percentage is shown as set by hand", () => {
  const p = goalProgress({ tasks: [], checks: {} }, goal, "german");
  expect(p.hand).toBe(true);
  expect(goalLine(p, 40)).toBe("40% · set by hand");
});

// ---- The month's flexible spending by day, for the dark theme's chart ----

test("flexible spending by day adds up to the month's flexible spending", () => {
  const s = state([
    spend("e1", "food", 650),
    { ...spend("e2", "medical", 120), date: "2027-03-10" },
    { ...spend("e3", "food", 80), date: "2027-03-10" },
    // A fixed bill is not flexible spending.
    spend("e4", "rent", 15000),
    // A split books part of one expense to a second flexible line.
    {
      ...spend("e5", "food", 500),
      date: "2027-03-12",
      split: { cat: "medical", amount: 200 },
    },
    // Another month does not count.
    { ...spend("e6", "food", 999), date: "2027-02-27" },
  ]);
  const m = calc(s, "2027-03-17");
  expect(m.flexDays).toEqual({
    "2027-03-08": 650,
    "2027-03-10": 200,
    "2027-03-12": 500,
  });
  const total = Object.values(m.flexDays as Record<string, number>).reduce(
    (a, b) => a + b,
    0,
  );
  expect(total).toBe(m.pace.capsSpent);
});
