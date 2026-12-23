import { test, expect } from "vitest";
// @ts-expect-error The unified workspace's calculations are plain JavaScript.
import { muscleVolume, heatLevel } from "../../src/unified/domain.js";

const muscles = [
  { id: "chest", name: "Chest" },
  { id: "triceps", name: "Triceps" },
  { id: "quads", name: "Quads" },
];
const bench = {
  id: "bench",
  primaryMuscle: "chest",
  secondaryMuscles: ["triceps"],
};
const squat = { id: "squat", primaryMuscle: "quads", secondaryMuscles: [] };
const set = (over = {}) => ({ done: true, kind: "work", ...over });
const session = (date: string, ex: object, logs: object[]) => ({
  date,
  items: [{ ex, logs }],
});

const counts = (v: { id: string; count: number }[]) =>
  Object.fromEntries(v.map((m) => [m.id, m.count]));

test("a set counts once for its primary muscle and a share for each secondary one", () => {
  const sessions = [session("2027-03-16", bench, [set(), set(), set()])];
  expect(
    counts(muscleVolume(sessions, muscles, "2027-03-15", "2027-03-21", 0.5)),
  ).toEqual({
    chest: 3,
    triceps: 1.5,
    quads: 0,
  });
});

test("warm-up sets and sets not done are left out", () => {
  const sessions = [
    session("2027-03-16", squat, [
      set({ kind: "warmup" }),
      set({ done: false }),
      set(),
    ]),
  ];
  expect(
    counts(muscleVolume(sessions, muscles, "2027-03-15", "2027-03-21", 0.5))
      .quads,
  ).toBe(1);
});

test("the period includes both its first and last day and nothing outside", () => {
  const sessions = [
    session("2027-03-14", squat, [set()]),
    session("2027-03-15", squat, [set()]),
    session("2027-03-21", squat, [set()]),
    session("2027-03-22", squat, [set()]),
  ];
  expect(
    counts(muscleVolume(sessions, muscles, "2027-03-15", "2027-03-21", 0.5))
      .quads,
  ).toBe(2);
});

test("every muscle is returned, with its own fields kept", () => {
  const out = muscleVolume([], muscles, "2027-03-15", "2027-03-21", 0.5);
  expect(out.map((m: { name: string }) => m.name)).toEqual([
    "Chest",
    "Triceps",
    "Quads",
  ]);
  expect(out.every((m: { count: number }) => m.count === 0)).toBe(true);
});

test("heat steps run from untrained to the most-worked muscle", () => {
  expect(heatLevel(0, 20)).toBe(0);
  expect(heatLevel(1, 20)).toBe(1);
  expect(heatLevel(8, 20)).toBe(2);
  expect(heatLevel(15, 20)).toBe(3);
  expect(heatLevel(20, 20)).toBe(3);
});

test("with nothing trained there is no heat", () => {
  expect(heatLevel(0, 0)).toBe(0);
  expect(heatLevel(undefined, 0)).toBe(0);
});
