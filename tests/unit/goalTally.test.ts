import { test, expect, afterEach } from "vitest";
// @ts-expect-error The unified workspace's calculations are plain JavaScript.
import * as domain from "../../src/unified/domain.js";
import {
  builtIn,
  ownPlan,
  planOf,
  validPlan,
  saveGoal,
  removeGoal,
  numberIn,
  GOAL_ICONS,
  goalIcon,
  placesTarget,
  logCount,
  unlogCount,
  markAchieved,
  // @ts-expect-error As above.
} from "../../src/unified/plan.js";

const d = domain as any;
afterEach(() => d.setYear(d.FIRST_YEAR));

// Goals as an account defines them: one that names a number, one that is a
// project, and one the app already measures from its own records.
const bundle = {
  plans: [
    ...["Mind", "Work", "Home"].map((title, j) => ({
      id: "p" + j,
      kind: "pillar",
      title,
      data: { milestones: [] },
    })),
    { id: "g0", kind: "progress", title: "Finish the reading plan", data: {} },
    { id: "g1", kind: "progress", title: "Get stronger", data: {} },
    { id: "g2", kind: "progress", title: "Read eight novels", data: {} },
    { id: "g3", kind: "progress", title: "Open a market stall", data: {} },
  ],
};
const account = (): any => ({ tasks: [], checks: {}, goals: {}, focus: [] });
const goal = (x: any, title: string) =>
  planOf(x, bundle).goals.find((g: any) => g.title === title);

test("a number and what is counted are read from a goal's title", () => {
  expect(numberIn("Read six books")).toEqual({ target: 6, unit: "books" });
  expect(numberIn("Read 6 books!")).toEqual({ target: 6, unit: "books" });
  expect(numberIn("Earn two useful certifications")).toEqual({
    target: 2,
    unit: "certifications",
  });
  expect(numberIn("Run 10 km")).toEqual({ target: 10, unit: "km" });
});

test("a year, an amount, a label or a single thing is not a count", () => {
  for (const title of [
    "Launch a paid app",
    "Save 150,000",
    "Finish by Q2 2027",
    "Lead one project end to end",
    "Phase 2",
    "Goal 3",
    "",
  ])
    expect(numberIn(title)).toBeNull();
});

test("a goal that names a number starts out counted toward it", () => {
  const plan = builtIn(bundle);
  expect(plan.goals.map((g: any) => g.kind)).toEqual([
    "reading",
    "training",
    "count",
    "progress",
  ]);
  expect(plan.goals[2]).toMatchObject({ target: 8, unit: "novels" });
  expect(plan.goals[3].target).toBeUndefined();
  expect(validPlan(plan)).toBe(true);
});

test("counting one adds a dated, named entry and the goal reads n of target", () => {
  const x = account(),
    g = goal(x, "Read eight novels");
  logCount(x, g, { title: "  Middlemarch ", date: "2027-02-10" });
  logCount(x, g, { title: "", date: "2027-01-20" });
  const log = d.goalLog(x, g);
  // Oldest first, whatever order they were entered in.
  expect(log.map((e: any) => [e.title, e.date])).toEqual([
    ["", "2027-01-20"],
    ["Middlemarch", "2027-02-10"],
  ]);
  expect(d.countLine(log.length, g)).toBe("2 of 8 novels");
  expect(d.reachedOn(x, g)).toBeNull();
});

test("an entry can be renamed, re-dated and removed", () => {
  const x = account(),
    g = goal(x, "Read eight novels"),
    e = logCount(x, g, { title: "Emma", date: "2027-03-01" });
  logCount(x, g, { id: e.id, title: "Persuasion", date: "2027-03-04" });
  expect(d.goalLog(x, g)).toEqual([
    { id: e.id, title: "Persuasion", date: "2027-03-04" },
  ]);
  unlogCount(x, g, e.id);
  expect(d.goalLog(x, g)).toEqual([]);
});

