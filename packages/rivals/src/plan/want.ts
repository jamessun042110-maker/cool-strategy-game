/** What a ruler is after, and whether it has come true in a world they only imagine. */
import type { Goal, Int, PersonId, PlaceId, PowerId, Ref } from '@holds/contracts';
import { base, type C } from '../half.ts';
import type { Known } from './know.ts';

export interface Wish { goal: Goal; points: Int }
/** The want, what they would settle for, and the opposite of the fear. That they want to keep what they have is counted place by place. */
export function wishes(k: Known, c: C): Wish[] {
  const card = c.s.slices.mind.cards[k.head];
  if (!card) return [];
  return [{ goal: card.want, points: c.tune('rivals.want') }, { goal: card.settlesFor, points: c.tune('rivals.settles') }, { goal: card.fear, points: -c.tune('rivals.fear') }];
}

/** A world as somebody imagines it: who has which place, and what else has come about. */
export interface Dream { whose(at: PlaceId): PowerId | null; made: readonly Goal[] }
/** Whom somebody counts with: the power they head, or else that of whoever has them under their roof. */
export function sideOf(r: Ref, k: Known, c: C): PowerId | null {
  if (r.startsWith('w:')) return r as PowerId;
  if (r === k.head) return k.power.id;
  if (r.startsWith('p:')) {
    for (const [w, p] of k.heads) if (p === r) return w;
    const home = c.s.slices.court.people[r as PersonId]?.home;
    return home ? (k.of(home)?.whose ?? null) : null;
  }
  return null;
}
const HAS = new Set<Goal['that']>(['holds', 'gets', 'stays', 'returns', 'comes']), HAS_NOT = new Set<Goal['that']>(['loses', 'is-away', 'moves']);
const alike = (a: Goal, b: Goal): boolean => a.that === b.that && a.who === b.who && (a.what === b.what || b.what === null) && !a.not === !b.not;

export function so(g: Goal, d: Dream, k: Known, c: C): boolean {
  if (d.made.some((m) => alike(m, g))) return true;
  let says: boolean | null = null;
  const at = g.what?.startsWith('l:') ? base(g.what as PlaceId) : null;
  if (at && (HAS.has(g.that) || HAS_NOT.has(g.that))) {
    const side = sideOf(g.who, k, c);
    says = side === null ? null : (d.whose(at) === side) === HAS.has(g.that);
  } else if (g.that === 'pays' && g.who.startsWith('l:')) says = d.whose(base(g.who as PlaceId)) === k.power.id;
  return says !== null && says !== (g.not === true);
}
/** Whether a goal has to do with this place. */
export const names = (g: Goal, at: PlaceId): boolean => [g.who, g.what].some((r) => r?.startsWith('l:') && base(r as PlaceId) === at);
