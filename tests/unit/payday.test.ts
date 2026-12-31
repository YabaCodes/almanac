import { test, expect, afterEach } from "vitest";
// @ts-expect-error The unified workspace's calculations are plain JavaScript.
import * as domain from "../../src/unified/domain.js";

const d = domain as any;
afterEach(() => d.setYear(d.FIRST_YEAR));

// Pay day: a salary that arrives in the last seven days of a month is the
// next month's salary. The cash is in the account on the day it arrived;
// its tithe, savings and budget belong to the month it is for.

const cat = (
  id: string,
  ruleType: string,
  defaultAmount: number,
  sort: number,
) => ({ id, name: id, ruleType, defaultAmount, active: true, sort });
const account = () => ({
  accounts: [
    { id: "salary", name: "Current account", value: 20000 },
    { id: "saving", name: "Savings account", value: 30000 },
  ],
  openSaved: 10000,
  openTithe: 0,
  rows: [] as Record<string, unknown>[],
  closed: {} as Record<string, unknown>,
  budgets: {},
  asset: 0,
  bonus: {},
  trips: [],
  prefs: {
    salary: 60000,
    target: 200000,
    rates: { utility: {}, annual: {}, months: {} },
  },
  cats: [
    cat("tithe", "percentage", 10, 1),
    cat("rent", "fixed", 15000, 2),
    cat("food", "cap", 9000, 3),
  ],
});
const salary = (
  id: string,
  date: string,
  amount: number,
  save: number,
  period?: string,
) => ({
  id,
  type: "income",
  cat: "Salary",
  from: "salary",
  date,
  amount,
  save,
  note: "",
  ...(period ? { period } : {}),
});
const spend = (id: string, date: string, amount: number) => ({
  id,
  type: "expense",
  cat: "food",
  from: "salary",
  date,
  amount,
});
// January's salary on the 1st, some spending, and February's salary: either
// on January 31 under the rule, or on February 1 the plain way.
const withFeb = (feb: Record<string, unknown> | null) => {
  const s = account();
  for (const r of [
    salary("jan", "2027-01-01", 50000, 8000),
    spend("e1", "2027-01-12", 2400),
    spend("e2", "2027-01-30", 600),
    ...(feb ? [feb] : []),
  ])
    d.post(s, r);
  return s;
};
const early = () =>
    withFeb(salary("feb", "2027-01-31", 52000, 9000, "2027-02")),
  plain = () => withFeb(salary("feb", "2027-02-01", 52000, 9000)),
  none = () => withFeb(null);

test("the last seven days of a month are pay days for the next one", () => {
  expect(d.salaryMonth("2027-01-24")).toBe("2027-01");
  expect(d.salaryMonth("2027-01-25")).toBe("2027-02");
  expect(d.salaryMonth("2027-01-31")).toBe("2027-02");
  expect(d.salaryMonth("2027-02-21")).toBe("2027-02");
  expect(d.salaryMonth("2027-02-22")).toBe("2027-03");
  // A leap February is a day longer.
  expect(d.salaryMonth("2028-02-22")).toBe("2028-02");
  expect(d.salaryMonth("2028-02-23")).toBe("2028-03");
  // December's pay days are for next January.
  expect(d.salaryMonth("2027-12-24")).toBe("2027-12");
  expect(d.salaryMonth("2027-12-31")).toBe("2028-01");
  expect(d.salaryMonth("2027-01-01")).toBe("2027-01");
});

test("a salary paid on January 31 is February's salary, not a second one for January", () => {
  const s = early(),
    jan = d.calc(s, "2027-01-31"),
    feb = d.calc(s, "2027-02-01");
  expect(jan.salary).toBe(50000);
  expect(jan.earned).toBe(50000);
  expect(jan.rows.map((r: { id: string }) => r.id)).toEqual([
    "jan",
    "e1",
    "e2",
  ]);
  expect(feb.salary).toBe(52000);
  expect(feb.earned).toBe(52000);
  expect(feb.paid).toBe(5200);
  expect(feb.rows.map((r: { id: string }) => r.id)).toEqual(["feb"]);
  // February's plan is built on the amount received, not the expected one.
  expect(feb.plan.tithe).toBe(5200);
  d.auditLedger(s);
});