test("a counted goal is reached on the day of the entry that completes it", () => {
  const x = account();
  saveGoal(ownPlan(x, bundle), {
    title: "Run three races",
    kind: "count",
    target: 3,
    unit: "races",
  });
  const g = goal(x, "Run three races");
  for (const date of ["2027-09-12", "2027-04-03", "2027-06-20"])
    logCount(x, g, { date });
  expect(d.reachedOn(x, g)).toBe("2027-09-12");
  // One more does not move the day it was reached.
  logCount(x, g, { date: "2027-11-01" });
  expect(d.reachedOn(x, g)).toBe("2027-09-12");
  expect(d.countLine(4, g)).toBe("4 of 3 races");
});

test("only a counted goal can be counted, and an entry needs a real date", () => {
  const x = account();
  expect(() =>
    logCount(x, goal(x, "Open a market stall"), { date: "2027-01-02" }),
  ).toThrow("not counted");
  expect(() =>
    logCount(x, goal(x, "Read eight novels"), { date: "soon" }),
  ).toThrow("Choose a date.");
  expect(x.tally?.[2]?.log ?? []).toEqual([]);
});

test("a counted goal needs a whole number to reach", () => {
  const x = account();
  for (const target of ["", 0, 2.5, 10000, "many"])
    expect(() =>
      saveGoal(ownPlan(x, bundle), { title: "Bake", kind: "count", target }),
    ).toThrow("Enter the number to reach");
  const g = saveGoal(ownPlan(x, bundle), {
    title: "Bake",
    kind: "count",
    target: "12",
    unit: "  loaves ",
  });
  expect(g).toMatchObject({ kind: "count", target: 12, unit: "loaves" });
  expect(validPlan(planOf(x, bundle))).toBe(true);
});

test("switching how a goal is measured keeps what was counted", () => {
  const x = account(),
    g = goal(x, "Read eight novels");
  logCount(x, g, { title: "Emma", date: "2027-03-01" });
  saveGoal(ownPlan(x, bundle), { ...g, kind: "progress" });
  const now = goal(x, "Read eight novels");
  expect(now.kind).toBe("progress");
  saveGoal(ownPlan(x, bundle), { ...now, kind: "count", target: 8 });
  expect(d.goalLog(x, goal(x, "Read eight novels"))).toHaveLength(1);
});

test("a goal is achieved when it is marked so, and can be reopened", () => {
  const x = account(),
    g = goal(x, "Open a market stall");
  expect(d.reachedOn(x, g)).toBeNull();
  markAchieved(x, g, "2027-08-15");
  expect(d.reachedOn(x, g)).toBe("2027-08-15");
  markAchieved(x, g, null);
  expect(d.reachedOn(x, g)).toBeNull();
});

test("removing a goal removes what was recorded toward it", () => {
  const x = account(),
    g = goal(x, "Read eight novels");
  logCount(x, g, { date: "2027-03-01" });
  removeGoal(x, ownPlan(x, bundle), g.key);
  expect(x.tally[g.key]).toBeUndefined();
});

test("the pace says what is left and how often that is, to the year's end", () => {
  const six = { target: 6, unit: "books" };
  expect(d.countPace(0, six, "2027-01-01")).toBe(
    "6 to go · about one every 8 weeks",
  );
  expect(d.countPace(2, six, "2027-03-17")).toBe(
    "4 to go · about one every 10 weeks",
  );
  expect(d.countPace(5, six, "2027-12-25")).toBe("1 to go · about one a week");
  expect(d.countPace(0, { target: 40 }, "2027-12-01")).toBe(
    "40 to go · about 10 a week",
  );
  // Before the year opens the pace is worked out from its first day.
  expect(d.countPace(0, six, "2026-12-27")).toBe(
    "6 to go · about one every 8 weeks",
  );
  expect(d.countPace(6, six, "2027-05-01")).toBe("");
  expect(d.countPace(5, six, "2028-01-03")).toBe(
    "1 to go · the year has ended",
  );
});

test("a goal with nothing recorded says so, and an old hand-set figure still shows", () => {
  const p = d.goalProgress({ tasks: [], checks: {} }, { id: "g3" }, null);
  expect(p.hand).toBe(true);
  expect(d.goalLine(p, 0)).toBe("No actions yet");
  expect(d.goalLine(p, 40)).toBe("40% · set by hand");
});

