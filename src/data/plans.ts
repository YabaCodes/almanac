/** Plans: things Yaba defines once (rhythm blocks, pillars, goals, obligations). Each write queues one outbox row. */
import { newId } from '../domain/ids';
import type { Plan, PlanKind } from '../domain/types';
import { db as defaultDb, type AlmanacDB } from './db';
import { queue, stamp, write } from './repo';

export const PLAN_KINDS: PlanKind[] = ['rhythm', 'pillar', 'money', 'progress', 'obligation', 'expense', 'destination', 'intention'];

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
    case 'expense':
      if (!isNum(data.value) || data.value <= 0 || !isStr(data.category) ||
          !isStr(data.date) || !/^\d{4}-\d{2}-\d{2}$/.test(data.date) ||
          !Number.isFinite(Date.parse(data.date)) || new Date(data.date).toISOString().slice(0,10)!==data.date ||
          (data.freq !== 'once' && data.freq !== 'monthly')) bad('invalid expense');
      break;
    case 'destination':
      break;
    case 'intention':
      if (!isNum(data.year) || !Number.isInteger(data.year)) bad('invalid year');
      break;
    case 'rhythm':
      if (data.days !== undefined && (!Array.isArray(data.days) || !data.days.length ||
        !data.days.every(n => Number.isInteger(n) && n >= 0 && n <= 6))) bad('choose valid weekdays');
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

export interface PlanInput {
  id?: string; kind: PlanKind; title: string; data: Record<string, unknown>;
  /** Edits only: data keys that keep their stored value (read inside the write), for fields the form left alone. */
  keep?: string[];
  /** Pillar edits: each milestone keeps the stored `done` of the milestone with its id (a tick made while the form was open). */
  keepDone?: boolean;
}

/** Merges what an edit keeps from the stored data into the new data. */
function kept(input: PlanInput, stored: Data): Data {
  let data: Data = { ...input.data };
  for (const k of input.keep ?? []) if (k in stored) data[k] = stored[k];
  if (input.keepDone && Array.isArray(data.milestones) && Array.isArray(stored.milestones)) {
    const done = new Map((stored.milestones as unknown[]).filter(isObj).map((m) => [m.id, m.done]));
    data = { ...data, milestones: (data.milestones as unknown[]).map((m) =>
      (isObj(m) && typeof done.get(m.id) === 'boolean' ? { ...m, done: done.get(m.id) } : m)) };
  }
  return data;
}

/**
 * Creates a plan (after the last one of its kind) or, with `id`, replaces an existing plan's title and data
 * (except what `keep` / `keepDone` keep from the stored plan).
 */
export async function savePlan(input: PlanInput, at: Date = new Date(), database: AlmanacDB = defaultDb): Promise<Plan> {
  checkKind(input.kind);
  const title = cleanTitle(input.title);
  const merging = input.id !== undefined && ((input.keep?.length ?? 0) > 0 || input.keepDone === true);
  if (!merging) validatePlanData(input.kind, input.data);
  return write(database, ['plans'], async () => {
    const now = at.toISOString();
    let plan: Plan;
    if (input.id) {
      const prev = await database.plans.get(input.id);
      if (!prev || prev.deletedAt !== null) throw new PlanError(`Plan not found: ${input.id}`);
      if (prev.kind !== input.kind) throw new PlanError('A plan cannot change its kind.');
      const data = merging ? kept(input, prev.data) : { ...input.data };
      // Preserve optional planning fields when editing in a simpler form.
      for (const key of ['companion', 'days', 'year', 'dueAtEnd', 'window', 'detail']) {
        if (key in prev.data && !(key in data)) data[key] = prev.data[key];
      }
      validatePlanData(prev.kind, data);
      plan = { ...prev, title, data, updatedAt: stamp(at, prev.updatedAt) };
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
 * Never below 0; past the target is allowed (saving more than planned is fine). `moved` is what actually changed
 * (less than `delta` when it stopped at 0), so an Undo puts back exactly that.
 */
export function addToSaved(
  id: string, delta: number, at: Date = new Date(), database: AlmanacDB = defaultDb,
): Promise<{ plan: Plan; moved: number }> {
  return write(database, ['plans'], async () => {
    const prev = await database.plans.get(id);
    if (!prev || prev.deletedAt !== null) throw new PlanError(`Plan not found: ${id}`);
    if (prev.kind !== 'money') throw new PlanError('Only a money goal has savings.');
    const saved = isNum(prev.data.saved) ? prev.data.saved : 0;
    const next = Math.max(0, saved + delta);
    const data = { ...prev.data, saved: next };
    validatePlanData(prev.kind, data);
    const plan: Plan = { ...prev, data, updatedAt: stamp(at, prev.updatedAt) };
    await database.plans.put(plan);
    await queue(database, 'plans', id, at);
    return { plan, moved: next - saved };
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

/** Brings an archived plan back (it keeps its sort, so it returns to its old number). */
export function unarchivePlan(id: string, at: Date = new Date(), database: AlmanacDB = defaultDb): Promise<void> {
  return write(database, ['plans'], async () => {
    const prev = await database.plans.get(id);
    if (!prev || prev.deletedAt !== null) throw new PlanError(`Plan not found: ${id}`);
    await database.plans.put({ ...prev, archivedAt: null, updatedAt: stamp(at, prev.updatedAt) });
    await queue(database, 'plans', id, at);
  });
}

/** Flips one milestone of a pillar, reading the stored pillar inside the write so quick taps on different milestones all land. */
export function toggleMilestone(planId: string, milestoneId: string, at: Date = new Date(), database: AlmanacDB = defaultDb): Promise<Plan> {
  return write(database, ['plans'], async () => {
    const prev = await database.plans.get(planId);
    if (!prev || prev.deletedAt !== null) throw new PlanError(`Plan not found: ${planId}`);
    if (prev.kind !== 'pillar') throw new PlanError('Only a pillar has milestones.');
    const list = Array.isArray(prev.data.milestones) ? prev.data.milestones as Data[] : [];
    if (!list.some((m) => m.id === milestoneId)) throw new PlanError(`Milestone not found: ${milestoneId}`);
    const data = { ...prev.data, milestones: list.map((m) => (m.id === milestoneId ? { ...m, done: m.done !== true } : m)) };
    validatePlanData(prev.kind, data);
    const plan: Plan = { ...prev, data, updatedAt: stamp(at, prev.updatedAt) };
    await database.plans.put(plan);
    await queue(database, 'plans', planId, at);
    return plan;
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

/** Flips one slot of an obligation (`'YYYY-MM'`), reading the stored checks inside the write so quick taps all land. */
export function toggleCheck(planId: string, key: string, at: Date = new Date(), database: AlmanacDB = defaultDb): Promise<Plan> {
  return write(database, ['plans'], async () => {
    const prev = await database.plans.get(planId);
    if (!prev || prev.deletedAt !== null) throw new PlanError(`Plan not found: ${planId}`);
    if (prev.kind !== 'obligation') throw new PlanError('Only an obligation has checks.');
    const was = (prev.data.checks ?? {}) as Record<string, boolean>;
    const data = { ...prev.data, checks: { ...was, [key]: was[key] !== true } };
    validatePlanData(prev.kind, data);
    const plan: Plan = { ...prev, data, updatedAt: stamp(at, prev.updatedAt) };
    await database.plans.put(plan);
    await queue(database, 'plans', planId, at);
    return plan;
  });
}
