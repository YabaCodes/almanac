import type { Plan } from '../../domain/types';

export interface Milestone { id: string; title: string; done: boolean }
export interface PillarView { id: string; num: number; title: string; subtitle: string; milestones: Milestone[]; done: number }

/** The Focus Map shows at most this many pillars, numbered by sort order. */
export const MAX_PILLARS = 6;

/** Reads a pillar plan defensively (rows from another device may be oddly shaped). */
export function toPillars(plans: Plan[]): PillarView[] {
  return plans.slice(0, MAX_PILLARS).map((p, i) => {
    const raw = Array.isArray(p.data.milestones) ? p.data.milestones : [];
    const milestones = raw.flatMap((m): Milestone[] => {
      const o = m as Partial<Milestone> | null;
      return o && typeof o.id === 'string' && typeof o.title === 'string' ? [{ id: o.id, title: o.title, done: o.done === true }] : [];
    });
    return {
      id: p.id, num: i + 1, title: p.title, subtitle: typeof p.data.subtitle === 'string' ? p.data.subtitle : '',
      milestones, done: milestones.filter((m) => m.done).length,
    };
  });
}

/** Orb centres as percentages of the card: evenly around the middle, the first straight above it. */
export function orbPosition(index: number, count: number): { x: number; y: number } {
  const angle = (index / count) * Math.PI * 2;
  return { x: 50 + Math.sin(angle) * 34, y: 50 - Math.cos(angle) * 33 };
}
