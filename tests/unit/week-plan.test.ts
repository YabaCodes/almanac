import { expect, test } from "vitest";
import { makeState, TODAY } from "../e2e/workspace/account";
// @ts-expect-error Shared with the JS workspace.
import { weeklyPlan } from "../../src/unified/week.js";

const plan = {
  habits: ["german", "study", "build", "music"].map((id) => ({
    id,
    title: id,
    kind: "minutes",
    target: 90,
  })),
  rhythm: [
    {
      id: "custom",
      habit: "music",
      days: [4],
      title: "Practice",
      time: "18:00",
    },
  ],
};
test("switching schedules leaves custom habits, the saved plan and prior logs alone", () => {
  const s = makeState(),
    original = structuredClone({ s, plan });
  const targets = (name: string) =>
    weeklyPlan(s, plan, TODAY, name).time.map(
      (h: { target: number }) => h.target,
    );
  expect(targets("Regular")).toEqual([90, 120, 90, 90]);
  expect(targets("Busy")).toEqual([30, 45, 0, 90]);
  expect(targets("Exam")).toEqual([90, 210, 0, 90]);
  expect({ s, plan }).toEqual(original);
});
test("a Taiwan holiday borrows Saturday's blocks once and a busy day clears them", () => {
  const s = makeState();
  const date = "2027-06-09";
  const blocks = () =>
    weeklyPlan(s, plan, date, "Regular").rows[2].map((r: { k: string }) => r.k);
  expect(blocks()).toEqual(["german", "build"]);
  s.exceptions = { ...s.exceptions, [date]: true };
  expect(blocks()).toEqual([]);
});
