import { test, expect } from "vitest";
import {
  START,
  END,
  LEAD,
  inRange,
  fy,
  removeTrip,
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

test("the atlas's own pinned trips cannot be removed", () => {
  const x = atlas();
  expect(() => removeTrip(x, "pin0")).toThrow("part of your atlas");
  expect(x.trips).toHaveLength(pinnedTrips + 2);
});

test("removing a trip that is already gone changes nothing", () => {
  const x = atlas();
  removeTrip(x, "nope");
  expect(x.trips).toHaveLength(pinnedTrips + 2);
});
