import { test, expect } from "vitest";
import {
  START,
  END,
  LEAD,
  inRange,
  fy,
  removeTrip,
  pinOf,
  tripRelease,
  visitedCount,
  pinnedTrips,
  // @ts-expect-error The unified workspace's calculations are plain JavaScript.
} from "../../src/unified/domain.js";

test("the app takes days from the run-in month to the end of the plan year", () => {
  expect(inRange("2026-12-23")).toBe(true);
  expect(inRange(LEAD)).toBe(true);
  expect(inRange(START)).toBe(true);
  expect(inRange(END)).toBe(true);
  expect(inRange("2026-11-30")).toBe(false);
  expect(inRange("2028-01-01")).toBe(false);
  expect(inRange("")).toBe(false);
  expect(inRange(undefined)).toBe(false);
});

test("a run-in day budgets as the first day of the plan year", () => {
  expect(fy("2026-12-23")).toBe("2027-01-01");
  expect(fy("2027-01-01")).toBe("2027-01-01");
  expect(fy("2027-06-15")).toBe("2027-06-15");
});

const atlas = () => ({
  trips: [
    ...Array.from({ length: pinnedTrips }, (_, j) => ({ id: "pin" + j })),
    { id: "mine" },
    { id: "other" },
  ],
  rows: [{ id: "r1", trip: "other" }, { id: "r2" }],
});

test("an added trip with nothing linked to it is removed", () => {
  const x = atlas();
  removeTrip(x, "mine");
  expect(x.trips.map((t) => t.id)).toEqual([
    "pin0",
    "pin1",
    "pin2",
    "pin3",
    "other",
  ]);
  expect(x.rows).toHaveLength(2);
});

test("a trip with linked expenses is kept until they are unlinked", () => {
  const x = atlas();
  expect(() => removeTrip(x, "other")).toThrow("1 expense first");
  expect(x.trips).toHaveLength(pinnedTrips + 2);
  x.rows[0].trip = undefined;
  removeTrip(x, "other");
  expect(x.trips).toHaveLength(pinnedTrips + 1);
});

test("an original trip can be removed, and the others keep their places on the map", () => {
  const x = atlas();
  expect(x.trips.map((t) => pinOf(x, t))).toEqual([0, 1, 2, 3, null, null]);
  removeTrip(x, "pin1");
  expect(x.trips.map((t) => t.id)).toEqual([
    "pin0",
    "pin2",
    "pin3",
    "mine",
    "other",
  ]);
  // Without the written-down places, "mine" would have slid into the fourth.
  expect(x.trips.map((t) => pinOf(x, t))).toEqual([0, 2, 3, null, null]);
});

test("with every original gone, later trips still hold no fixed place", () => {
  const x = atlas();
  x.rows = [];
  for (const k of ["pin0", "pin1", "pin2", "pin3"]) removeTrip(x, k);
  x.trips.push({ id: "new", pin: false } as never);
  expect(x.trips.map((t) => pinOf(x, t))).toEqual([null, null, null]);
});

// A trip with a budget of its own, as the family visit has.
const funded = (rows: Record<string, unknown>[] = []) => ({
  trips: [
    { id: "work" },
    { id: "visit", purpose: "ethiopia" },
    { id: "third" },
    { id: "home" },
  ],
  rows,
  prefs: { special: { ethiopia: 60000, parents: 20000 } },
});

test("removing a trip releases its unspent budget from the forecast", () => {
  const x = funded();
  expect(tripRelease(x, x.trips[1])).toBe(60000);
  removeTrip(x, "visit");
  expect(x.prefs.special).toEqual({ ethiopia: 0, parents: 20000 });
});

test("what the trip already cost stays as its plan", () => {
  const x = funded([
    {
      id: "e1",
      type: "expense",
      cat: "ethiopia",
      date: "2027-02-10",
      amount: 18500,
    },
  ]);
  expect(tripRelease(x, x.trips[1])).toBe(41500);
  removeTrip(x, "visit");
  expect(x.prefs.special.ethiopia).toBe(18500);
});

test("a trip without a budget of its own releases nothing", () => {
  const x = funded();
  expect(tripRelease(x, x.trips[0])).toBe(0);
  removeTrip(x, "work");
  expect(x.prefs.special).toEqual({ ethiopia: 60000, parents: 20000 });
});

test("visited countries count the places abroad, not home, and added trips by country", () => {
  const x = {
    trips: [
      { id: "a", visited: true },
      { id: "b" },
      { id: "c", visited: true },
      { id: "home", visited: true },
      { id: "j1", pin: false, visited: true, country: "Japan" },
      { id: "j2", pin: false, visited: true, country: "Japan" },
      { id: "wish", pin: false, country: "Kenya" },
    ],
  };
  expect(visitedCount(x)).toBe(3);
  removeTrip({ ...x, rows: [], prefs: {} } as never, "nope");
  x.trips[1].visited = true;
  expect(visitedCount(x)).toBe(4);
});

test("removing a trip that is already gone changes nothing", () => {
  const x = atlas();
  removeTrip(x, "nope");
  expect(x.trips).toHaveLength(pinnedTrips + 2);
});
