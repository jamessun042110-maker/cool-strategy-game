/**
 * Trying a plan forward: a year in four steps, eight times over, on what this ruler believes and never on what is so. The others may come out,
 * help each other or sit still, and places that hang loose go to the nearest door.
 */
import type { Goal, Int, PlaceId, PowerId } from '@holds/contracts';
import { byId, goal, type C } from '../half.ts';
import { daysTo, grip, type Idea, type Known } from './know.ts';
import { price, toStorm, type Plan } from './search.ts';
import { so, type Wish } from './want.ts';

const RUNS = 8, SEASONS = 4;
interface Spot { i: Idea; whose: PowerId | null; men: Int; grip: Int }

/** The way between any two of these places, asked for once a turn. */
export function ways(k: Known, c: C): (a: PlaceId, b: PlaceId) => Int {
  const known = new Map<string, Int>();
  return (a, b) => {
    if (a === b) return 0;
    const key = a < b ? `${a} ${b}` : `${b} ${a}`, old = known.get(key);
    if (old !== undefined) return old;
    const n = daysTo(c, a, b, k.now) ?? 99;
    known.set(key, n);
    return n;
  };
}
/** Men a ruler could bring against somebody, as this one supposes: the guard, and a part of those they could call. */
export const might = (w: PowerId, k: Known, c: C): Int =>
  k.places.reduce((n, i) => n + (i.whose === w ? i.men + Math.floor((i.households * c.tune('rivals.levy')) / 100) : 0), 0);

/** The full score of a plan in eighths: what the year is worth on the average, less what the plan costs. */
export function tryOut(p: Plan, wants: readonly Wish[], k: Known, c: C, apart: ReturnType<typeof ways>): Int {
  const me = k.power.id, strike = Math.min(SEASONS - 1, Math.floor((p.ready + p.days) / 90)), powers = [...new Set(k.near.map((i) => i.whose))].filter((w): w is PowerId => w !== null && w !== me).sort();
  const strong = new Map(powers.map((w) => [w, might(w, k, c)]));
  let sum = 0;
  for (let run = 0; run < RUNS; run++) {
    const roll = (low: Int, high: Int, ...key: string[]): Int => c.dice.int(low, high, 'forward', me, String(k.now), String(run), ...key);
    // Old numbers are wrong numbers: whoever counted a year ago may be off by a third.
    const board: Spot[] = k.near.map((i) => ({ i, whose: i.whose, grip: grip(k, i, c), men: Math.floor((i.men * (100 + (i.whose === me ? 0 : roll(-30, 30, 'men', i.id)))) / 100) }));
    const spot = (at: PlaceId): Spot | undefined => board.find((x) => x.i.id === at), made: Goal[] = [], angry = new Set<PowerId>();
    let home = board.filter((x) => x.whose === me).length;
    const before = home;
    for (let season = 0; season < SEASONS; season++) {
      const helps = new Map<PlaceId, Int>();
      for (const w of powers) {
        const does = roll(0, 99, 'does', w, String(season)), men = strong.get(w)!, mine = board.filter((x) => x.whose === w);
        if (mine.length === 0) continue;
        if (does < (angry.has(w) ? 50 : 15)) {
          // They come out against the weakest place within five days of one of theirs.
          const prey = board.filter((x) => x.whose !== w && mine.some((y) => apart(y.i.id, x.i.id) <= 5)).map((x) => ({ x, id: x.i.id, need: toStorm(c, x.i, x.men - (x.whose === me && season === strike ? Math.min(x.men, p.men) : 0)) })).sort((a, b) => a.need - b.need || byId(a, b))[0];
          if (prey && men >= prey.need) prey.x.whose = w; else strong.set(w, men - Math.floor(men / 10));
        } else if (does < 60) {
          const watched = mine.sort((a, b) => a.grip - b.grip || byId(a.i, b.i))[0]!;
          helps.set(watched.i.id, Math.floor(men / 4));
        }
      }
      if (season === strike) {
        const x = spot(p.at), was = x?.whose ?? null;
        if (x && p.kind === 'take' && was !== me) {
          const wins = p.men >= toStorm(c, x.i, x.men + (helps.get(p.at) ?? 0));
          if (wins) { x.whose = me; x.grip = 2; made.push(goal('gets', k.head, p.at)); } else made.push(goal('is-shamed', k.head, null));
          if (was) { angry.add(was); strong.set(was, Math.floor((strong.get(was) ?? 0) * (wins ? 7 : 9) / 10)); }
        }
        if (x && p.kind === 'win' && was !== me) {
          const gift = Object.keys(p.say.means.stock).length > 0 ? 25 : 0;
          if (roll(0, 99, 'yes', p.at) < (x.grip <= 0 ? 40 : 15) + gift) { x.whose = me; x.grip = 2; if (was) angry.add(was); }
        }
        if (x && p.kind === 'need') { if (was === me) x.grip += 2; else if (roll(0, 99, 'thanks', p.at) < (x.grip <= 0 ? 35 : 10)) { x.whose = me; x.grip = 2; } }
      }
      for (const x of board) {
        if (x.whose === null || x.grip > 0 || x.i.id === k.power.seat || k.seats.get(x.whose) === x.i.id || roll(0, 99, 'leaves', x.i.id, String(season)) >= 25) continue;
        const door = board.filter((y) => y.whose !== null && y.whose !== x.whose && apart(x.i.id, y.i.id) <= 4).sort((a, b) => apart(x.i.id, a.i.id) - apart(x.i.id, b.i.id) || byId(a.i, b.i))[0];
        if (door) { x.whose = door.whose; x.grip = 1; }
      }
    }
    home = board.filter((x) => x.whose === me).length;
    const dream = { whose: (at: PlaceId): PowerId | null => (spot(at) ?? { whose: k.of(at)?.whose ?? null }).whose, made };
    sum += home - before + wants.reduce((n, w) => n + (so(w.goal, dream, k, c) ? w.points : 0), 0);
    if (spot(k.power.seat)?.whose !== me) sum -= c.tune('rivals.seat');
  }
  return sum - price(p);
}
