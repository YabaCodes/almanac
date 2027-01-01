import { test, expect } from "vitest";
import {
  builtIn,
  planOf,
  ownPlan,
  validPlan,
  applies,
  living,
  essentialsOn,
  habitsIn,
  routineOn,
  addHabit,
  changeHabit,
  retireHabit,
  restoreHabit,
  saveBlock,
  removeBlock,
  savePillar,
  removePillar,
  saveGoal,
  removeGoal,
  PILLARS_MAX,
  // @ts-expect-error The unified workspace's modules are plain JavaScript.
} from "../../src/unified/plan.js";

// A small account definition in the shape the app is given: six pillars, ten
// goals and a rhythm whose blocks are tied to habits by their titles.
const block = (id: string, title: string, time: string, days?: number[]) => ({
  id,
  kind: "rhythm",
  title,
  data: { time, note: "note for " + title, ...(days ? { days } : {}) },
});
const bundle = () => ({
  plans: [
    ...Array.from({ length: 6 }, (_, j) => ({
      id: "pl" + j,
      kind: "pillar",
      title: "Pillar " + j,
      data: {
        subtitle: "About " + j,
        milestones: [{ id: "ms" + j, title: "First of " + j, done: false }],
      },
    })),
    ...Array.from({ length: 10 }, (_, j) => ({
      id: "g" + j,
      kind: "progress",
      title: "Goal " + j,
      data: { area: "Area " + j, quarter: "2027", note: "" },
    })),
    block("b9", "Lights out", "22:00"),
    block("b1", "Morning prayer", "05:45"),
    block("b2", "Morning movement", "06:00", [0, 2, 3, 4, 5, 6]),
    block("b3", "Get ready", "07:20"),
    block("b4", "Cook breakfast", "07:35", [1, 2, 3, 4, 5]),
    block("b5", "Bible reading", "08:00"),
    block("b6", "Work & commute", "08:30", [1, 2, 3, 4, 5]),
    block("b7", "German", "19:30"),
    block("b8", "Wind down", "21:00"),
  ],
});
const dayOf = (d: string) => new Date(d + "T12:00:00").getDay();
const span = (from: string, n: number) =>
  Array.from({ length: n }, (_, j) => {
    const t = new Date(from + "T12:00:00");
    t.setDate(t.getDate() + j);
    return (
      t.getFullYear() +
      "-" +
      String(t.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(t.getDate()).padStart(2, "0")
    );
  });
const habit = (plan: any, id: string) =>
  plan.habits.find((h: any) => h.id === id);

// ---- The built-in plan does what the fixed lists did ----

test("essentials are the five, with no workout on a Monday", () => {
  const plan = builtIn(bundle());
  for (const d of span("2027-03-01", 28)) {
    const was = [
      "am",
      ...(dayOf(d) !== 1 ? ["work"] : []),
      "read",
      "pm",
      "sleep",
    ];
    expect(essentialsOn(plan, d).slice().sort()).toEqual(was.sort());
  }
});

test("breakfast is for weekdays, meal prep for Sunday, the rest every day", () => {
  const plan = builtIn(bundle());
  for (const d of span("2027-03-01", 14)) {
    expect(applies(habit(plan, "breakfast"), d)).toBe(
      [1, 2, 3, 4, 5].includes(dayOf(d)),
    );
    expect(applies(habit(plan, "meal"), d)).toBe(dayOf(d) === 0);
    expect(applies(habit(plan, "work"), d)).toBe(dayOf(d) !== 1);
    expect(applies(habit(plan, "sugar"), d)).toBe(true);
  }
});

test("timed habits keep their weekly minutes and session length", () => {
  const plan = builtIn(bundle());
  expect(
    plan.habits
      .filter((h: any) => h.kind === "minutes")
      .map((h: any) => [h.id, h.target]),
  ).toEqual([
    ["german", 210],
    ["study", 180],
    ["build", 180],
  ]);
  expect(habit(plan, "german").session).toBe(30);
  expect(habit(plan, "sugar")).toMatchObject({ target: 5, floor: 4 });
});

test("the rhythm is in time order with each block tied to its habit", () => {
  const plan = builtIn(bundle());
  // A Wednesday.
  expect(
    routineOn(plan, "2027-03-17", false).map((r: any) => [
      r.time,
      r.title,
      r.k,
    ]),
  ).toEqual([
    ["05:45", "Morning prayer", "am"],
    ["06:00", "Morning movement", "work"],
    ["07:20", "Get ready", undefined],
    ["07:35", "Cook breakfast", "breakfast"],
    ["08:00", "Bible reading", "read"],
    ["08:30", "Work & commute", undefined],
    ["19:30", "German", "german"],
    ["21:00", "Wind down", "pm"],
    ["22:00", "Lights out", "sleep"],
  ]);
  // Monday has no workout block; Sunday no breakfast or commute.
  const titles = (d: string) =>
    routineOn(plan, d, false).map((r: any) => r.title);
  expect(titles("2027-03-15")).not.toContain("Morning movement");
  expect(titles("2027-03-14")).not.toContain("Cook breakfast");
  expect(titles("2027-03-14")).not.toContain("Work & commute");
});

test("a day off on a weekday follows Saturday's blocks and keeps due habits", () => {
  const plan = builtIn(bundle());
  const titles = (d: string, off: boolean) =>
    routineOn(plan, d, false, off).map((r: any) => r.title);
  // Friday January 1, 2027, a public holiday.
  const friday = titles("2027-01-01", false),
    holiday = titles("2027-01-01", true),
    saturday = titles("2027-01-02", false);
  expect(friday).toContain("Work & commute");
  expect(holiday).not.toContain("Work & commute");
  // Everything Saturday has is there, in time order.
  for (const t of saturday) expect(holiday).toContain(t);
  // A weekday habit is still due on the Friday, so its block stays tickable.
  expect(saturday).not.toContain("Cook breakfast");
  const kept = routineOn(plan, "2027-01-01", false, true).find(
    (r: any) => r.title === "Cook breakfast",
  );
  expect(kept?.k).toBe("breakfast");
  const times = routineOn(plan, "2027-01-01", false, true).map(
    (r: any) => r.time,
  );
  expect(times).toEqual(times.slice().sort());
  // No block is listed twice.
  expect(new Set(holiday).size).toBe(holiday.length);
  // A weekend day off changes nothing.
  expect(titles("2027-01-02", true)).toEqual(saturday);
});

test("a busy day drops the timed study blocks only", () => {
  const plan = builtIn(bundle());
  const busy = routineOn(plan, "2027-03-17", true).map((r: any) => r.title);
  expect(busy).not.toContain("German");
  expect(busy).toContain("Morning prayer");
  expect(busy).toHaveLength(8);
});

test("only the commute block shows its note in the day's list", () => {
  const plan = builtIn(bundle());
  const quiet = Object.fromEntries(
    routineOn(plan, "2027-03-17", false).map((r: any) => [r.title, r.quiet]),
  );
  expect(quiet["Work & commute"]).toBe(false);
  expect(quiet["Get ready"]).toBe(true);
  expect(quiet["Morning prayer"]).toBe(false);
});

test("goals sit under the pillars and habits they did by position", () => {
  const plan = builtIn(bundle());
  const under = plan.pillars.map((p: any) =>
    plan.goals.filter((g: any) => g.pillar === p.id).map((g: any) => g.key),
  );
  expect(under).toEqual([[0], [], [1], [2, 3, 4, 5, 6], [8, 9], [7]]);
  expect(plan.goals.map((g: any) => g.habit)).toEqual([
    null,
    null,
    "german",
    "study",
    "study",
    "build",
    null,
    null,
    null,
    null,
  ]);
  expect(plan.goals.map((g: any) => g.kind)).toEqual([
    "reading",
    "training",
    "progress",
    "progress",
    "aspiration",
    "progress",
    "progress",
    "countries",
    "progress",
    "progress",
  ]);
  expect(plan.pillars.map((p: any) => p.short)).toEqual([
    "Faith",
    "Finance",
    "Health",
    "Career",
    "Family",
    "Travel",
  ]);
});

// ---- Reading and writing the saved plan ----

test("the built-in plan is used until one is saved, and a broken one is ignored", () => {
  const b = bundle();
  expect(planOf({}, b)).toBe(planOf({ plan: null }, b));
  expect(planOf({ plan: { habits: "no" } }, b).habits).toHaveLength(11);
  const mine = structuredClone(builtIn(b));
  mine.habits = mine.habits.slice(0, 2);
  expect(planOf({ plan: mine }, b)).toBe(mine);
  expect(validPlan(mine)).toBe(true);
  expect(validPlan({ ...mine, pillars: [] })).toBe(false);
});

test("the first change saves a full copy and leaves the built-in plan alone", () => {
  const b = bundle(),
    x: any = { checks: {} };
  const plan = ownPlan(x, b);
  addHabit(plan, { title: "Stretch" }, "2027-03-17");
  expect(x.plan.habits).toHaveLength(12);
  expect(planOf({}, b).habits).toHaveLength(11);
  expect(ownPlan(x, b)).toBe(x.plan);
});

// ---- Habits over time ----

test("a new habit starts today and is not counted against earlier days", () => {
  const plan = builtIn(bundle());
  const h = addHabit(
    plan,
    { title: " Journal ", essential: true, days: [1, 2, 3, 4, 5, 6, 0] },
    "2027-03-17",
  );
  expect(h.title).toBe("Journal");
  expect(h.days).toBeNull();
  expect(living(h, "2027-03-16")).toBe(false);
  expect(essentialsOn(plan, "2027-03-16")).not.toContain(h.id);
  expect(essentialsOn(plan, "2027-03-17")).toContain(h.id);
});

test("making a habit supporting changes today, not the days before", () => {
  const plan = builtIn(bundle());
  changeHabit(plan, "pm", { title: "Evening prayer" }, "2027-03-17");
  expect(essentialsOn(plan, "2027-03-16")).toContain("pm");
  expect(essentialsOn(plan, "2027-03-17")).not.toContain("pm");
  // Changing its days later the same day keeps the rules from before today.
  changeHabit(
    plan,
    "pm",
    { title: "Evening prayer", essential: true, days: [0] },
    "2027-03-17",
  );
  expect(habit(plan, "pm").was).toHaveLength(1);
  expect(essentialsOn(plan, "2027-03-16")).toContain("pm");
  // A Sunday after the change counts; a weekday after it does not.
  expect(essentialsOn(plan, "2027-03-21")).toContain("pm");
  expect(essentialsOn(plan, "2027-03-18")).not.toContain("pm");
});

test("renaming a habit or changing its target leaves its history rules alone", () => {
  const plan = builtIn(bundle());
  changeHabit(plan, "sugar", { title: "No sweets", target: 4 }, "2027-03-17");
  expect(habit(plan, "sugar")).toMatchObject({ title: "No sweets", target: 4 });
  expect(habit(plan, "sugar").was).toBeUndefined();
  // The old lower bound belonged to the old target.
  expect(habit(plan, "sugar").floor).toBeUndefined();
});

test("a habit with history is retired and can come back without rewriting the gap", () => {
  const plan = builtIn(bundle()),
    x: any = { checks: { "2027-03-10": { pm: 1 } }, sessions: [] };
  expect(retireHabit(x, plan, "pm", "2027-03-17")).toBe("retired");
  expect(essentialsOn(plan, "2027-03-16")).toContain("pm");
  expect(essentialsOn(plan, "2027-03-17")).not.toContain("pm");
  // Still listed for a week it was part of, gone from a later one.
  expect(habitsIn(plan, span("2027-03-15", 7)).map((h: any) => h.id)).toContain(
    "pm",
  );
  expect(
    habitsIn(plan, span("2027-03-22", 7)).map((h: any) => h.id),
  ).not.toContain("pm");
  restoreHabit(plan, "pm", "2027-03-24");
  expect(essentialsOn(plan, "2027-03-16")).toContain("pm");
  expect(essentialsOn(plan, "2027-03-20")).not.toContain("pm");
  expect(essentialsOn(plan, "2027-03-24")).toContain("pm");
});

test("a habit added and never used is removed outright, with its links", () => {
  const plan = builtIn(bundle()),
    x: any = { checks: {}, sessions: [] };
  const h = addHabit(
    plan,
    { title: "Piano", kind: "minutes", target: 120 },
    "2027-03-17",
  );
  saveBlock(plan, { title: "Piano", time: "18:00", habit: h.id });
  const g = saveGoal(plan, { title: "Play a piece", habit: h.id });
  expect(g.habit).toBe(h.id);
  expect(retireHabit(x, plan, h.id, "2027-03-18")).toBe("removed");
  expect(habit(plan, h.id)).toBeUndefined();
  expect(plan.rhythm.find((b: any) => b.title === "Piano").habit).toBeNull();
  expect(plan.goals.at(-1).habit).toBeNull();
});

test("a built-in habit is retired, never deleted, so it can be restored", () => {
  const plan = builtIn(bundle()),
    x: any = { checks: {}, sessions: [] };
  expect(retireHabit(x, plan, "meal", "2027-03-17")).toBe("retired");
  expect(habit(plan, "meal").until).toBe("2027-03-17");
});

test("a retired habit's block stays in the day but can no longer be ticked", () => {
  const plan = builtIn(bundle()),
    x: any = { checks: { "2027-03-01": { am: 1 } }, sessions: [] };
  retireHabit(x, plan, "am", "2027-03-17");
  const row = routineOn(plan, "2027-03-17", false).find(
    (r: any) => r.title === "Morning prayer",
  );
  expect(row.k).toBeUndefined();
  expect(
    routineOn(plan, "2027-03-16", false).find(
      (r: any) => r.title === "Morning prayer",
    ).k,
  ).toBe("am");
});

test("habit entries are checked before they are saved", () => {
  const plan = builtIn(bundle());
  const add = (f: any) => () => addHabit(plan, f, "2027-03-17");
  expect(add({ title: "  " })).toThrow("name");
  expect(add({ title: "x".repeat(41) })).toThrow("40 characters");
  expect(add({ title: "german" })).toThrow("already have");
  expect(add({ title: "Run", days: [] })).toThrow("at least one day");
  expect(add({ title: "Run", target: 8 })).toThrow("between 1 and 7");
  expect(add({ title: "Read more", kind: "minutes" })).toThrow("minutes");
  expect(
    add({ title: "Read more", kind: "minutes", target: "90" }),
  ).not.toThrow();
  // A timed habit cannot be essential, and its kind does not change later.
  const h = addHabit(
    plan,
    { title: "Draw", kind: "minutes", target: 60, essential: true },
    "2027-03-17",
  );
  expect(h.essential).toBeUndefined();
  changeHabit(
    plan,
    h.id,
    { title: "Draw", kind: "check", target: 60 },
    "2027-03-18",
  );
  expect(habit(plan, h.id).kind).toBe("minutes");
});

// ---- The rhythm ----

test("a block is saved in time order and removed by id", () => {
  const plan = builtIn(bundle());
  const b = saveBlock(plan, {
    title: "Lunch walk",
    time: "12:30",
    days: [1, 3],
  });
  expect(plan.rhythm.map((r: any) => r.time)).toEqual(
    plan.rhythm
      .map((r: any) => r.time)
      .slice()
      .sort(),
  );
  expect(b).toMatchObject({ habit: null, days: [1, 3], note: "" });
  saveBlock(plan, {
    id: b.id,
    title: "Lunch walk",
    time: "04:30",
    days: [1, 3],
  });
  expect(plan.rhythm[0].id).toBe(b.id);
  removeBlock(plan, b.id);
  expect(plan.rhythm.some((r: any) => r.id === b.id)).toBe(false);
  expect(() => saveBlock(plan, { title: "Late", time: "25:00" })).toThrow(
    "time",
  );
  expect(() => saveBlock(plan, { title: "", time: "10:00" })).toThrow("name");
});

test("a hidden note stays hidden until it is rewritten", () => {
  const plan = builtIn(bundle());
  const old = plan.rhythm.find((r: any) => r.title === "Get ready");
  saveBlock(plan, { ...old, time: "07:10" });
  expect(plan.rhythm.find((r: any) => r.id === old.id).quiet).toBe(true);
  saveBlock(plan, { ...old, time: "07:10", note: "Pack the bag" });
  expect(plan.rhythm.find((r: any) => r.id === old.id).quiet).toBeUndefined();
});

test("a block cannot be tied to a retired habit", () => {
  const plan = builtIn(bundle()),
    x: any = { checks: { "2027-03-01": { am: 1 } }, sessions: [] };
  retireHabit(x, plan, "am", "2027-03-17");
  expect(
    saveBlock(plan, { title: "Quiet time", time: "05:30", habit: "am" }).habit,
  ).toBeNull();
});

// ---- Pillars ----

test("a pillar keeps the ticks of milestones that remain and drops the rest", () => {
  const plan = builtIn(bundle()),
    x: any = { milestones: { ms0: true, gone: true } };
  plan.pillars[0].milestones.push({
    id: "gone",
    title: "Old one",
    done: false,
  });
  savePillar(x, plan, {
    id: "pl0",
    title: "Faith and rest",
    short: "Faith",
    art: "faith",
    link: "reading",
    milestones: [{ id: "ms0", title: "First of 0" }, { title: "A new one" }],
  });
  const p = plan.pillars[0];
  expect(p.title).toBe("Faith and rest");
  expect(p.milestones.map((m: any) => m.title)).toEqual([
    "First of 0",
    "A new one",
  ]);
  expect(p.milestones[1].id).toMatch(/^ms_/);
  expect(x.milestones).toEqual({ ms0: true });
  // Its button keeps its wording while the label and target are unchanged.
  expect(p.cta).toBe("Daily reading");
  savePillar(x, plan, { ...p, short: "Spirit" });
  expect(plan.pillars[0].cta).toBeUndefined();
});

test("the map holds between three and eight pillars", () => {
  const plan = builtIn(bundle()),
    x: any = { milestones: {} };
  savePillar(x, plan, { title: "Craft" });
  savePillar(x, plan, { title: "Friends" });
  expect(plan.pillars).toHaveLength(PILLARS_MAX);
  expect(plan.pillars.at(-1)).toMatchObject({
    short: "Friends",
    link: "goals",
    art: "faith",
  });
  expect(() => savePillar(x, plan, { title: "One more" })).toThrow("up to 8");
  for (const p of plan.pillars.slice(3).map((v: any) => v.id))
    removePillar(x, plan, p);
  expect(plan.pillars).toHaveLength(3);
  expect(() => removePillar(x, plan, plan.pillars[0].id)).toThrow("at least 3");
});

test("removing a pillar leaves its goals in the list, under no pillar", () => {
  const plan = builtIn(bundle()),
    x: any = { milestones: { ms3: true } };
  removePillar(x, plan, "pl3");
  expect(plan.goals).toHaveLength(10);
  expect(plan.goals.filter((g: any) => g.pillar === "pl3")).toHaveLength(0);
  expect(plan.goals[2].pillar).toBeNull();
  expect(x.milestones).toEqual({});
});

// ---- Goals ----

test("an original goal keeps its key when edited; a new one is keyed by its id", () => {
  const plan = builtIn(bundle());
  const edited = saveGoal(plan, {
    key: 2,
    title: "Reach B1",
    pillar: "pl5",
    kind: "progress",
    habit: "german",
  });
  expect(edited).toMatchObject({
    id: "g2",
    key: 2,
    pillar: "pl5",
    habit: "german",
  });
  const added = saveGoal(plan, {
    title: "Run 10 km",
    pillar: "nope",
    habit: "sugar",
    kind: "odd",
  });
  expect(added.key).toBe(added.id);
  // An unknown pillar, a habit that is not timed and an unknown measure are dropped.
  expect(added).toMatchObject({ pillar: null, habit: null, kind: "progress" });
  expect(plan.goals).toHaveLength(11);
  expect(() => saveGoal(plan, { title: "" })).toThrow("name");
});

test("removing a goal clears its highlight and progress and frees its tasks", () => {
  const plan = builtIn(bundle()),
    x: any = {
      focus: [1, 3, 5],
      goals: { 3: 40, 5: 10 },
      tasks: [
        { id: "t1", goal: "g3" },
        { id: "t2", goal: "g5" },
      ],
    };
  removeGoal(x, plan, 3);
  expect(plan.goals.map((g: any) => g.key)).not.toContain(3);
  expect(x.focus).toEqual([1, 5]);
  expect(x.goals).toEqual({ 5: 10 });
  expect(x.tasks).toEqual([{ id: "t1" }, { id: "t2", goal: "g5" }]);
  // The others keep their keys, so their saved progress still finds them.
  expect(plan.goals.find((g: any) => g.key === 5).id).toBe("g5");
});
