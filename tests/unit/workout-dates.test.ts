import { expect, test } from "vitest";
import { makeState } from "../e2e/workspace/account";
// @ts-expect-error Shared JS domain.
import * as domain from "../../src/unified/domain.js";
// @ts-expect-error Shared JS metrics.
import { strengthSeries } from "../../src/unified/trends.js";

const { missedWorkouts, sessionForPlan, trainingWeek, value } = domain;
const sun = "2027-03-21",
  mon = "2027-03-22";
const session = {
  date: mon,
  plannedDate: sun,
  finished: 1,
  items: [{ logs: [{ done: true, kind: "normal" }] }],
};
test("a moved slot stays attached to the plan but only earns credit in the actual week", () => {
  const s = makeState();
  s.programs[0].days[2].weekday = 0;
  expect(missedWorkouts(s, mon)[0].date).toBe(sun);
  s.active = { ...session, finished: undefined };
  expect(missedWorkouts(s, mon).some((x: any) => x.date === sun)).toBe(false);
  expect(value(s, mon, "work")).toBe(0);
  delete s.active;
  s.sessions.push(session);
  expect(sessionForPlan(s, sun)).toBe(session);
  expect(sessionForPlan(s, mon)).toBeUndefined();
  expect(missedWorkouts(s, mon).some((x: any) => x.date === sun)).toBe(false);
  expect(value(s, sun, "work")).toBe(0);
  expect(value(s, mon, "work")).toBe(1);
  expect(trainingWeek(s, sun)).toMatchObject({
    strengthDays: 0,
    activeDays: 0,
  });
  expect(trainingWeek(s, mon)).toMatchObject({
    strengthDays: 1,
    activeDays: 1,
    target: 3,
  });
  expect(strengthSeries(s, 4, mon).slice(-2)).toMatchObject([
    { n: 0, of: 4 },
    { n: 1, of: 4 },
  ]);
  s.sessions.pop();
  expect(missedWorkouts(s, mon)[0].date).toBe(sun);
  expect(value(s, mon, "work")).toBe(0);
});
test("manual cardio, linked sessions and old records count unique days", () => {
  const s = makeState();
  s.checks[mon] = { work: 1 };
  expect(trainingWeek(s, mon)).toMatchObject({
    strengthDays: 0,
    activeDays: 1,
  });
  const old = { date: mon, finished: 1, items: session.items };
  s.sessions.push(old, session);
  expect(sessionForPlan(s, mon)).toBe(old);
  expect(trainingWeek(s, mon)).toMatchObject({
    strengthDays: 1,
    activeDays: 1,
  });
  expect(strengthSeries(s, 3, mon).at(-1).n).toBe(1);
});
