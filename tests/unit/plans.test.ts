import { beforeEach, describe, expect, test } from 'vitest';
import { AlmanacDB } from '../../src/data/db';
import { archivePlan, listPlans, movePlan, patchPlanData, PlanError, savePlan } from '../../src/data/plans';

let db: AlmanacDB;
const at = new Date('2027-01-03T06:00:00Z');
const later = (m: number) => new Date(at.getTime() + m * 60_000);
beforeEach(() => { db = new AlmanacDB('almanac-test-' + crypto.randomUUID()); });

const rhythm = { time: '07:30', note: 'Wake', habitIds: [], checkin: false };
const money = { target: 1000, currency: 'USD', step: 50, saved: 0 };
const progress = { area: 'Work', quarter: '2027-Q1', note: '', percent: 40 };

describe('savePlan', () => {
  test('writes one plan and one outbox row, sorted after the last of its kind', async () => {
    const a = await savePlan({ kind: 'rhythm', title: ' Morning ', data: rhythm }, at, db);
    const b = await savePlan({ kind: 'rhythm', title: 'Evening', data: { ...rhythm, time: '21:00' } }, later(1), db);
    expect(a).toMatchObject({ kind: 'rhythm', title: 'Morning', sort: 1, archivedAt: null, deletedAt: null });
    expect(b.sort).toBe(2);
    expect(await db.outbox.toArray()).toMatchObject([
      { table: 'plans', rowId: a.id }, { table: 'plans', rowId: b.id },
    ]);
  });

  test('updating keeps id, sort and createdAt, replaces title and data, and stamps a later updatedAt', async () => {
    const a = await savePlan({ kind: 'money', title: 'Fund', data: money }, at, db);
    const u = await savePlan({ id: a.id, kind: 'money', title: 'Fund 2', data: { ...money, saved: 50 } }, at, db);
    expect(u).toMatchObject({ id: a.id, sort: a.sort, createdAt: a.createdAt, title: 'Fund 2', data: { saved: 50 } });
    expect(u.updatedAt > a.updatedAt).toBe(true);
    expect(await db.plans.count()).toBe(1);
    expect(await db.outbox.count()).toBe(2);
  });

  test('refuses an unknown id and a changed kind, writing nothing', async () => {
    await expect(savePlan({ id: 'nope', kind: 'money', title: 'X', data: money }, at, db)).rejects.toThrow(/not found/i);
    const a = await savePlan({ kind: 'money', title: 'Fund', data: money }, at, db);
    await expect(savePlan({ id: a.id, kind: 'progress', title: 'Fund', data: progress }, at, db)).rejects.toBeInstanceOf(PlanError);
    expect(await db.outbox.count()).toBe(1);
  });

  test.each([
    ['a blank title', { kind: 'money', title: '  ', data: money }],
    ['an unknown kind', { kind: 'weird', title: 'X', data: money }],
    ['money target 0', { kind: 'money', title: 'X', data: { ...money, target: 0 } }],
    ['money step 0', { kind: 'money', title: 'X', data: { ...money, step: 0 } }],
    ['money saved below 0', { kind: 'money', title: 'X', data: { ...money, saved: -1 } }],
    ['money target not a number', { kind: 'money', title: 'X', data: { ...money, target: NaN } }],
    ['progress above 100', { kind: 'progress', title: 'X', data: { ...progress, percent: 101 } }],
    ['progress below 0', { kind: 'progress', title: 'X', data: { ...progress, percent: -1 } }],
    ['obligation every 3', { kind: 'obligation', title: 'X', data: { every: 3, area: 'Home', checks: {} } }],
    ['obligation bad check key', { kind: 'obligation', title: 'X', data: { every: 1, area: 'Home', checks: { '2027-13': true } } }],
    ['rhythm time 7:30', { kind: 'rhythm', title: 'X', data: { ...rhythm, time: '7:30' } }],
    ['rhythm time 24:00', { kind: 'rhythm', title: 'X', data: { ...rhythm, time: '24:00' } }],
    ['pillar milestone without id', { kind: 'pillar', title: 'X', data: { subtitle: '', milestones: [{ title: 'a', done: false }] } }],
  ])('rejects %s and writes nothing', async (_name, input) => {
    await expect(savePlan(input as never, at, db)).rejects.toBeInstanceOf(PlanError);
    expect(await db.plans.count()).toBe(0);
    expect(await db.outbox.count()).toBe(0);
  });

  test('accepts each kind with the exact data shape', async () => {
    await savePlan({ kind: 'pillar', title: 'Health', data: { subtitle: 'Strong', milestones: [{ id: 'm1', title: 'Run', done: false }] } }, at, db);
    await savePlan({ kind: 'progress', title: 'Ship', data: { ...progress, percent: 100 } }, at, db);
    await savePlan({ kind: 'progress', title: 'Zero', data: { ...progress, percent: 0 } }, at, db);
    await savePlan({ kind: 'obligation', title: 'Dentist', data: { every: 2, area: 'Health', checks: { '2027-01': true } } }, at, db);
    await savePlan({ kind: 'rhythm', title: 'Late', data: { ...rhythm, time: '23:59' } }, at, db);
    expect(await db.plans.count()).toBe(5);
  });
});

