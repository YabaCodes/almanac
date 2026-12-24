// Taiwan's public holidays, year by year, from the government office calendar
// the Directorate-General of Personnel Administration publishes each May for
// the year after. Each entry is the first day off, the last day off and the
// name; a span includes the days off in lieu when the holiday falls on a
// weekend.
//
// 2027 is the first full year listed and has no make-up working Saturdays.
// The list opens with the one holiday in December 2026, because the app is in
// use from that month. A later year is added here once its calendar is
// published; until then the calendar says its holidays are not listed.
export const holidays = [
  ["2026-12-25", "2026-12-25", "Constitution Day"],
  ["2027-01-01", "2027-01-01", "New Year's Day"],
  ["2027-02-04", "2027-02-10", "Lunar New Year"],
  ["2027-02-28", "2027-03-01", "Peace Memorial Day"],
  ["2027-04-04", "2027-04-06", "Children's Day & Tomb Sweeping Day"],
  ["2027-04-30", "2027-05-01", "Labour Day"],
  ["2027-06-09", "2027-06-09", "Dragon Boat Festival"],
  ["2027-09-15", "2027-09-15", "Mid-Autumn Festival"],
  ["2027-09-28", "2027-09-28", "Teachers' Day"],
  ["2027-10-10", "2027-10-11", "National Day"],
  ["2027-10-25", "2027-10-25", "Taiwan Retrocession Day"],
  ["2027-12-24", "2027-12-25", "Constitution Day"],
  ["2027-12-31", "2027-12-31", "New Year's Day 2028, observed"],
];
// The holiday a day belongs to, by name, or undefined on an ordinary day.
export const holiday = (d) =>
  holidays.find(([from, to]) => from <= d && d <= to)?.[2];
// The holidays that touch a span of days, in date order.
export const holidaysIn = (from, to) =>
  holidays.filter(([a, b]) => a <= to && b >= from);
// Whether a year's calendar has been added.
export const holidaysListed = (year) =>
  holidays.some(([a]) => a.startsWith(year + "-01"));
