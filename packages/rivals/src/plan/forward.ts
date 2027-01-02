/**
 * Trying a plan forward: a year in four steps, eight times over, on what this ruler believes and never on what is so. The others may come out,
 * help each other or sit still, and places that hang loose go to the nearest door.
 */
import type { Goal, Int, PlaceId, PowerId } from '@holds/contracts';
import { byId, DAY, goal, type C } from '../half.ts';
import { daysTo, grip, might, type Idea, type Known } from './know.ts';
import { isBare, onWall, toRaid, toStorm, type Kind, type Plan } from './make.ts';
import { keeps, price } from './search.ts';
import { so, type Wish } from './want.ts';
import { thin } from './year.ts';

const RUNS = 8, SEASONS = 4;
interface Spot { i: Idea; whose: PowerId | null; men: Int; grip: Int; wall: Idea['wall'] }
/** One year as they imagine it. */
interface Run {
  k: Known; c: C; me: PowerId; board: Spot[]; made: Goal[];
  /** Who comes out against them now, and who no longer does. */
  angry: Set<PowerId>; calm: Set<PowerId>;
  strong: Map<PowerId, Int>;
  /** Men somebody has sent there this season to help. */
  helps: Map<PlaceId, Int>;
  /** Places whose old ruler is under their roof. If one of them falls away, it comes to them. */
  claims: Set<PlaceId>;
  /** Places that came over to them this year, even if somebody took them back. */
  had: Set<PlaceId>;
  roll(low: Int, high: Int, ...key: string[]): Int;
}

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

const anger = (r: Run, w: PowerId | null): void => { if (w && w !== r.me) { r.angry.add(w); r.calm.delete(w); } };
const comesOver = (x: Spot, r: Run, firm: Int): void => { anger(r, x.whose); x.whose = r.me; x.grip = firm; r.had.add(x.i.id); };
/** A place that was taken with men in it keeps half of the guard for this year. */
const garrisoned = (x: Spot, r: Run): void => { const seat = r.board.find((y) => y.i.id === r.k.power.seat), stay = Math.floor((seat?.men ?? 0) / 2); if (seat) seat.men -= stay; x.men = stay; };
/** Men against men. Whoever is beaten off is shamed by it and comes home with half of them, and the other side has lost men too. */
function fight(x: Spot, r: Run, men: Int, need: Int): boolean {
  const was = x.whose, wins = men >= need + (r.helps.get(x.i.id) ?? 0), seat = r.board.find((y) => y.i.id === r.k.power.seat);
  if (seat && !wins) seat.men = Math.floor(seat.men / 2);
  if (was) { anger(r, was); r.strong.set(was, Math.floor(((r.strong.get(was) ?? 0) * (wins ? 7 : 9)) / 10)); }
  if (!wins) r.made.push(goal('is-shamed', r.k.head, null));
  return wins;
}
const odds = (p: Plan, r: Run): boolean => r.roll(0, 99, 'odds', p.kind, p.at) < p.odds;
const loosen = (p: Plan, r: Run): void => { for (const y of r.board) if (p.hits.includes(y.i.id) && y.whose !== r.me) { y.grip--; anger(r, y.whose); } };
/** What each plan does to the year if it comes off. True: it has. */
const DEEDS: Record<Kind, (p: Plan, x: Spot, r: Run) => boolean> = {
  take(p, x, r) { const need = p.say.by === null ? toStorm(r.c, { ...x.i, wall: x.wall }, x.men) : onWall(r.c, x.i, x.men) + 1; if (!fight(x, r, p.men + p.others, need) || !odds(p, r)) return false; comesOver(x, r, 2); garrisoned(x, r); return true; },
  league(p, x, r) { if (!odds(p, r)) return false; if (p.say.at === null) { r.calm.add(p.say.about as PowerId); return true; } if (fight(x, r, p.men, toStorm(r.c, { ...x.i, wall: x.wall }, x.men))) { comesOver(x, r, 2); garrisoned(x, r); } return true; },
  // Whoever loses lambs and stores in spring has nothing until the grass comes, and asks what their ruler is there for.
  raid(p, x, r) { if (!fight(x, r, p.men, toRaid(r.c, { ...x.i, wall: x.wall }, x.men, isBare(r.k, x.i, r.c)))) return false; x.grip -= thin(r.k.now + p.ready * DAY) ? 2 : 1; if (p.say.aim === 'burn') { x.whose = null; x.men = 0; r.angry = new Set(r.strong.keys()); } return true; },
  shut(p, _, r) { loosen(p, r); return true; },
  shelter(p, _, r) { loosen(p, r); for (const at of p.hits) r.claims.add(at); return true; },
  win(p, x, r) { if (!odds(p, r)) return false; if (x.whose === r.me) x.grip++; else comesOver(x, r, 2); return true; },
  open(p, x, r) { if (!odds(p, r)) return false; comesOver(x, r, 1); garrisoned(x, r); return true; },
  marry(p, x, r) { if (!odds(p, r)) return false; if (x.whose === r.me) x.grip += 2; else if (x.whose === null) comesOver(x, r, 3); else if (r.k.at(x.i.id) === x.whose) r.calm.add(x.whose); else x.grip--; return true; },
  need(p, x, r) { if (x.whose === r.me) { x.grip += 2; return true; } if (!odds(p, r)) return false; comesOver(x, r, 2); return true; },
  peace(p, _, r) { if (!odds(p, r)) return false; r.calm.add(p.say.about as PowerId); return true; },
  mend(p, x, r) { if (p.say.aim === 'build') x.wall = x.wall === 0 ? 1 : 2; if (p.say.aim === 'collect') x.grip--; return true; },
  holder(p, x, r) { if (odds(p, r)) { x.grip = 2; return true; } x.whose = null; return false; },
  wait: () => false,
};