describe('patchPlanData', () => {
  test('shallow-merges data, validates the result and queues one row', async () => {
    const a = await savePlan({ kind: 'money', title: 'Fund', data: money }, at, db);
    const p = await patchPlanData(a.id, { saved: 150 }, later(1), db);
    expect(p.data).toEqual({ ...money, saved: 150 });
    expect(p.title).toBe('Fund');
    expect(await db.outbox.count()).toBe(2);
    await expect(patchPlanData(a.id, { saved: -5 }, later(2), db)).rejects.toBeInstanceOf(PlanError);
    expect((await db.plans.get(a.id))?.data).toMatchObject({ saved: 150 });
    expect(await db.outbox.count()).toBe(2);
  });

  test('unknown id throws', async () => {
    await expect(patchPlanData('nope', { a: 1 }, at, db)).rejects.toThrow(/not found/i);
  });
});

describe('archive, order and list', () => {
  test('archivePlan hides a plan from listPlans unless asked and queues a row', async () => {
    const a = await savePlan({ kind: 'progress', title: 'A', data: progress }, at, db);
    const b = await savePlan({ kind: 'progress', title: 'B', data: progress }, at, db);
    await archivePlan(a.id, later(1), db);
    expect((await listPlans('progress', false, db)).map((p) => p.title)).toEqual(['B']);
    expect((await listPlans('progress', true, db)).map((p) => p.title)).toEqual(['A', 'B']);
    expect((await db.plans.get(a.id))?.archivedAt).toBe(later(1).toISOString());
    expect(b.archivedAt).toBeNull();
    expect(await db.outbox.count()).toBe(3);
  });

  test('listPlans filters by kind, skips soft-deleted rows and orders by sort', async () => {
    const a = await savePlan({ kind: 'rhythm', title: 'A', data: rhythm }, at, db);
    await savePlan({ kind: 'money', title: 'M', data: money }, at, db);
    const c = await savePlan({ kind: 'rhythm', title: 'C', data: rhythm }, at, db);
    await db.plans.put({ ...c, deletedAt: at.toISOString() });
    expect((await listPlans('rhythm', false, db)).map((p) => p.title)).toEqual(['A']);
    expect((await listPlans(undefined, false, db)).map((p) => p.title).sort()).toEqual(['A', 'M']);
    expect(a.sort).toBe(1);
  });

  test('movePlan swaps with the neighbour of the same kind, queues both and ignores the ends', async () => {
    const a = await savePlan({ kind: 'rhythm', title: 'A', data: rhythm }, at, db);
    await savePlan({ kind: 'money', title: 'M', data: money }, at, db);
    const b = await savePlan({ kind: 'rhythm', title: 'B', data: rhythm }, at, db);
    await db.outbox.clear();
    await movePlan(b.id, -1, later(1), db);
    expect((await listPlans('rhythm', false, db)).map((p) => p.title)).toEqual(['B', 'A']);
    expect(await db.outbox.count()).toBe(2);
    await db.outbox.clear();
    await movePlan(b.id, -1, later(2), db); // already first
    await movePlan(a.id, 1, later(3), db); // already last
    expect(await db.outbox.count()).toBe(0);
  });

  test('movePlan still moves when two plans share a sort (after a sync)', async () => {
    const a = await savePlan({ kind: 'rhythm', title: 'A', data: rhythm }, at, db);
    const b = await savePlan({ kind: 'rhythm', title: 'B', data: rhythm }, at, db);
    await db.plans.put({ ...b, sort: a.sort });
    await movePlan(b.id, -1, later(1), db);
    expect((await listPlans('rhythm', false, db)).map((p) => p.title)).toEqual(['B', 'A']);
  });
});
