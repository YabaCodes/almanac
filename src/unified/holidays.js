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
// Every lookup also takes the days off a person has added themselves, kept
// with their year: their own leave, or a year's holidays before its calendar
// is listed here.
const all = (own) => (own?.length ? [...holidays, ...own] : holidays);
export const holiday = (d, own) =>
  all(own).find(([from, to]) => from <= d && d <= to)?.[2];
// The holidays that touch a span of days, in date order.
export const holidaysIn = (from, to, own) =>
  all(own)
    .filter(([a, b]) => a <= to && b >= from)
    .sort((x, y) => x[0].localeCompare(y[0]));
// Whether a year's public calendar has been added.
export const holidaysListed = (year) =>
  holidays.some(([a]) => a.startsWith(year + "-01"));
// Add a day off, or a run of days, within the year.
export function addDayOff(x, { name, from, to }, start, end) {
  name = String(name || "")
    .trim()
    .slice(0, 60);
  to = to || from;
  const date = (d) => /^\d{4}-\d\d-\d\d$/.test(d || "");
  if (!name) throw Error("Give the day off a name.");
  if (!date(from) || !date(to)) throw Error("Choose the day.");
  if (to < from) throw Error("The last day cannot be before the first.");
  if (from < start || to > end)
    throw Error("Choose days within " + start.slice(0, 4) + ".");
  const list = (x.daysOff ??= []);
  if (list.some(([a, b, n]) => a === from && b === to && n === name))
    throw Error("That day off is already listed.");
  if (list.length >= 80) throw Error("That is the most days off a year holds.");
  list.push([from, to, name]);
}
export function removeDayOff(x, entry) {
  x.daysOff = (x.daysOff || []).filter(
    ([a, b, n]) => !(a === entry[0] && b === entry[1] && n === entry[2]),
  );
}
