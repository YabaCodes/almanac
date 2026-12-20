/** Plans: things Yaba defines once (rhythm blocks, pillars, goals, obligations). Each write queues one outbox row. */
import { newId } from '../domain/ids';
import type { Plan, PlanKind } from '../domain/types';
import { db as defaultDb, type AlmanacDB } from './db';
import { queue, stamp, write } from './repo';

export const PLAN_KINDS: PlanKind[] = ['rhythm', 'pillar', 'money', 'progress', 'obligation'];

export class PlanError extends Error {
  constructor(message: string) { super(message); this.name = 'PlanError'; }
}

type Data = Record<string, unknown>;
const isObj = (v: unknown): v is Data => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Refuses data that does not have the exact shape of its kind (see the plan's Global Constraints). */
export function validatePlanData(kind: PlanKind, data: unknown): asserts data is Data {
  const bad = (what: string): never => { throw new PlanError(`Plan data is not valid: ${what}`); };
  if (!isObj(data)) return bad('data is not an object');
  switch (kind) {
    case 'rhythm':
      if (!isStr(data.time) || !TIME.test(data.time)) bad('time is not HH:MM');
      if (!isStr(data.note)) bad('note is not text');
      if (!Array.isArray(data.habitIds) || !data.habitIds.every(isStr)) bad('habitIds is not a list of ids');
      if (typeof data.checkin !== 'boolean') bad('checkin is not true or false');
      break;
    case 'pillar':
      if (!isStr(data.subtitle)) bad('subtitle is not text');
      if (!Array.isArray(data.milestones) || !data.milestones.every((m) =>
        isObj(m) && isStr(m.id) && m.id !== '' && isStr(m.title) && typeof m.done === 'boolean')) bad('milestones are not readable');
      break;
    case 'money':
      if (!isNum(data.target) || data.target <= 0) bad('target must be above 0');
      if (!isNum(data.step) || data.step <= 0) bad('step must be above 0');
      if (!isNum(data.saved) || data.saved < 0) bad('saved cannot be below 0');
      if (!isStr(data.currency) || data.currency.trim() === '') bad('currency is missing');
      break;
    case 'progress':
      if (!isStr(data.area) || !isStr(data.quarter) || !isStr(data.note)) bad('area, quarter and note must be text');
      if (!isNum(data.percent) || data.percent < 0 || data.percent > 100) bad('percent must be from 0 to 100');
      break;
    case 'obligation':
      if (data.every !== 1 && data.every !== 2) bad('every must be 1 or 2');
      if (!isStr(data.area)) bad('area is not text');
      if (!isObj(data.checks) || !Object.entries(data.checks).every(([k, v]) => MONTH.test(k) && typeof v === 'boolean')) {
        bad('checks must be YYYY-MM keys with true or false');
      }
      break;
  }
}

function checkKind(kind: unknown): asserts kind is PlanKind {
  if (!PLAN_KINDS.includes(kind as PlanKind)) throw new PlanError('Unknown plan kind.');
}

function cleanTitle(title: unknown): string {
  const t = isStr(title) ? title.trim() : '';
  if (t === '') throw new PlanError('Give the plan a title.');
  return t;
}

const bySort = (a: Plan, b: Plan) => a.sort - b.sort || a.id.localeCompare(b.id);
const shown = (p: Plan, includeArchived: boolean) => p.deletedAt === null && (includeArchived || p.archivedAt === null);

/** Live plans in `sort` order, of one kind or all; archived ones only when asked. */
export async function listPlans(
  kind?: PlanKind, includeArchived = false, database: AlmanacDB = defaultDb,
): Promise<Plan[]> {
  const rows = kind ? await database.plans.where('kind').equals(kind).toArray() : await database.plans.toArray();
  return rows.filter((p) => shown(p, includeArchived)).sort(bySort);
}

/** Creates a plan (after the last one of its kind) or, with `id`, replaces an existing plan's title and data. */
export async function savePlan(
  input: { id?: string; kind: PlanKind; title: string; data: Record<string, unknown> },
  at: Date = new Date(), database: AlmanacDB = defaultDb,
): Promise<Plan> {
  checkKind(input.kind);
  const title = cleanTitle(input.title);
  validatePlanData(input.kind, input.data);
  return write(database, ['plans'], async () => {
    const now = at.toISOString();
    let plan: Plan;
    if (input.id) {
      const prev = await database.plans.get(input.id);
      if (!prev || prev.deletedAt !== null) throw new PlanError(`Plan not found: ${input.id}`);
      if (prev.kind !== input.kind) throw new PlanError('A plan cannot change its kind.');
      plan = { ...prev, title, data: input.data, updatedAt: stamp(at, prev.updatedAt) };
    } else {
      const same = await database.plans.where('kind').equals(input.kind).toArray();
      const last = Math.max(0, ...same.map((p) => p.sort));
      plan = {
        id: newId(), kind: input.kind, title, data: input.data, sort: last + 1, archivedAt: null,
        createdAt: now, updatedAt: now, deletedAt: null,
      };
    }
    await database.plans.put(plan);
    await queue(database, 'plans', plan.id, at);
    return plan;
  });
}

/** Shallow-merges `patch` into a plan's `data`; the merged data must still be valid for its kind. */
export function patchPlanData(
  id: string, patch: Record<string, unknown>, at: Date = new Date(), database: AlmanacDB = defaultDb,
): Promise<Plan> {
  return write(database, ['plans'], async () => {
    const prev = await database.plans.get(id);
    if (!prev || prev.deletedAt !== null) throw new PlanError(`Plan not found: ${id}`);
    const data = { ...prev.data, ...patch };
    validatePlanData(prev.kind, data);
    const plan: Plan = { ...prev, data, updatedAt: stamp(at, prev.updatedAt) };
    await database.plans.put(plan);
    await queue(database, 'plans', id, at);
    return plan;
  });
}

/**
 * Adds `delta` to a money goal's `saved`, reading the stored amount inside the write, so quick taps all land.
 * Never below 0; past the target is allowed (saving more than planned is fine).
 */
export function addToSaved(id: string, delta: number, at: Date = new Date(), database: AlmanacDB = defaultDb): Promise<Plan> {
  return write(database, ['plans'], async () => {
    const prev = await database.plans.get(id);
    if (!prev || prev.deletedAt !== null) throw new PlanError(`Plan not found: ${id}`);
    if (prev.kind !== 'money') throw new PlanError('Only a money goal has savings.');
    const saved = isNum(prev.data.saved) ? prev.data.saved : 0;
    const data = { ...prev.data, saved: Math.max(0, saved + delta) };
    validatePlanData(prev.kind, data);
    const plan: Plan = { ...prev, data, updatedAt: stamp(at, prev.updatedAt) };
    await database.plans.put(plan);
    await queue(database, 'plans', id, at);
    return plan;
  });
}

export function archivePlan(id: string, at: Date = new Date(), database: AlmanacDB = defaultDb): Promise<void> {
  return write(database, ['plans'], async () => {
    const prev = await database.plans.get(id);
    if (!prev || prev.deletedAt !== null) throw new PlanError(`Plan not found: ${id}`);
    await database.plans.put({ ...prev, archivedAt: at.toISOString(), updatedAt: stamp(at, prev.updatedAt) });
    await queue(database, 'plans', id, at);
  });
}

/** Swaps a plan with its neighbour of the same kind; the first cannot go up and the last cannot go down. */
export function movePlan(id: string, direction: -1 | 1, at: Date = new Date(), database: AlmanacDB = defaultDb): Promise<void> {
  return write(database, ['plans'], async () => {
    const me = await database.plans.get(id);
    if (!me || me.deletedAt !== null) throw new PlanError(`Plan not found: ${id}`);
    const list = (await database.plans.where('kind').equals(me.kind).toArray()).filter((p) => shown(p, false)).sort(bySort);
    const i = list.findIndex((p) => p.id === id);
    const j = i + direction;
    if (i < 0 || j < 0 || j >= list.length) return;
    const other = list[j];
    // Two plans can share a sort after a sync; then nudge half a step past the neighbour instead of swapping.
    const [mine, theirs] = me.sort === other.sort ? [other.sort + direction / 2, other.sort] : [other.sort, me.sort];
    for (const [row, sort] of [[me, mine], [other, theirs]] as const) {
      if (row.sort === sort) continue;
      await database.plans.put({ ...row, sort, updatedAt: stamp(at, row.updatedAt) });
      await queue(database, 'plans', row.id, at);
    }
  });
}
