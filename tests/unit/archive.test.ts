import { test, expect } from "vitest";
// @ts-expect-error The unified workspace's modules are plain JavaScript.
import * as archive from "../../src/unified/archive.js";
// @ts-expect-error The unified workspace's modules are plain JavaScript.
import { pastYears } from "../../src/unified/domain.js";
// @ts-expect-error The unified workspace's modules are plain JavaScript.
import { canUndo } from "../../src/unified/handover.js";

const a = archive as any;
const session = (id: string, date: string) => ({
  id,
  date,
  status: "finished",
  items: [{ id: id + "-1", logs: [{ weight: "40", reps: "8" }] }],
});
// An account on 2029 that has finished 2027 and 2028, with training and body
// check-ins in all three years and a December 2026 run-in.
const account = (over: object = {}) => ({
  version: 1,
  rev: 90,
  year: 2029,
  rows: [{ id: "r1", type: "expense", date: "2029-01-04", amount: 100 }],
  checks: { "2029-01-03": { prayer: 1 } },
  prefs: { salary: 60000 },
  past: {
    2027: { year: 2027, rows: [{ id: "a" }], checks: { "2027-03-01": {} } },
    2028: { year: 2028, rows: [{ id: "b" }], checks: {} },
  },
  sessions: [
    session("s0", "2026-12-20"),
    session("s1", "2027-02-01"),
    session("s2", "2027-12-31"),
    session("s3", "2028-01-01"),
    session("s4", "2028-06-10"),
    session("s5", "2029-01-02"),
  ],
  measures: [
    { date: "2027-05-01", weight: "80" },
    { date: "2028-05-01", weight: "78" },
    { date: "2029-01-02", weight: "77" },
  ],
  ...over,
});
const ids = (s: any) => s.sessions.map((t: any) => t.id).join();
// Put every year that can be put away, as the storage layer does.
function putAway(raw: any) {
  const docs: Record<number, any> = {};
  for (let job; (job = a.nextArchive(raw)); ) {
    const doc = { ...structuredClone(job.doc), id: "doc-" + job.year };
    docs[job.year] = a.freeze(doc);
    raw = a.slim(raw, doc);
  }
  return { raw, docs };
}

test("the oldest finished year goes first, with everything up to its last day", () => {
  const job = a.nextArchive(account());
  expect(job.year).toBe(2027);
  expect(job.doc.sessions.map((t: any) => t.id)).toEqual(["s0", "s1", "s2"]);
  expect(job.doc.measures).toEqual([{ date: "2027-05-01", weight: "80" }]);
  expect(job.doc.snapshot.rows).toEqual([{ id: "a" }]);
});

test("the account keeps a marker and only the later records", () => {
  const raw = account(),
    job = a.nextArchive(raw),
    out = a.slim(raw, { ...job.doc, id: "one" });
  expect(out.past[2027]).toEqual({
    archived: true,
    id: "one",
    sessions: 3,
    measures: 1,
  });
  expect(ids(out)).toBe("s3,s4,s5");
  expect(out.measures.map((m: any) => m.date)).toEqual([
    "2028-05-01",
    "2029-01-02",
  ]);
  // The year after it is next, and takes only its own records.
  const next = a.nextArchive(out);
  expect(next.year).toBe(2028);
  expect(next.doc.sessions.map((t: any) => t.id)).toEqual(["s3", "s4"]);
  // Nothing was changed in place.
  expect(ids(raw)).toBe("s0,s1,s2,s3,s4,s5");
});

test("the year just ended waits until something is recorded in the new one", () => {
  const fresh = account({
    year: 2028,
    rows: [],
    checks: {},
    past: { 2027: { year: 2027, rows: [], checks: {} } },
  });
  expect(a.nextArchive(fresh)).toBeNull();
  expect(
    a.nextArchive({ ...fresh, checks: { "2028-01-01": { prayer: 1 } } }).year,
  ).toBe(2027);
  // With nothing finished there is nothing to put away.
  expect(a.nextArchive(account({ past: undefined }))).toBeNull();
  expect(a.nextArchive(account({ past: {} }))).toBeNull();
});

test("joined back on, the account reads exactly as it did before", () => {
  const whole = account(),
    { raw, docs } = putAway(whole);
  expect(a.awaited(raw)).toEqual([2027, 2028]);
  expect(ids(raw)).toBe("s5");
  expect(a.nextArchive(raw)).toBeNull();
  const view = a.join(raw, docs);
  expect(view).toEqual(whole);
  // Parted again it is the slim document, and nothing more.
  expect(a.part(view, docs)).toEqual(raw);
  expect(JSON.stringify(raw).length).toBeLessThan(
    JSON.stringify(whole).length / 2,
  );
});

