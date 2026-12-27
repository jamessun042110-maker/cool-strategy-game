/** Who is whose enemy, who meets whom on the way, and what a leader is told of men nobody has announced. War.md, sections 4 and 5. */
import type { Band, FactId, FactOf, Int, Minute, PlaceId, PowerId } from '@holds/contracts';
import { friendsOf } from './call.ts';
import { meets } from './day/field.ts';
import { bandsIn, bandsOf, base, type C, charge, DAY, here, isFree, lately, leaderOf, menIn, NOBODY, nothing, type Out, placeAt, standsAt, under } from './world.ts';

/** Ninety days after the last blow or the last sight of the other's men, nobody calls it a war any more. */
const WAR: Minute = 90 * DAY, FEW = 10, HALF_A_DAY = 720;

export function atWar(a: PowerId, b: PowerId, c: C): boolean {
  if (a === b || a === NOBODY || b === NOBODY) return false;
  const owns = (w: PowerId, at: PlaceId | null): boolean => at !== null && placeAt(at, c.s)?.answersTo === w;
  if (c.mine.sieges.some((x) => (x.by === a && owns(b, x.at)) || (x.by === b && owns(a, x.at)))) return true;
  for (const f of lately(c.s, a, c.s.slices.time.now - WAR, 'field.won', 'field.lost', 'raid.done', 'enemy-in-sight', 'war.over')) {
    if (f.kind === 'war.over') { if (f.who.some((p) => c.s.slices.rivals.powers[b]?.head === p)) return false; continue; }
    if (f.kind === 'field.won' ? f.data.of === b || f.data.over === b : f.kind === 'field.lost' ? f.data.of === b || f.data.to === b : owns(b, f.where) || f.data.of === b) return true;
  }
  for (const f of lately(c.s, b, c.s.slices.time.now - WAR, 'raid.done', 'enemy-in-sight')) if (owns(a, f.where)) return true;
  return false;
}
/** Hosts at a place that are at war with somebody who comes there. A garrison in its own place is no host. */
const foesAt = (at: PlaceId, of: PowerId, c: C): PowerId[] => {
  const mine = friendsOf(of, c), there = bandsOf(c, (b) => standsAt(b) === base(at) && !mine.includes(b.of) && placeAt(at, c.s)?.answersTo !== b.of);
  return [...new Set(there.map((b) => b.of))].filter((w) => atWar(of, w, c));
};
/** Somebody has come to the end of their march, and others stand there already. */
export function crosses(f: FactOf<'came'>, c: C): Out {
  const a = f.act, at = f.where, bands: Band[] = a && at && base(a.at) === base(at) ? bandsIn(a, c).filter((b) => standsAt(b) === base(at)) : [], of = bands[0]?.of;
  if (!at || !of) return nothing(c);
  const [foe] = foesAt(at, of, c);
  return foe ? meets({ at: base(at), how: 'field', cause: [f.id], act: null, sides: [of, foe] }, c) : nothing(c);
}

/** Ten armed men nobody has spoken of, within half a day of the leader. */
export function strangers(f: FactOf<'set-out'>, c: C): Out {
  const a = f.act, me = leaderOf(c.s), body = f.by && c.s.slices.time.bodies[f.by]?.at, where = c.s.slices.time.bodies[me]?.at, own = under(me, c.s);
  if (!a || !body || typeof body === 'string' || !where || !isFree(me, c.s)) return nothing(c);
  const bands = bandsIn(a, c), of = bands[0]?.of, men: Int = menIn(bands), goal = placeAt(a.at, c.s), { now } = c.s.slices.time;
  if (!of || men < FEW || f.by === me || (own && friendsOf(own, c).includes(of)) || known(bands, f.id, c)) return nothing(c);
  const at = typeof where === 'string' ? base(where) : base(where.road[1]), to = base(body.road[1]), far = to === at ? 0 : c.ask.land.travel(to, at, 'foot', now, c.s)?.minutes ?? Infinity;
  // Whoever comes against the place itself is announced as what they are.
  if (far > HALF_A_DAY || (goal?.id === at && goal.answersTo === own)) return nothing(c);
  for (const x of lately(c.s, at, now - 5 * DAY, 'enemy-in-sight')) if (x.where === at) return nothing(c);
  const common = here(c.s, at, null, [f.id]);
  return { ...nothing(c), facts: [{ ...common, kind: 'enemy-in-sight', charges: [charge('F', 3, -1, 'pressed', common.seenBy)], data: { of: null, men } }] };
}
/** The leader has heard of these men before today. */
const known = (bands: readonly Band[], now: FactId, c: C): boolean => {
  const heard = c.s.slices.court.heard[leaderOf(c.s)] ?? [], ids = new Set(bands.map((b) => b.id));
  for (let i = heard.length - 1; i >= 0 && heard[i]!.at > c.s.slices.time.now - 10 * DAY; i--) { const f = c.s.facts[heard[i]!.fact]; if (f && f.id !== now && (f.kind === 'band.left' || f.kind === 'band.arrived') && ids.has(f.data.band)) return true; }
  return false;
};
