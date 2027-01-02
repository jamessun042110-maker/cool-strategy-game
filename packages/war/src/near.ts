/** Who is whose enemy, who meets whom on the way, and what a leader is told of men nobody has announced. War.md, sections 4 and 5. */
import type { Band, Fact, FactId, FactOf, Int, Minute, PersonId, PlaceId, PowerId } from '@holds/contracts';
import { callOf, friendsOf } from './call.ts';
import { meets } from './day/field.ts';
import { foeOf } from './over.ts';
import { bandsIn, bandsOf, base, type C, charge, DAY, here, isFree, lately, leaderOf, menIn, NOBODY, nothing, type Out, placeAt, powerOf, standsAt, under } from './world.ts';

/** Ninety days after the last blow or the last sight of the other's men, nobody calls it a war any more. */
const WAR: Minute = 90 * DAY, FEW = 10, HALF_A_DAY = 720;

/** How two powers made an end of it the last time: the war of a call was over, or there is a treaty. Blows that are older count no more. */
export function ended(a: PowerId, b: PowerId, c: C): Fact | null {
  const { powers } = c.s.slices.rivals, { vows } = c.s.slices.court, of = (p: PersonId | null): PowerId | null => (p ? powerOf(p, c.s)?.id ?? null : null);
  let last: Fact | null = null;
  for (const w of [a, b]) for (const about of [powers[w]?.head, powers[w]?.seat]) if (about) for (const f of lately(c.s, about, c.s.slices.time.now - WAR, 'war.over', 'vow.made')) {
    if (last && f.at <= last.at) break;
    // It is told at the seat of whoever called, and names people. Some of them may be dead by now.
    const call = f.kind === 'war.over' ? f.cause.map((id) => c.s.facts[id]).find((x) => x?.kind === 'war.called') : undefined;
    const sides = f.kind === 'war.over' ? [...[f.by, ...f.who].map(of), ...Object.values(powers).filter((x) => x.seat === f.where).map((x) => x.id), call?.kind === 'war.called' ? foeOf(call, c) : null] : vows[f.data.vow]?.kind === 'treaty' ? [f.by, ...(f.act?.to ?? f.who)].map(of) : [];
    if (sides.includes(a) && sides.includes(b)) last = f;
  }
  return last;
}
export const atWar = (a: PowerId, b: PowerId, c: C): boolean => blowOf(a, b, c) !== null;
/** What began it, for whoever asks from outside: a call that is still open, or the last blow. */
export function warOf(a: PowerId, b: PowerId, c: C): FactId | null {
  const { powers } = c.s.slices.rivals, peace = ended(a, b, c)?.at ?? -1;
  for (const [w, foe] of [[a, b], [b, a]] as const) for (const x of c.mine.calls) { const f = callOf(x, c); if (f && x.by === powers[w]?.head && f.at > peace && foeOf(f, c) === foe) return f.id; }
  return blowOf(a, b, c);
}
function blowOf(a: PowerId, b: PowerId, c: C): FactId | null {
  if (a === b || a === NOBODY || b === NOBODY) return null;
  const owns = (w: PowerId, at: PlaceId | null): boolean => at !== null && placeAt(at, c.s)?.answersTo === w;
  for (const x of c.mine.sieges) if ((x.by === a && owns(b, x.at)) || (x.by === b && owns(a, x.at))) for (const f of lately(c.s, x.at, x.since, 'siege.set')) return f.id;
  const since = Math.max(c.s.slices.time.now - WAR, (ended(a, b, c)?.at ?? -1) + 1);
  for (const f of lately(c.s, a, since, 'field.won', 'field.lost', 'raid.done', 'enemy-in-sight'))
    if (f.kind === 'field.won' ? f.data.of === b || f.data.over === b : f.kind === 'field.lost' ? f.data.of === b || f.data.to === b : owns(b, f.where) || f.data.of === b) return f.id;
  for (const f of lately(c.s, b, since, 'raid.done', 'enemy-in-sight')) if (owns(a, f.where)) return f.id;
  return null;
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

/** Riders under arms have come over a border at peace. Everybody there knows whose land it is, and it is told as one thing, however many captains they have. */
export function trespass(f: FactOf<'came'>, c: C): Out {
  const at = f.where && placeAt(f.where, c.s), from = placeAt(f.data.from ?? 'l:', c.s), out = nothing(c), bands = at && f.act ? bandsIn(f.act, c).filter((b) => standsAt(b) === at.id && b.captain === (f.by ?? b.captain)) : [], of = bands[0]?.of, whose = at ? at.answersTo : null;
  if (!at || at.held === undefined || !of || !whose || from?.answersTo === whose || friendsOf(of, c).includes(whose) || menIn(bands) < FEW || warOf(of, whose, c)) return out;
  for (const x of lately(c.s, at.id, c.s.slices.time.now - DAY, 'border.crossed')) if (x.data.by === of) return out;
  const over = from ? c.ask.land.beside?.(at.id, c.s).find((x) => x.at === from.id)?.over[0] ?? null : null;
  return { ...out, facts: [{ ...here(c.s, at.id, f.by, [f.id], { act: f.act, who: at.holder ? [at.holder] : [] }), kind: 'border.crossed', data: { of: whose, by: of, over, men: menIn(bands) } }] };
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
