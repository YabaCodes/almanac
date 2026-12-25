import { expect, test } from "vitest";
import {
  canon,
  nameOf,
  split,
  merge,
  refsOf,
  unheld,
  // @ts-expect-error The unified workspace's modules are plain JavaScript.
} from "../../src/unified/workouts.js";
import { reordered } from "./fakeAccountServer";

const workout = (id: string, extra = {}) => ({
  id,
  date: "2027-01-04",
  title: "Legs",
  status: "Complete",
  items: [
    {
      id: "i1",
      exerciseId: "squat",
      log: [
        { kg: 80, reps: 5 },
        { kg: 82.5, reps: 5 },
      ],
    },
  ],
  ...extra,
});
const account = (sessions: unknown[]) => ({
  version: 1,
  rev: 3,
  rows: [{ id: "r1" }],
  prefs: { salary: 1 },
  sessions,
});

test("a workout has the same name whatever order its keys are in", async () => {
  const a = workout("s1");
  expect(canon(reordered(a))).toBe(canon(a));
  expect(await nameOf(reordered(a))).toBe(await nameOf(a));
  expect(await nameOf(a)).toMatch(/^[0-9a-f]{24}$/);
});

test("any change to a workout gives it another name", async () => {
  const a = workout("s1"),
    b = workout("s1");
  b.items[0].log[1].reps = 6;
  expect(await nameOf(b)).not.toBe(await nameOf(a));
  // The same content under another id is another workout.
  expect(await nameOf(workout("s2"))).not.toBe(await nameOf(a));
  // And back again is the first name again.
  b.items[0].log[1].reps = 5;
  expect(await nameOf(b)).toBe(await nameOf(a));
});

test("the document that is sent carries the names, in order, and no workouts", async () => {
  const raw = account([workout("s1"), workout("s2", { title: "Back" })]);
  const cut = await split(raw);
  expect(cut.payload.sessions).toEqual([]);
  expect(cut.payload.workouts.version).toBe(1);
  expect(cut.payload.workouts.refs.map((r: string[]) => r[0])).toEqual([
    "s1",
    "s2",
  ]);
  expect(cut.payload.rows).toEqual(raw.rows);
  expect([...cut.bodies.values()]).toEqual(raw.sessions);
  // The account on the device is untouched.
  expect(raw.sessions).toHaveLength(2);
  expect("workouts" in raw).toBe(false);
});

test("splitting and putting back gives the same account, after the server has reordered everything", async () => {
  const raw = account([
    workout("s1"),
    workout("s2", { title: "Back" }),
    workout("s3", { status: "Active" }),
  ]);
  const cut = await split(raw);
  const bodies = new Map(
    [...cut.bodies].map(([name, body]) => [name, reordered(body)]),
  );
  const back = merge(reordered(cut.payload), bodies);
  expect(back).toEqual(raw);
  expect("workouts" in back).toBe(false);
  // And it splits to the same names again, so nothing is sent twice.
  expect((await split(back)).refs).toEqual(cut.refs);
});

test("an account with no workouts, or workouts that cannot be told apart, is sent as it is", async () => {
  expect((await split(account([]))).payload).toEqual(account([]));
  const twins = account([workout("s1"), workout("s1")]);
  const cut = await split(twins);
  expect(cut.refs).toEqual([]);
  expect(cut.payload).toEqual(twins);
  const nameless = account([{ date: "2027-01-04" }]);
  expect((await split(nameless)).payload).toEqual(nameless);
});

test("a workout an older copy of the app left in the document is kept, after the named ones", async () => {
  const cut = await split(account([workout("s1"), workout("s2")]));
  const late = workout("s9", { title: "Logged on the old phone" });
  const doc = { ...cut.payload, sessions: [late] };
  const back = merge(doc, cut.bodies);
  expect(back.sessions.map((t: { id: string }) => t.id)).toEqual([
    "s1",
    "s2",
    "s9",
  ]);
  // Sent on from here, all three are named and the document holds none.
  const again = await split(back);
  expect(again.payload.sessions).toEqual([]);
  expect(again.refs.map((r: string[]) => r[0])).toEqual(["s1", "s2", "s9"]);
});

test("a missing workout, or a list that cannot be read, is an error and never a shorter account", async () => {
  const cut = await split(account([workout("s1"), workout("s2")]));
  const one = new Map([...cut.bodies].slice(0, 1));
  expect(() => merge(cut.payload, one)).toThrow("missing");
  // A row that holds some other workout is not accepted in its place.
  const wrong = new Map(cut.bodies);
  wrong.set(cut.refs[1][1], workout("s7"));
  expect(() => merge(cut.payload, wrong)).toThrow("missing");
  for (const bad of [
    { version: 2, refs: [] },
    { version: 1, refs: "x" },
    { version: 1, refs: [["s1", "nope"]] },
    { version: 1, refs: [[1, "a".repeat(24)]] },
  ])
    expect(() => refsOf({ workouts: bad })).toThrow("cannot be read");
  expect(refsOf({ sessions: [] })).toEqual([]);
});

test("only the workouts this device does not already hold are asked for", async () => {
  const first = account([workout("s1"), workout("s2")]);
  const was = await split(first);
  const held = { up: Object.fromEntries(was.refs), sessions: first.sessions };
  // Another device edited the second and added a third.
  const now = await split(
    account([workout("s1"), workout("s2", { title: "Edited" }), workout("s3")]),
  );
  const { have, need } = unheld(now.payload, held);
  expect(need).toEqual([now.refs[1][1], now.refs[2][1]]);
  expect([...have.keys()]).toEqual([now.refs[0][1]]);
  // With nothing held, everything is asked for.
  expect(unheld(now.payload, null).need).toHaveLength(3);
});