test("the cash is in the account on the day it arrived, and held for the month ahead", () => {
  const s = early(),
    without = d.balances(none(), "2027-01"),
    jan = d.balances(s, "2027-01"),
    feb = d.balances(s, "2027-02");
  // What the bank shows on January 31.
  expect(jan.a.salary).toBe(without.a.salary + 52000);
  expect(jan.cash).toBe(without.cash + 52000);
  expect(jan.ahead).toBe(52000);
  // Nothing else about January moves: not what is free, owed or saved.
  for (const k of ["free", "tithe", "saving", "reserve", "unpaid"])
    expect([k, jan[k]]).toEqual([k, without[k]]);
  expect(jan.net).toBe(without.net + 52000 - 5200);
  // In February it is February's in full.
  expect(feb.ahead).toBe(0);
  expect(feb.tithe).toBe(5000 + 5200);
  expect(feb.saving).toBe(10000 + 8000 + 9000);
});

test("closing January does not sweep February's salary into savings", () => {
  expect(d.surplus(early(), "2027-01-31")).toBe(
    d.surplus(none(), "2027-01-31"),
  );
});

test("from February on, every figure is the same as if it had been paid on February 1", () => {
  const a = early(),
    b = plain();
  for (const day of ["2027-02-01", "2027-02-20", "2027-03-05"]) {
    const x = d.calc(a, day),
      y = d.calc(b, day);
    for (const k of [
      "salary",
      "earned",
      "paid",
      "remaining",
      "actualSaved",
      "fixedDue",
      "daily",
    ])
      expect([day, k, x[k]]).toEqual([day, k, y[k]]);
    expect(x.plan).toEqual(y.plan);
    expect(x.bal).toEqual({ ...y.bal, aheadIn: x.bal.aheadIn });
    expect(d.surplus(a, day)).toBe(d.surplus(b, day));
    expect(d.outlook(a, day).expected).toBe(d.outlook(b, day).expected);
  }
  // The savings suggestion for it is February's, worked out the same way.
  expect(d.suggest(none(), "2027-02-01", "Salary", 52000)).toBeGreaterThan(0);
  // And January's forecast is not inflated by a salary that is not its own.
  expect(d.outlook(a, "2027-01-31").expected).toBe(
    d.outlook(b, "2027-01-31").expected,
  );
});

test("only a salary, and only in the pay days, can count toward the next month", () => {
  const s = account();
  expect(() =>
    d.post(s, { ...salary("x1", "2027-01-10", 50000, 0, "2027-02") }),
  ).toThrow("only in the last 7 days");
  expect(() =>
    d.post(s, { ...salary("x2", "2027-01-31", 50000, 0, "2027-03") }),
  ).toThrow("only in the last 7 days");
  expect(() =>
    d.post(s, {
      ...salary("x3", "2027-01-31", 9000, 0, "2027-02"),
      cat: "Bonus",
    }),
  ).toThrow("Only a salary");
  // Naming the month it arrived in is the plain case.
  const same = salary("x4", "2027-01-31", 50000, 0, "2027-01");
  d.post(s, same);
  expect("period" in s.rows[0]).toBe(false);
  expect(s.rows).toHaveLength(1);
});

test("the salary to ask for follows the day, and stops once it is recorded", () => {
  expect(d.salaryDue(account(), "2027-01-01")).toBe("2027-01");
  expect(d.salaryDue(none(), "2027-01-10")).toBe(null);
  expect(d.salaryDue(none(), "2027-01-24")).toBe(null);
  expect(d.salaryDue(none(), "2027-01-25")).toBe("2027-02");
  expect(d.salaryDue(early(), "2027-01-31")).toBe(null);
  expect(d.salaryDue(early(), "2027-02-10")).toBe(null);
  // A month that began without its salary keeps asking for it.
  expect(d.salaryDue(none(), "2027-02-03")).toBe("2027-02");
  // A closed month takes no more entries, so there is nothing to ask.
  const shut = none();
  shut.closed["2027-01"] = {};
  expect(d.salaryDue(shut, "2027-01-31")).toBe(null);
});

test("a restored account whose salary names the wrong month is refused", () => {
  const s = early();
  (s.rows.find((r) => r.id === "feb") as Record<string, unknown>).period =
    "2027-04";
  expect(() => d.auditLedger(s)).toThrow("cannot count toward");
});
