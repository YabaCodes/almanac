import { test, expect } from "vitest";
// @ts-expect-error The unified workspace's calculations are plain JavaScript.
import { calc } from "../../src/unified/domain.js";

const cat = (
  id: string,
  ruleType: string,
  defaultAmount: number,
  sort: number,
) => ({
  id,
  name: id,
  ruleType,
  defaultAmount,
  active: true,
  sort,
});
const state = (rows: Record<string, unknown>[] = []) => ({
  accounts: [{ id: "salary", name: "Salary Account", value: 0 }],
  rows,
  closed: {} as Record<string, unknown>,
  budgets: {},
  asset: 0,
  bonus: {},
  trips: [],
  prefs: { salary: 60000, rates: { utility: {}, annual: {} } },
  cats: [
    cat("tithe", "percentage", 10, 1),
    cat("rent", "fixed", 15000, 2),
    cat("food", "cap", 9000, 3),
    cat("buffer", "buffer", 2000, 4),
  ],
});
const pay = (
  id: string,
  amount: number,
  date = "2027-03-05",
  cat = "Salary",
) => ({
  id,
  type: "income",
  cat,
  from: "salary",
  date,
  amount,
  tithe: Math.round(amount / 10),
  save: 0,
});

test("before payday the plan runs on the expected salary", () => {
  const { plan } = calc(state(), "2027-03-10");
  expect(plan.salary).toBe(60000);
  expect(plan.tithe).toBe(6000);
  expect(plan.immediateWealth).toBe(60000 - 6000 - 15000 - 9000 - 2000);
});

test("once the salary is recorded the plan uses that exact amount", () => {
  const { plan } = calc(state([pay("i1", 63450)]), "2027-03-10");
  expect(plan.salary).toBe(63450);
  expect(plan.tithe).toBe(6345);
  expect(plan.immediateWealth).toBe(63450 - 6345 - 15000 - 9000 - 2000);
  // Limits and bills are fixed amounts and do not move with the salary.
  expect(plan.fixed).toBe(15000);
  expect(plan.caps).toBe(9000);
});

test("two salary deposits in a month are added together", () => {
  const { plan } = calc(
    state([pay("i1", 30000), pay("i2", 31000, "2027-03-20")]),
    "2027-03-25",
  );
  expect(plan.salary).toBe(61000);
  expect(plan.tithe).toBe(6100);
});

test("a salary recorded in one month leaves the other months on the expected one", () => {
  const s = state([pay("i1", 63450)]);
  expect(calc(s, "2027-04-10").plan.salary).toBe(60000);
  expect(calc(s, "2027-02-10").plan.salary).toBe(60000);
});

test("a bonus does not change the salary the plan is built on", () => {
  const { plan } = calc(
    state([pay("b1", 40000, "2027-03-08", "Bonus")]),
    "2027-03-10",
  );
  expect(plan.salary).toBe(60000);
});

test("a closed month keeps the plan it was closed with", () => {
  const s = state([pay("i1", 63450)]);
  const frozen = calc(s, "2027-03-10").plan;
  s.closed["2027-03"] = { plan: { ...frozen, salary: 1 } };
  expect(calc(s, "2027-03-10").plan.salary).toBe(1);
});