test("a goal's emblem is suggested by its words, then by how it is measured", () => {
  const picked = (title: string, kind = "progress") =>
    goalIcon({ title, kind });
  expect(picked("Read the whole Bible")).toBe("scripture");
  expect(picked("Read six books")).toBe("books");
  expect(picked("Build a leaner, stronger core")).toBe("strength");
  expect(picked("Speak basic German")).toBe("language");
  expect(picked("Earn two useful certifications")).toBe("certificate");
  expect(picked("Grow as a technical lead")).toBe("summit");
  expect(picked("Launch a paid app")).toBe("rocket");
  expect(picked("Visit three countries")).toBe("globe");
  expect(picked("Bring my parents to Taiwan")).toBe("family");
  expect(picked("Explore a second shop")).toBe("shop");
  expect(picked("Plant a balcony garden")).toBe("sprout");
  // Nothing in the words: the measure decides, and then a plain target.
  expect(picked("Keep it up", "training")).toBe("strength");
  expect(picked("See more of it", "countries")).toBe("globe");
  expect(picked("Be kinder")).toBe("target");
  // Every suggestion is an emblem that exists.
  const known = GOAL_ICONS.map(([k]: [string]) => k);
  expect(known).toHaveLength(new Set(known).size);
  for (const title of ["Run a marathon", "Save a reserve", "Finish it"])
    expect(known).toContain(picked(title));
});

test("an emblem chosen by hand is kept, and clearing it follows the name again", () => {
  const x = account(),
    g = goal(x, "Open a market stall");
  expect(goalIcon(g)).toBe("shop");
  saveGoal(ownPlan(x, bundle), { ...g, icon: "rocket" });
  expect(goalIcon(goal(x, "Open a market stall"))).toBe("rocket");
  // Renaming does not change a chosen emblem.
  saveGoal(ownPlan(x, bundle), {
    ...goal(x, "Open a market stall"),
    title: "Read more",
  });
  expect(goalIcon(goal(x, "Read more"))).toBe("rocket");
  // Cleared, or anything that is not an emblem, falls back to the name.
  for (const icon of ["", "unicorn"]) {
    saveGoal(ownPlan(x, bundle), { ...goal(x, "Read more"), icon });
    expect(goal(x, "Read more").icon).toBeUndefined();
    expect(goalIcon(goal(x, "Read more"))).toBe("books");
  }
  expect(validPlan(planOf(x, bundle))).toBe(true);
});

test("the countries goal is after the number given to it, or the one in its name, or three", () => {
  const g = (title: string, target?: any) => ({
    kind: "countries",
    title,
    ...(target == null ? {} : { target }),
  });
  expect(placesTarget(g("Visit three countries"))).toBe(3);
  expect(placesTarget(g("Visit four countries"))).toBe(4);
  expect(placesTarget(g("See the world"))).toBe(3);
  expect(placesTarget(g("Visit four countries", 6))).toBe(6);
  // A number left over from another measure is not taken for it.
  expect(
    placesTarget({ kind: "progress", title: "Travel more", target: 9 }),
  ).toBe(3);
});

test("the countries goal keeps a number only when one is entered", () => {
  const x = account();
  saveGoal(ownPlan(x, bundle), {
    title: "Visit four countries",
    kind: "countries",
  });
  expect(goal(x, "Visit four countries").target).toBeUndefined();
  saveGoal(ownPlan(x, bundle), {
    ...goal(x, "Visit four countries"),
    target: "5",
  });
  expect(placesTarget(goal(x, "Visit four countries"))).toBe(5);
  // Cleared, it follows the name again.
  saveGoal(ownPlan(x, bundle), {
    ...goal(x, "Visit four countries"),
    target: "",
  });
  expect(placesTarget(goal(x, "Visit four countries"))).toBe(4);
  for (const target of [0, 1.5, 251, "lots"])
    expect(() =>
      saveGoal(ownPlan(x, bundle), {
        ...goal(x, "Visit four countries"),
        target,
      }),
    ).toThrow("Enter how many countries");
});
