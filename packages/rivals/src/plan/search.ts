/** Which of all the things a ruler could do deserve a second thought. The best six are tried forward. */
import type { Int, PlaceId, PowerId } from '@holds/contracts';
import { DAY, YEAR, type C } from '../half.ts';
import { grip, tryOf, type Idea, type Known } from './know.ts';
import { ABROAD, isBare, KINDS, plans, type Kind, type Plan } from './make.ts';
import { names, so, wishes, type Dream, type Wish } from './want.ts';

/** Whether a place changes hands if it goes well. */
export const GAINS: ReadonlySet<Kind> = new Set<Kind>(['take', 'win', 'open', 'league']);
/** The world as it is, and as it would be with this plan. */
const today = (k: Known): Dream => ({ whose: (at) => k.of(at)?.whose ?? null, made: [], peace: [...k.wrongs.keys()].every((w) => k.friends.has(w)) });
const gains = (p: Plan, k: Known): boolean => GAINS.has(p.kind) && k.of(p.at)?.whose !== k.power.id && (p.kind !== 'league' || p.say.at !== null);
function after(p: Plan, k: Known, now: Dream): Dream { const gain = gains(p, k); return { ...now, whose: (at) => (gain && at === p.at ? k.power.id : now.whose(at)), made: p.brings }; }
/** What it is worth at first sight, in eighths: serves the want as much as that is worth, answers the fear 2, brings a place 1, leaves a margin below 0 with this ruler as nearest door 3. */
function glance(p: Plan, i: Idea, wants: readonly Wish[], k: Known, c: C): Int {
  const before = today(k), later = after(p, k, before);
  let n = gains(p, k) ? 8 : 0;
  for (const w of wants) {
    const now = so(w.goal, before, k, c), then = so(w.goal, later, k, c);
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
  // Nobody looks at the same place again soon. Old news makes curious, and so does a chest whose guard nobody has counted.
  if (p.kind === 'wait') n += (k.at(i.id) !== null && !i.counted ? 8 : 0) + Math.floor(Math.min(YEAR, k.now - i.asOf) / (45 * DAY)) - Math.floor(Math.max(0, YEAR + (k.tried.get(tryOf('find-out', p.at)) ?? -9 * YEAR) - k.now) / (9 * DAY));
  return n + keeps(p, k, c) - price(p);
}
/** To do what they have given others their word on. */
export const keeps = (p: Plan, k: Known, c: C): Int => (p.kind === 'take' && k.word.some((x) => x.at === p.at) ? 8 * c.tune('rivals.word') : 0);
/** A point for each 30 days that are not spent waiting for the season, for 100 silver, or 100 hands missing at home for a month in which every hand is needed. */
export const price = (p: Plan): Int => Math.floor((8 * (p.ready - p.idle + p.days)) / 30) + Math.floor((8 * p.silver) / 100) + Math.floor((8 * p.hands) / 100);

/** Whoever has what they want, or sees no way to it, goes after what they would settle for with the same will. They still care about the other. Whom they name to follow them is settled elsewhere. */
function first(wants: Wish[], could: readonly Plan[], k: Known, c: C): Wish[] {
  const now = today(k), isOpen = ({ goal: g }: Wish): boolean => !so(g, now, k, c) && (g.what === k.power.id || could.some((p) => so(g, after(p, k, now), k, c)));
  const [want, other, ...rest] = wants;
  return want && other && !isOpen(want) && isOpen(other) ? [{ ...other, points: want.points }, { ...want, points: other.points }, ...rest] : wants;
}
/** The `keep` best at first sight, no more than two of one kind. To wait and look is always among them, and so is a chest that nobody guards. */
export function search(k: Known, c: C, keep: Int, not: (p: Plan) => boolean): { plans: Plan[]; wants: Wish[] } {
  const seats = [...k.seats.values()].flatMap((at) => k.of(at) ?? []), could = KINDS.flatMap((kind) => (ABROAD.has(kind) ? seats : k.near).flatMap((i) => plans(kind, i, k, c))), wants = first(wishes(k, c), could, k, c);
  const all = could.filter((p) => !not(p)).map((p): Plan => ({ ...p, points: glance(p, k.of(p.at)!, wants, k, c) }));
  all.sort(best);
  const wait = all.find((p) => p.kind === 'wait'), of = new Map<Kind, Int>(), few = all.filter((p) => { const n = (of.get(p.kind) ?? 0) + 1; of.set(p.kind, n); return p.kind !== 'wait' && n <= 2; }), must = all.filter((p) => p === wait || (p.kind === 'raid' && isBare(k, k.of(p.at)!, c))).slice(0, 2), top = few.filter((p) => !must.includes(p)).slice(0, keep - must.length);
  return { plans: [...top, ...must], wants };
}
export const best = (a: Plan, b: Plan): Int =>
  b.points - a.points || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0) || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || (a.say.aim < b.say.aim ? -1 : a.say.aim > b.say.aim ? 1 : 0);
