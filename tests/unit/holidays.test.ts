import { test, expect } from "vitest";
// @ts-expect-error The unified workspace's modules are plain JavaScript.
import { holidays, holiday } from "../../src/unified/holidays.js";

const weekday = (d: string) => new Date(d + "T12:00:00Z").getUTCDay();
const days = (from: string, to: string) => {
  const out = [];
  for (
    let t = Date.parse(from + "T12:00:00Z");
    t <= Date.parse(to + "T12:00:00Z");
    t += 864e5
  )
    out.push(new Date(t).toISOString().slice(0, 10));
  return out;
};

test("every holiday is a real date in the months the app covers, in order and without overlap", () => {
  let last = "";
  for (const [from, to, name] of holidays) {
    expect(from).toMatch(/^(2026-12|2027-\d\d)-\d\d$/);
    expect(new Date(from + "T12:00:00Z").toISOString().slice(0, 10)).toBe(from);
    expect(new Date(to + "T12:00:00Z").toISOString().slice(0, 10)).toBe(to);
    expect(from <= to).toBe(true);
    expect(from > last).toBe(true);
    expect(name).toBeTruthy();
    last = to;
  }
});

test("a day inside a span is that holiday; the days around it are not", () => {
  expect(holiday("2027-01-01")).toBe("New Year's Day");
  expect(holiday("2027-02-04")).toBe("Lunar New Year");
  expect(holiday("2027-02-10")).toBe("Lunar New Year");
  expect(holiday("2027-02-03")).toBeUndefined();
  expect(holiday("2027-02-11")).toBeUndefined();
  expect(holiday("2027-06-09")).toBe("Dragon Boat Festival");
  expect(holiday("2027-06-10")).toBeUndefined();
  expect(holiday("2026-12-31")).toBeUndefined();
});

test("Constitution Day 2026 falls in the lead-in month and is marked", () => {
  // 25 December 2026 is a Friday, so it needs no day off in lieu.
  expect(weekday("2026-12-25")).toBe(5);
  expect(holiday("2026-12-25")).toBe("Constitution Day");
  expect(holiday("2026-12-24")).toBeUndefined();
  expect(holiday("2026-12-26")).toBeUndefined();
});

test("each holiday that falls on a weekend carries a weekday off next to it", () => {
  // Sunday holidays are observed on the Monday (the Tuesday when Monday is
  // itself a holiday); Saturday holidays on the Friday before.
  expect(weekday("2027-02-28")).toBe(0);
  expect(holiday("2027-03-01")).toBe("Peace Memorial Day");
  expect(weekday("2027-04-04")).toBe(0);
  expect(weekday("2027-04-05")).toBe(1);
  expect(holiday("2027-04-06")).toMatch(/Children's Day/);
  expect(weekday("2027-05-01")).toBe(6);
  expect(holiday("2027-04-30")).toBe("Labour Day");
  expect(weekday("2027-10-10")).toBe(0);
  expect(holiday("2027-10-11")).toBe("National Day");
  expect(weekday("2027-12-25")).toBe(6);
  expect(holiday("2027-12-24")).toBe("Constitution Day");
  // 1 January 2028 is a Saturday, so its day off is the Friday before.
  expect(weekday("2028-01-01")).toBe(6);
  expect(weekday("2027-12-31")).toBe(5);
});

test("with weekends the year has the 121 days off the official calendar counts", () => {
  const off = new Set(
    holidays
      .filter(([from]: string[]) => from >= "2027-01-01")
      .flatMap(([from, to]: string[]) => days(from, to)),
  );
  expect(off.size).toBe(24);
  const year = days("2027-01-01", "2027-12-31");
  expect(year.length).toBe(365);
  expect(
    year.filter((d) => off.has(d) || [0, 6].includes(weekday(d))).length,
  ).toBe(121);
});
