/** Which of all the things a ruler could do deserve a second thought. The best six are tried forward. */
import type { Int, PlaceId, PowerId } from '@holds/contracts';
import type { C } from '../half.ts';
import { grip, type Idea, type Known } from './know.ts';
import { ABROAD, KINDS, plans, type Kind, type Plan } from './make.ts';
import { names, so, wishes, type Wish } from './want.ts';

/** Whether a place changes hands if it goes well. */
export const GAINS: ReadonlySet<Kind> = new Set<Kind>(['take', 'win', 'open', 'league']);
/** What it is worth at first sight, in eighths: serves the want as much as that is worth, answers the fear 2, brings a place 1, leaves a margin below 0 with this ruler as nearest door 3. */
function glance(p: Plan, i: Idea, wants: readonly Wish[], k: Known, c: C): Int {
  const gain = GAINS.has(p.kind) && i.whose !== k.power.id && (p.kind !== 'league' || p.say.at !== null), whose = (at: PlaceId): PowerId | null => k.of(at)?.whose ?? null;
  const peace = [...k.wrongs.keys()].every((w) => k.friends.has(w)), before = { whose, made: [], peace }, after = { peace, whose: (at: PlaceId): PowerId | null => (gain && at === p.at ? k.power.id : whose(at)), made: p.brings };
  let n = gain ? 8 : 0;
  for (const w of wants) {
    const now = so(w.goal, before, k, c), then = so(w.goal, after, k, c);
    if (w.points > 0 && then && !now) n += 8 * w.points;
    if (w.points < 0 && (names(w.goal, p.at) || (now && !then))) n += 16;
    if (p.kind === 'wait' && w.points > 0 && names(w.goal, p.at)) n += 8;
    // It does not bring the place, but whoever holds it holds it less firmly afterwards.
    if (w.points > 0 && p.hits.some((x) => names(w.goal, x))) n += 4 * w.points;
  }
  if (p.kind === 'need' || p.kind === 'holder' || (p.kind === 'win' && i.whose === k.power.id)) n += i.whose === k.power.id ? 16 : 8;
  if (p.kind === 'peace' || p.kind === 'league') n += k.fears.has(p.say.about as PowerId) ? 16 : 0;
  if (p.kind === 'shut' || p.kind === 'shelter') n += 8 * Math.min(3, p.hits.filter((at) => { const x = k.of(at); return x && grip(k, x, c) <= 1; }).length);
  if (p.kind !== 'wait' && p.kind !== 'mend' && grip(k, i, c) <= 0) n += 24;
  return n + keeps(p, k, c) - price(p);
}
/** To do what they have given others their word on. */
export const keeps = (p: Plan, k: Known, c: C): Int => (p.kind === 'take' && k.word.some((x) => x.at === p.at) ? 8 * c.tune('rivals.word') : 0);
/** A point for each 30 days, 100 silver, or 100 hands away at the cut. */
export const price = (p: Plan): Int => Math.floor((8 * (p.ready + p.days)) / 30) + Math.floor((8 * p.silver) / 100) + Math.floor((8 * p.hands) / 100);

/** The `keep` best at first sight, no more than two of one kind. To wait and look is always among them. */
export function search(k: Known, c: C, keep: Int, not: (p: Plan) => boolean): { plans: Plan[]; wants: Wish[] } {
  const wants = wishes(k, c), all: Plan[] = [], seats = [...k.seats.values()].flatMap((at) => k.of(at) ?? []);
  for (const kind of KINDS) for (const i of ABROAD.has(kind) ? seats : k.near) for (const p of plans(kind, i, k, c)) if (!not(p)) all.push({ ...p, points: glance(p, k.of(p.at)!, wants, k, c) });
  all.sort(best);
  const wait = all.find((p) => p.kind === 'wait'), of = new Map<Kind, Int>(), few = all.filter((p) => { const n = (of.get(p.kind) ?? 0) + 1; of.set(p.kind, n); return p.kind !== 'wait' && n <= 2; }), top = few.slice(0, wait ? keep - 1 : keep);
  return { plans: wait ? [...top, wait] : top, wants };
}
export const best = (a: Plan, b: Plan): Int =>
  b.points - a.points || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0) || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || (a.say.aim < b.say.aim ? -1 : a.say.aim > b.say.aim ? 1 : 0);