/** The full score of a plan in eighths: what the year is worth on the average, less what the plan costs. */
export function tryOut(p: Plan, wants: readonly Wish[], k: Known, c: C, apart: ReturnType<typeof ways>): Int {
  const me = k.power.id, strike = Math.min(SEASONS - 1, Math.floor((p.ready + p.days) / 90)), powers = [...new Set(k.near.map((i) => i.whose))].filter((w): w is PowerId => w !== null && w !== me).sort();
  const strong = new Map(powers.map((w) => [w, might(w, k.places, c)])), friends = [...k.friends].filter((w): w is PowerId => w !== null);
  let sum = 0;
  for (let run = 0; run < RUNS; run++) {
    const r: Run = { k, c, me, board: [], made: [], angry: new Set([...k.wrongs.keys()].filter((w) => !k.friends.has(w))), calm: new Set(friends), strong: new Map(strong), helps: new Map(), claims: new Set(), had: new Set(), roll: (low, high, ...key) => c.dice.int(low, high, 'forward', me, String(k.now), String(run), ...key) };
    // Old numbers are wrong numbers: whoever counted a year ago may be off by a third.
    r.board = k.near.map((i) => ({ i, whose: i.whose, grip: grip(k, i, c), wall: i.wall, men: Math.floor((i.men * (100 + (i.whose === me ? 0 : r.roll(-30, 30, 'men', i.id)))) / 100) }));
    const { board } = r, before = board.filter((x) => x.whose === me).length, deep = p.say.means.bands.length > 0 ? p.men : 0;
    for (let season = 0; season < SEASONS; season++) {
      r.helps = new Map();
      for (const w of powers) {
        const does = r.roll(0, 99, 'does', w, String(season)), feared = k.fears.has(w) && !r.calm.has(w), cross = does >= 15 || feared, men = r.strong.get(w)!, mine = board.filter((x) => x.whose === w);
        if (mine.length === 0) continue;
        if (does < (r.angry.has(w) ? 50 : feared ? 40 : 15)) {
          // They come out against the weakest place within five days of one of theirs. Whoever is angry or feared comes to this ruler, until a peace or a league has made them think again.
          const prey = board.filter((x) => x.whose !== w && (!cross || x.whose === me) && !(x.whose === me && r.calm.has(w)) && mine.some((y) => apart(y.i.id, x.i.id) <= 5)).map((x) => ({ x, id: x.i.id, need: toStorm(c, { ...x.i, wall: x.wall }, x.men - (x.whose === me && season === strike ? Math.min(x.men, deep) : 0)) })).sort((a, b) => a.need - b.need || byId(a, b))[0];
          if (prey && men >= prey.need) { prey.x.whose = w; prey.x.grip = 1; } else r.strong.set(w, men - Math.floor(men / 10));
        } else if (does < 60) {
          const watched = mine.sort((a, b) => a.grip - b.grip || byId(a.i, b.i))[0]!;
          r.helps.set(watched.i.id, Math.floor(men / 4));
        }
      }
      if (season === strike) { const x = board.find((y) => y.i.id === p.at) ?? { i: k.of(p.at)!, whose: k.of(p.at)!.whose, men: 0, grip: 2, wall: 0 }; if (DEEDS[p.kind](p, x, r)) r.made.push(...p.brings); }
      for (const x of board) {
        if (x.whose === null || x.grip > 0 || x.i.id === k.power.seat || k.seats.get(x.whose) === x.i.id || r.roll(0, 99, 'leaves', x.i.id, String(season)) >= 25) continue;
        if (r.claims.has(x.i.id)) { comesOver(x, r, 1); continue; }
        const door = board.filter((y) => y.whose !== null && y.whose !== x.whose && apart(x.i.id, y.i.id) <= 4).sort((a, b) => apart(x.i.id, a.i.id) - apart(x.i.id, b.i.id) || byId(a.i, b.i))[0];
        if (door) { x.whose = door.whose; x.grip = 1; }
      }
    }
    const now = new Map(board.map((x) => [x.i.id, x.whose])), dream = { whose: (at: PlaceId): PowerId | null => (now.has(at) ? now.get(at)! : k.of(at)?.whose ?? null), made: r.made, peace: [...r.angry].every((w) => r.calm.has(w)) };
    sum += board.filter((x) => x.whose === me).length - before + wants.reduce((n, w) => n + (so(w.goal, dream, k, c) ? w.points : w.goal.that === 'gets' && w.goal.who === k.head && r.had.has(w.goal.what as PlaceId) ? Math.floor(w.points / 2) : 0), 0);
    if (now.get(k.power.seat) !== me) sum -= c.tune('rivals.seat');
  }
  return sum + keeps(p, k, c) - price(p);
}
