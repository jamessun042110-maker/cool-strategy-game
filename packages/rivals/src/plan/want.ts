/** What a ruler is after, and whether it has come true in a world they only imagine. */
import type { Goal, Int, PlaceId, PowerId } from '@holds/contracts';
import { base, type C } from '../half.ts';
import type { Known } from './know.ts';

export interface Wish { goal: Goal; points: Int }
/** The want, what they would settle for, and the opposite of the fear. That they want to keep what they have is counted place by place. */
export function wishes(k: Known, c: C): Wish[] {
  const card = c.s.slices.mind.cards[k.head];
  if (!card) return [];
  return [{ goal: card.want, points: c.tune('rivals.want') }, { goal: card.settlesFor, points: c.tune('rivals.settles') }, { goal: card.fear, points: -c.tune('rivals.fear') }];
}

/** A world as somebody imagines it: who has which place, what else has come about, and whether nobody comes out against them. */
export interface Dream { whose(at: PlaceId): PowerId | null; made: readonly Goal[]; peace: boolean }
const HAS = new Set<Goal['that']>(['holds', 'gets', 'stays', 'returns', 'comes']), HAS_NOT = new Set<Goal['that']>(['loses', 'is-away', 'moves']);
/** As much of it as was wished for, or more. */
const alike = (a: Goal, b: Goal): boolean => a.that === b.that && a.who === b.who && (a.what === b.what || b.what === null) && !a.not === !b.not && (a.n ?? b.n ?? 0) >= (b.n ?? 0);
/** Whoever has so many times what they wish for is not after more of it. */
const PLENTY = 20;

export function so(g: Goal, d: Dream, k: Known, c: C): boolean {
  if (d.made.some((m) => alike(m, g))) return true;
  if (HAS.has(g.that) && !g.not && (g.what === 's:silver' || g.what === 's:grain') && [k.head, k.power.id, k.power.seat].includes(g.who as never)) return (k.v.stocks[g.what === 's:silver' ? 'silver' : 'grain']?.value ?? 0) >= PLENTY * (g.n ?? 10);
  let says: boolean | null = null;
  const at = g.what?.startsWith('l:') && !g.what.includes('/') ? (g.what as PlaceId) : null;
  if (at && (HAS.has(g.that) || HAS_NOT.has(g.that))) {
    // Whoever heads a power has what answers to it. Anybody else has a place only as its holder.
    const side = g.who.startsWith('w:') ? (g.who as PowerId) : g.who === k.head ? k.power.id : [...k.heads].find(([, p]) => p === g.who)?.[0] ?? null;
    says = (side !== null ? d.whose(at) === side : k.of(at)?.holder === g.who) === HAS.has(g.that);
    // Another ruler is theirs if that one's seat answers to them, or if they have come under them.
  } else if (HAS.has(g.that) && g.who.startsWith('w:') && g.what === k.head) says = c.mine.powers[g.who as PowerId]?.under === k.power.id || d.whose(k.seats.get(g.who as PowerId) ?? 'l:') === k.power.id;
  else if (HAS.has(g.that) && g.who.startsWith('l:') && g.what === null) says = d.whose(base(g.who as PlaceId)) === k.power.id && d.peace;
  else if (HAS.has(g.that) && g.what === k.power.id) says = k.power.heir === g.who; else if (g.that === 'pays' && g.who.startsWith('l:')) says = d.whose(base(g.who as PlaceId)) === k.power.id;
  return says !== null && says !== (g.not === true);
}
/** Whether a goal has to do with this place. */
export const names = (g: Goal, at: PlaceId): boolean => [g.who, g.what].some((r) => r?.startsWith('l:') && base(r as PlaceId) === at);
