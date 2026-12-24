import { test, expect, afterEach } from "vitest";
// @ts-expect-error The unified workspace's calculations are plain JavaScript.
import * as domain from "../../src/unified/domain.js";
import {
  holiday,
  holidaysIn,
  holidaysListed,
  // @ts-expect-error As above.
} from "../../src/unified/holidays.js";

// The calculations are plain JavaScript, and the year in force is read
// through the module so each test sees it as it stands.
const d = domain as any;
afterEach(() => d.setYear(d.FIRST_YEAR));

test("an account saved before years were recorded is on the first year", () => {
  expect(d.YEAR).toBe(2027);
  expect([d.START, d.END, d.LEAD]).toEqual([
    "2027-01-01",
    "2027-12-31",
    "2026-12-01",
  ]);
  expect(d.yearOf({})).toBe(2027);
  expect(d.yearOf(undefined)).toBe(2027);
  expect(d.yearOf({ year: 2029 })).toBe(2029);
  // Anything that is not a year from the first one on is ignored.
  for (const year of ["2028", 2028.5, 2026, 0, null, 99999])
    expect(d.yearOf({ year })).toBe(2027);
});

test("setting the year moves the range, the run-in and the budget day", () => {
  d.setYear(2028);
  expect([d.YEAR, d.START, d.END, d.LEAD]).toEqual([
    2028,
    "2028-01-01",
    "2028-12-31",
    "2027-12-01",
  ]);
  expect(d.inRange("2027-12-01")).toBe(true);
  expect(d.inRange("2028-02-29")).toBe(true);
  expect(d.inRange("2028-12-31")).toBe(true);
  expect(d.inRange("2027-11-30")).toBe(false);
  expect(d.inRange("2029-01-01")).toBe(false);
  // A day in the run-in budgets as January 1 of the new year.
  expect(d.fy("2027-12-20")).toBe("2028-01-01");
  expect(d.fy("2028-07-04")).toBe("2028-07-04");
});

test("a leap year has 366 days", () => {
  expect(d.daysInYear(2027)).toBe(365);
  expect(d.daysInYear(2028)).toBe(366);
  expect(d.daysInYear(2100)).toBe(365);
  expect(d.daysInYear()).toBe(365);
  d.setYear(2028);
  expect(d.daysInYear()).toBe(366);
  expect(d.ordinal("2028-12-31")).toBe(366);
});

test("a year opens on today while it runs, otherwise on its nearer end", () => {
  expect(d.homeDay(2027, "2027-06-15")).toBe("2027-06-15");
  expect(d.homeDay(2027, "2026-12-24")).toBe("2026-12-24");
  expect(d.homeDay(2027, "2026-11-30")).toBe("2027-01-01");
  expect(d.homeDay(2027, "2028-01-02")).toBe("2027-12-31");
  expect(d.homeDay(2028, "2027-12-05")).toBe("2027-12-05");
});

test("finished years are those kept from before the current one, newest first", () => {
  const s = {
    version: 1,
    year: 2030,
    past: {
      2027: { version: 1 },
      2029: { version: 1 },
      2028: { version: 1 },
      // Not finished years: the current one, a later one, a broken entry
      // and one kept in a format this app no longer reads.
      2030: { version: 1 },
      2031: { version: 1 },
      soon: { version: 1 },
      2026: { version: 0 },
    },
  };
  expect(d.pastYears(s)).toEqual([2029, 2028, 2027]);
  expect(d.pastYears({ version: 1 })).toEqual([]);
  expect(d.pastYears({ version: 1, year: 2028, past: null })).toEqual([]);
});

