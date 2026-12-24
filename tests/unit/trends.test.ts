import { beforeEach, expect, test } from "vitest";
// @ts-expect-error plain JS module
import { setYear } from "../../src/unified/domain.js";
import {
  weeksBack,
  habitSeries,
  essentialSeries,
  bodySeries,
  trendScale,
  firstEntry,
  since,
  // @ts-expect-error The unified workspace's modules are plain JavaScript.
} from "../../src/unified/trends.js";

const day = (id: string, over = {}) => ({
  id,
  title: id,
  kind: "check",
  essential: true,
  ...over,
});
const blank = () => ({
  checks: {} as Record<string, Record<string, number>>,
  sessions: [] as unknown[],
});

beforeEach(() => setYear(2027, true));

test("weeksBack lists whole weeks oldest first and stops the last one at the chosen day", () => {
  const w = weeksBack("2027-03-17", 3);
  expect(w.map((x: { from: string }) => x.from)).toEqual([
    "2027-03-01",
    "2027-03-08",
    "2027-03-15",
  ]);
  expect(w[0].days).toHaveLength(7);
  expect(w[2].days).toEqual(["2027-03-15", "2027-03-16", "2027-03-17"]);
  expect(w[2].partial).toBe(true);
  expect(w[1].partial).toBe(false);
});

test("weeksBack never reaches before the first day the app takes entries", () => {
  const w = weeksBack("2026-12-09", 12);
  expect(w[0].from).toBe("2026-11-30");
  expect(w[0].days[0]).toBe("2026-12-01");
  expect(w).toHaveLength(2);
});

test("a daily habit is counted against the days it applies to", () => {
  const s = blank();
  for (const d of ["2027-03-08", "2027-03-09", "2027-03-10", "2027-03-15"])
    s.checks[d] = { am: 1 };
  const out = habitSeries(s, day("am"), "2027-03-17", 2);
  expect(out.map((p: { n: number; of: number }) => [p.n, p.of])).toEqual([
    [3, 7],
    [1, 3],
  ]);
  expect(out[0].rate).toBeCloseTo(3 / 7);
  expect(out[1].rate).toBeCloseTo(1 / 3);
});

test("a weekday habit is due on its weekdays only", () => {
  const s = blank();
  s.checks["2027-03-08"] = { cook: 1 };
  const out = habitSeries(
    s,
    day("cook", { days: [1, 2, 3, 4, 5] }),
    "2027-03-14",
    1,
  );
  expect([out[0].n, out[0].of]).toEqual([1, 5]);
});

test("a habit with a weekly target is measured against the target, and never above 100%", () => {
  const s = blank();
  for (let j = 8; j <= 14; j++)
    s.checks["2027-03-" + String(j).padStart(2, "0")] = { sugar: 1 };
  const out = habitSeries(
    s,
    day("sugar", { target: 5, essential: false }),
    "2027-03-14",
    1,
  );
  expect([out[0].n, out[0].of, out[0].rate]).toEqual([7, 5, 1]);
});

test("a minutes habit adds up minutes against its weekly target", () => {
  const s = blank();
  s.checks["2027-03-09"] = { german: 30 };
  s.checks["2027-03-11"] = { german: 75 };
  const out = habitSeries(
    s,
    day("german", { kind: "minutes", target: 210, essential: false }),
    "2027-03-14",
    1,
  );
  expect([out[0].n, out[0].of]).toEqual([105, 210]);
  expect(out[0].rate).toBeCloseTo(0.5);
});

test("weeks before a habit existed are left out", () => {
  const s = blank();
  s.checks["2027-03-16"] = { run: 1 };
  const out = habitSeries(
    s,
    day("run", { from: "2027-03-15" }),
    "2027-03-17",
    4,
  );
  expect(out).toHaveLength(1);
  expect(out[0].from).toBe("2027-03-15");
});

test("essentials are counted day by day across every essential habit", () => {
  const s = blank();
  s.checks["2027-03-08"] = { am: 1, pm: 1 };
  s.checks["2027-03-09"] = { am: 1 };
  const plan = {
    habits: [day("am"), day("pm"), day("extra", { essential: false })],
  };
  const out = essentialSeries(s, plan, "2027-03-09", 1);
  expect([out[0].n, out[0].of]).toEqual([3, 4]);
  expect(out[0].rate).toBeCloseTo(0.75);
});

test("body measurements come out in date order, skipping blanks", () => {
  const m = [
    { date: "2027-03-07", kg: "66.9", waist: "83.5", fat: "" },
    { date: "2027-01-03", kg: "68", waist: "85", fat: "17.5" },
    { date: "2027-02-07", kg: "67.4", waist: "", fat: null },
  ];
  expect(bodySeries(m, "kg")).toEqual([
    { date: "2027-01-03", v: 68 },
    { date: "2027-02-07", v: 67.4 },
    { date: "2027-03-07", v: 66.9 },
  ]);
  expect(bodySeries(m, "waist").map((p: { v: number }) => p.v)).toEqual([
    85, 83.5,
  ]);
  expect(bodySeries(m, "fat")).toEqual([{ date: "2027-01-03", v: 17.5 }]);
});

test("the chart scale gives round bounds with room around the values", () => {
  expect(trendScale([66.9, 67.4, 68])).toEqual({
    lo: 66,
    hi: 69,
    ticks: [66, 67.5, 69],
  });
  expect(trendScale([70, 70])).toEqual({ lo: 69, hi: 71, ticks: [69, 70, 71] });
  const wide = trendScale([52.5, 78.8]);
  expect(wide.lo).toBeLessThanOrEqual(52.5);
  expect(wide.hi).toBeGreaterThanOrEqual(78.8);
  expect(wide.ticks).toHaveLength(3);
});

test("a chart starts at the week of the first entry, and is empty before any", () => {
  const s = blank();
  expect(firstEntry(s)).toBeNull();
  expect(
    since(habitSeries(s, day("am"), "2027-03-17", 4), firstEntry(s)),
  ).toEqual([]);
  s.checks["2027-03-10"] = { am: 0 };
  expect(firstEntry(s)).toBeNull();
  s.checks["2027-03-11"] = { am: 1 };
  s.sessions.push({ date: "2027-03-12" });
  expect(firstEntry(s)).toBe("2027-03-11");
  const out = since(habitSeries(s, day("am"), "2027-03-17", 4), firstEntry(s));
  expect(out.map((w: { from: string }) => w.from)).toEqual([
    "2027-03-08",
    "2027-03-15",
  ]);
});