test("a year not yet on this device stays a marker and is asked for", () => {
  const { raw, docs } = putAway(account());
  const view = a.join(raw, { 2028: docs[2028] });
  expect(a.stored(view.past[2027])).toBe(true);
  expect(a.stored(view.past[2028])).toBe(false);
  expect(a.awaited(view)).toEqual([2027]);
  expect(ids(view)).toBe("s3,s4,s5");
  // Saved from that view, the account document is unchanged.
  expect(a.part(view, { 2028: docs[2028] })).toEqual(raw);
});

test("an edit is made on a copy of the live part; stored years are shared", () => {
  const { raw, docs } = putAway(account());
  const view = a.join(raw, docs),
    next = a.fork(view, docs);
  expect(next).toEqual(view);
  expect(next.sessions[0]).toBe(view.sessions[0]);
  expect(next.sessions[5]).not.toBe(view.sessions[5]);
  next.sessions.push(session("s6", "2029-01-05"));
  next.checks["2029-01-05"] = { prayer: 1 };
  next.measures = next.measures
    .filter((m: any) => m.date !== "2029-01-02")
    .concat({ date: "2029-01-02", weight: "76.5" });
  const saved = a.part(next, docs);
  expect(ids(saved)).toBe("s5,s6");
  expect(saved.measures).toEqual([{ date: "2029-01-02", weight: "76.5" }]);
  expect(saved.past[2027]).toEqual({
    archived: true,
    id: "doc-2027",
    sessions: 3,
    measures: 1,
  });
  expect(view.checks["2029-01-05"]).toBeUndefined();
});

test("a stored year cannot be changed", () => {
  const { raw, docs } = putAway(account());
  const next = a.fork(a.join(raw, docs), docs);
  expect(() => {
    next.sessions[1].status = "edited";
  }).toThrow(TypeError);
  expect(() => {
    next.past[2027].rows.push({ id: "z" });
  }).toThrow(TypeError);
  // Dropping a stored workout or check-in is refused when saving.
  const drop = a.fork(a.join(raw, docs), docs);
  drop.sessions = drop.sessions.filter((t: any) => t.id !== "s1");
  expect(() => a.part(drop, docs)).toThrow(a.READ_ONLY);
  const redo = a.fork(a.join(raw, docs), docs);
  redo.measures = redo.measures
    .filter((m: any) => m.date !== "2027-05-01")
    .concat({ date: "2027-05-01", weight: "81" });
  expect(() => a.part(redo, docs)).toThrow(a.READ_ONLY);
});

test("a restored backup brings its own copy and is saved whole", () => {
  const whole = account(),
    { docs } = putAway(whole);
  const backup = structuredClone(whole);
  expect(a.part(backup, docs)).toBe(backup);
  expect(ids(a.part(backup, docs))).toBe("s0,s1,s2,s3,s4,s5");
  // It can then be put away again like any other account.
  expect(a.nextArchive(backup).year).toBe(2027);
});

test("the same data is recognised whatever order its keys come back in", () => {
  const doc = a.nextArchive(account()).doc,
    back = JSON.parse(
      JSON.stringify(doc, (_k, v) =>
        v && typeof v === "object" && !Array.isArray(v)
          ? Object.fromEntries(Object.entries(v).reverse())
          : v,
      ),
    );
  expect(JSON.stringify(back)).not.toBe(JSON.stringify(doc));
  expect(a.same(doc, back)).toBe(true);
  back.sessions[1].items[0].logs[0].reps = "9";
  expect(a.same(doc, back)).toBe(false);
  expect(a.same({ a: 1 }, { a: 1, b: undefined })).toBe(false);
  expect(a.same([1, 2], { 0: 1, 1: 2 })).toBe(false);
});

test("a document left from an earlier attempt is not joined on", () => {
  const { raw, docs } = putAway(account());
  const stale = a.freeze({ ...structuredClone(docs[2027]), id: "older" });
  expect(a.fits(raw, docs[2027])).toBe(true);
  expect(a.fits(raw, stale)).toBe(false);
  const view = a.join(raw, { 2027: stale, 2028: docs[2028] });
  expect(a.awaited(view)).toEqual([2027]);
  expect(ids(view)).toBe("s3,s4,s5");
  // Nor one that does not hold what the marker counted.
  const short = a.freeze({
    ...structuredClone(docs[2027]),
    sessions: docs[2027].sessions.slice(1),
  });
  expect(a.fits(raw, short)).toBe(false);
});

test("a year known only by its marker is still a finished year, and cannot be reopened", () => {
  const { raw } = putAway(account());
  expect(pastYears(raw)).toEqual([2028, 2027]);
  // Nothing recorded yet in the new year, but the year before is stored.
  const fresh = { ...raw, rows: [], checks: {} };
  expect(canUndo(fresh)).toBe(false);
});