// A small account, with the same entries placed in whichever year is asked.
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
const account = (y: number) => ({
  version: 1,
  year: y,
  accounts: [
    { id: "salary", name: "Salary Account", value: 40000 },
    { id: "saving", name: "Saving Account", value: 100000 },
  ],
  rows: [
    {
      id: "i1",
      type: "income",
      cat: "Salary",
      from: "salary",
      date: y + "-01-05",
      amount: 60000,
      tithe: 6000,
      save: 0,
    },
    {
      id: "e1",
      type: "expense",
      cat: "food",
      from: "salary",
      date: y + "-01-12",
      amount: 1200,
    },
    {
      id: "i2",
      type: "income",
      cat: "Salary",
      from: "salary",
      date: y + "-02-05",
      amount: 61000,
      tithe: 6100,
      save: 0,
    },
    {
      id: "e2",
      type: "expense",
      cat: "food",
      from: "salary",
      date: y + "-02-20",
      amount: 800,
    },
  ],
  closed: {} as Record<string, unknown>,
  budgets: {},
  asset: 0,
  bonus: {},
  trips: [],
  prefs: {
    salary: 60000,
    savingsGoal: 200000,
    rates: { utility: {}, annual: {}, months: {} },
  },
  cats: [
    cat("tithe", "percentage", 10, 1),
    cat("rent", "fixed", 15000, 2),
    cat("food", "cap", 9000, 3),
    cat("buffer", "buffer", 2000, 4),
  ],
});
// Every month key and date in a result, moved back to the first year so two
// years can be compared.
const asFirst = (v: unknown, y: number) =>
  JSON.parse(JSON.stringify(v).replaceAll(y + "-", "2027-"));

test("the same entries a year later give the same month, to the dollar", () => {
  const first = d.calc(account(2027), "2027-01-20");
  d.setYear(2028);
  const later = d.calc(account(2028), "2028-01-20");
  expect(later.p).toBe("2028-01");
  expect(asFirst(later.plan, 2028)).toEqual(first.plan);
  expect(asFirst(later.bal, 2028)).toEqual(first.bal);
  expect(asFirst(later.totals, 2028)).toEqual(first.totals);
  expect(later.remaining).toBe(first.remaining);
  expect(later.daily).toBe(first.daily);
});

test("balances, annual spending and the savings outlook follow the year", () => {
  const before = {
    opening: d.balances(account(2027), "2027-00"),
    jan: d.balances(account(2027), "2027-01"),
    food: d.annualSpent(account(2027), "food"),
    foodJan: d.annualSpent(account(2027), "food", "2027-01"),
    outlook: d.outlook(account(2027), "2027-02-10"),
    surplus: d.surplus(account(2027), "2027-02-10"),
  };
  d.setYear(2028);
  const after = {
    opening: d.balances(account(2028), "2028-00"),
    jan: d.balances(account(2028), "2028-01"),
    food: d.annualSpent(account(2028), "food"),
    foodJan: d.annualSpent(account(2028), "food", "2028-01"),
    outlook: d.outlook(account(2028), "2028-02-10"),
    surplus: d.surplus(account(2028), "2028-02-10"),
  };
  expect(before.food).toBe(2000);
  expect(before.foodJan).toBe(1200);
  expect(asFirst(after, 2028)).toEqual(before);
});

test("the ledger only takes entries dated in the year in force", () => {
  expect(() => d.auditLedger(account(2027))).not.toThrow();
  // Last year's entries are not this year's ledger.
  expect(() => d.auditLedger(account(2028))).toThrow("Invalid or duplicate");
  d.setYear(2028);
  expect(() => d.auditLedger(account(2028))).not.toThrow();
  expect(() => d.auditLedger(account(2027))).toThrow("Invalid or duplicate");
  const leap = account(2028);
  leap.rows[3].date = "2028-02-29";
  expect(() => d.auditLedger(leap)).not.toThrow();
  d.setYear(2027);
  const none = account(2027);
  none.rows[3].date = "2027-02-29";
  expect(() => d.auditLedger(none)).toThrow("Invalid or duplicate");
});

test("holidays are found by span, and a year without a calendar says so", () => {
  expect(holidaysListed(2027)).toBe(true);
  expect(holidaysListed(2028)).toBe(false);
  // December 2026 is listed for the run-in, but 2026 is not a listed year.
  expect(holidaysListed(2026)).toBe(false);
  expect(
    holidaysIn("2027-02-01", "2027-02-31").map((h: string[]) => h[2]),
  ).toEqual(["Lunar New Year", "Peace Memorial Day"]);
  expect(holidaysIn("2026-12-01", "2027-12-31")).toHaveLength(13);
  expect(holidaysIn("2028-01-01", "2028-12-31")).toEqual([]);
  expect(holiday("2028-01-01")).toBeUndefined();
});
