import { expect, test } from "vitest";
import { makeState, TODAY } from "../e2e/workspace/account";
// @ts-expect-error Shared with the JS workspace.
import { allocation, planDraft, savePlan } from "../../src/unified/planner.js";
// @ts-expect-error Shared with the JS workspace.
import { trained, value } from "../../src/unified/domain.js";
// @ts-expect-error Shared with the JS workspace.
import { auditLedger, balances } from "../../src/unified/domain.js";

test("early salary follows its period, saved funds count once and bonuses do not inflate the plan", () => {
  const s = makeState();
  s.rows.push(
    {
      id: "pay",
      date: "2027-02-27",
      period: "2027-03",
      type: "income",
      cat: "Salary",
      amount: 53000,
      save: 3000,
      tithe: 5300,
      to: "salary",
    },
    {
      id: "bonus",
      date: TODAY,
      type: "income",
      cat: "Bonus",
      amount: 6000,
      to: "salary",
    },
    { id: "fund", date: TODAY, type: "allocate", to: "saving", amount: 1000 },
  );
  const original = structuredClone(s);
  const a = allocation(s, TODAY);
  expect(a.m.plan.salary).toBe(53000);
  expect(a.m.plan.tithe).toBe(5300);
  expect(a.protectedAmount).toBe(4000);
  expect(planDraft(s, TODAY, {}, 3000, false).left).toBe(a.left);
  expect(planDraft(s, TODAY, {}, 4500, false).left).toBe(a.left - 500);
  expect(planDraft(s, TODAY, {}, 53000, false).error).toContain("Over budget");
  expect(s).toEqual(original);
});

test("a split booking spends from shared pools and cannot be undercut by a draft", () => {
  const s = makeState();
  s.rows.push({
    id: "lunch",
    type: "expense",
    amount: 900,
    date: TODAY,
    cat: "grocery",
    split: { cat: "dining", amount: 300 },
    from: "salary",
  });
  for (const [k, v] of [
    ["food", 600],
    ["dating-social", 300],
  ] as const) {
    expect(planDraft(s, TODAY, { [k]: v - 1 }, 0, false).error).toContain(
      "below recorded",
    );
    expect(planDraft(s, TODAY, { [k]: v }, 0, false).error).toBe("");
  }
  expect(planDraft(s, TODAY, { grocery: 900 }, 0, false).error).toBeTruthy();
});

test("only changed recurring limits carry forward and each open month must fit", () => {
  const s = makeState();
  s.budgets = {
    "2027-02": { rent: 15000 },
    "2027-04": { rent: 11000 },
    "2027-05": { food: 6500 },
  };
  s.closed["2027-04"] = {};
  const plan = planDraft(s, TODAY, { rent: 13500, gas: 220 }, 1000, true);
  expect(plan.error).toBe("");
  expect(plan.budgets["2027-02"]).toEqual({ rent: 15000 });
  expect(plan.budgets["2027-03"]).toEqual({ rent: 13500, gas: 220 });
  expect(plan.budgets["2027-04"]).toEqual({ rent: 11000 });
  expect(plan.budgets["2027-05"]).toEqual({ rent: 13500, food: 6500 });
  expect(plan.budgets["2027-12"]).toEqual({ rent: 13500 });
  expect(plan.floors).toEqual({ "2027-03": 1000 });
  s.prefs.savingsFloor = { "2027-05": 11000 };
  expect(planDraft(s, TODAY, { rent: 13500 }, 0, true).error).toContain(
    "2027-05",
  );
  expect(planDraft(s, "2027-04-05", { rent: 9000 }, 0, true).error).toContain(
    "Reopen",
  );
});

test("only finished working sets lock the habit, independent of a manual recovery check", () => {
  const s = makeState();
  const session = (finished: number, kind: string) => ({
    date: TODAY,
    finished,
    items: [{ logs: [{ done: true, kind }] }],
  });
  s.sessions = [
    session(1, "warmup"),
    session(0, "normal"),
    session(2, "normal"),
    session(3, "normal"),
  ];
  s.sessions.pop();
  expect(value(s, TODAY, "work")).toBe(1);
  s.sessions.pop();
  expect(trained(s, TODAY)).toBe(false);
  expect(value(s, TODAY, "work")).toBe(0);
  s.checks[TODAY] = { work: 1 };
  expect(value(s, TODAY, "work")).toBe(1);
  expect(trained(s, TODAY)).toBe(false);
});

test("a 3,990 unplanned expense can be covered by an explicit savings release, once", () => {
  const s = makeState();
  const amount = allocation(s, TODAY).left;
  s.rows.push(
    {
      id: "pay",
      type: "income",
      cat: "Salary",
      date: TODAY,
      amount: 50000,
      tithe: 5000,
      save: amount,
      from: "salary",
    },
    {
      id: "app",
      type: "expense",
      cat: "development",
      date: TODAY,
      amount: 3990,
      from: "salary",
    },
  );
  const old = structuredClone(s);
  const before = balances(s);
  expect(allocation(s, TODAY).left).toBe(-3990);
  const target = amount - 3990;
  const p = planDraft(s, TODAY, {}, target, true, true);
  expect(p).toMatchObject({
    release: 3990,
    error: "",
    protectedAmount: target,
    left: 0,
  });
  expect(s).toEqual(old);
  expect(() => savePlan(s, TODAY, {}, target, false, 100)).toThrow(/changed/);
  expect(s).toEqual(old);
  savePlan(s, TODAY, {}, target, true, p.release);
  expect(s.rows.slice(0, 2)).toEqual(old.rows);
  expect(s.rows[2]).toMatchObject({
    type: "allocate",
    to: "saving",
    cat: "Release",
    amount: -3990,
    date: TODAY,
  });
  expect(s.prefs.savingsFloor).toEqual({ "2027-03": target });
  expect(balances(s)).toMatchObject({
    a: before.a,
    net: before.net,
    saving: before.saving - 3990,
    free: before.free + 3990,
  });
  expect(allocation(s, TODAY).left).toBe(0);
  expect(() => auditLedger(s)).not.toThrow();
  expect(() => savePlan(s, TODAY, {}, target, true, p.release)).toThrow(
    /changed/,
  );
  expect(s.rows).toHaveLength(3);
});
test("reducing just the savings floor posts nothing and locked months stay locked", () => {
  const s = makeState();
  s.prefs.savingsFloor = { "2027-03": 8000 };
  savePlan(s, TODAY, {}, 5000, false, 0);
  expect(s.rows).toEqual([]);
  expect(allocation(s, TODAY).protectedAmount).toBe(5000);
  s.closed["2027-03"] = {};
  expect(() => savePlan(s, TODAY, {}, 100, false, 0)).toThrow(/Reopen/);
  expect(s.prefs.savingsFloor["2027-03"]).toBe(5000);
});

test("whole-dollar allocations stay balanced around a fractional tithe", () => {
  const s = makeState();
  s.prefs.salary = 45003;
  const room = 45003 - 4500 - 33610;
  expect(allocation(s, TODAY).left).toBe(room);
  for (const delta of [-1, 0, 1]) {
    const p = planDraft(s, TODAY, {}, room - delta, false, true);
    expect(p.left).toBe(delta);
    expect(!!p.error).toBe(delta < 0);
  }
  savePlan(s, TODAY, {}, room, false, 0);
  expect(allocation(s, TODAY).left).toBe(0);
  expect(s.rows).toHaveLength(0);
});
