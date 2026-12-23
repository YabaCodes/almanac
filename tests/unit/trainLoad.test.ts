import { test, expect } from "vitest";
// @ts-expect-error The unified workspace's calculations are plain JavaScript.
import { nextLoad, liftedKg } from "../../src/unified/domain.js";

const item = { sets: 2, max: 10 };
const done = (weight: unknown, reps: number) => ({
  done: true,
  kind: "normal",
  weight,
  reps,
  rir: "",
});

test("a weighted lift that hit every rep moves up by its increment", () => {
  const ex = { trackingType: "weight_reps", incrementKg: 2.5 };
  expect(nextLoad(ex, [done("40", 10), done("40", 10)], item)).toBe(42.5);
});

test("a weighted lift that missed reps keeps its load", () => {
  const ex = { trackingType: "weight_reps", incrementKg: 2.5 };
  expect(nextLoad(ex, [done("40", 10), done("40", 8)], item)).toBe(40);
});

test("exercises that track no load never suggest one", () => {
  const sets = [done("", 12), done("", 12)];
  expect(
    nextLoad({ trackingType: "reps_only", incrementKg: 0 }, sets, item),
  ).toBeNull();
  expect(
    nextLoad({ trackingType: "duration", incrementKg: 0 }, sets, item),
  ).toBeNull();
});

test("a bodyweight lift with no load entered suggests nothing until it is earned", () => {
  const ex = { trackingType: "bodyweight_added", incrementKg: 2.5 };
  expect(nextLoad(ex, [done("", 10), done("", 7)], item)).toBeNull();
  expect(nextLoad(ex, [done("", 10), done("", 10)], item)).toBe(2.5);
});

test("lifted weight counts load times reps, and only where both are a lift", () => {
  const set = (trackingType: string, weight: number, reps: number) => ({
    ex: { trackingType },
    weight,
    reps,
  });
  expect(
    liftedKg([
      set("weight_reps", 60, 8),
      set("bodyweight_added", 10, 6),
      set("weight_duration", 25, 60),
      set("assisted_bodyweight", 30, 8),
      set("reps_only", 0, 15),
    ]),
  ).toBe(540);
});
