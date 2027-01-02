/** Men on the road: whoever leads them takes them along, and the other captains walk beside with their own. */
import type { Act, Aim, Band, BandId, Fact, FactId, FactOf, Form, Json, PersonId, PlaceId } from '@holds/contracts';
import { comers } from './call.ts';
import { feeds } from './food.ts';
import { act, also, bandsIn, bandsOf, base, byId, type C, charge, DAY, due, form, here, isFree, lately, leaderOf, type Made, menIn, nothing, type Out, placeAt, placeOf, powerOf, present, say, seatOf, standsAt, under, withYou } from './world.ts';

/** What nobody lets come near without a word at the gate. */
const HARMS: readonly Aim[] = ['take', 'raid', 'burn', 'cross', 'chase'];
/** A captain goes with his own band. If he is dead, held or elsewhere, whoever gives the order leads them. */
const walks = (b: Band, by: PersonId, c: C): boolean => b.captain !== by && isFree(b.captain, c.s) && (placeOf(b.captain, c.s) === null ? standsAt(b) === null : placeOf(b.captain, c.s) === standsAt(b));

export function setOut(f: FactOf<'set-out'>, c: C): Out {
  const out = nothing(c), a = f.act, by = f.by, others = new Map<PersonId, BandId[]>();
  if (!a || !by) return out;
  const body = c.s.slices.time.bodies[by]?.at;
  for (const b of bandsIn(a, c)) {
    const here = f.where !== null && standsAt(b) === base(f.where);
    if (walks(b, by, c)) { if (here) others.set(b.captain, [...(others.get(b.captain) ?? []), b.id]); continue; }
    // Nobody takes along men who are somewhere else.
    if (!here && typeof b.at === 'string') continue;
    if (body && typeof body !== 'string') b.at = { ...body, road: [...body.road] };
    out.facts.push(moves('band.left', b, by, f.where, f, c));
  }
  const own = under(by, c.s), start = f.where && base(f.where);
  if (own && start && a.say?.aim === 'take' && a.say.means.bands.length > 0) for (const b of comers(own, a.say.about ?? a.at, start, c)) if (b.captain !== leaderOf(c.s) && walks(b, by, c)) others.set(b.captain, [...(others.get(b.captain) ?? []), b.id]);
  for (const [who, bands] of others) {
    const goes = act({ by: who, verb: 'go', venue: 'road', at: a.at, about: a.say?.about ?? a.about, cause: [f.id], say: say({ aim: 'escort', about: a.say?.about ?? a.about, by: a.say?.by ?? null, means: { stock: {}, bands, people: [] } }) }), busy = c.s.slices.time.bodies[who]?.doing;
    // Whoever has only just come catches up as soon as his men are settled.
    if (busy && powerOf(who, c.s)) out.dues.push(due('leaves', busy.ends, bands[0]!, goes)); else out.acts.push(goes);
  }
  return out;
}
const moves = (kind: 'band.left' | 'band.arrived', b: Band, by: PersonId, where: PlaceId | null, f: Fact, c: C): Made => ({ ...here(c.s, where, by, [f.id], { seenBy: f.seenBy }), kind, data: { band: b.id, of: b.of, men: b.men } });

export function came(f: FactOf<'came'>, c: C): Out {
  const out = nothing(c), a = f.act, by = f.by, at = f.where;
  if (!a || !by || !at) return out;
  for (const b of bandsIn(a, c)) {
    if (walks(b, by, c) || (typeof b.at === 'string' && standsAt(b) !== base(at))) continue;
    b.at = at;
    out.facts.push(moves('band.arrived', b, by, at, f, c));
    if (b.from !== null && b.from === at && (a.say?.aim === 'come-back' || b.id === withYou(by))) delete c.mine.bands[b.id];
  }
  return HARMS.includes(a.say?.aim ?? 'hold') && base(a.at) === base(at) ? out : also(out, feeds(bandsIn(a, c), at, c));
}
/** Whoever comes to do harm is seen a day before he is there, once for each march. If the last stretch is longer, on the morning in between. */
export function sighted(f: FactOf<'set-out'>, c: C): Out {
  const out = nothing(c), a = f.act, place = a && HARMS.includes(a.say?.aim ?? 'hold') ? placeAt(a.at, c.s) : null, bands = a ? bandsIn(a, c) : [], of = bands[0]?.of;
  if (!a || !place || !of || place.answersTo === of) return out;
  const { now } = c.s.slices.time, men = menIn(bands), data = { at: place.id, of, men, road: f.id };
  if (f.data.due - now <= DAY) return seen(data, c);
  const body = f.by ? c.s.slices.time.bodies[f.by]?.at : null;
  // The last stretch, and still more than a day of it.
  if (body && typeof body !== 'string' && base(body.road[1]) === place.id) out.dues.push(due('sight', body.due - DAY, { ...data, by: f.by, left: body.left }));
  return out;
}
interface Sight { at: PlaceId; of: Band['of']; men: number; road: FactOf<'set-out'>['id'] }
function seen(x: Sight, c: C): Out {
  for (const f of lately(c.s, x.at, c.s.slices.time.now - 5 * DAY, 'enemy-in-sight')) if (f.data.of === x.of && f.where === x.at) return nothing(c);
  const common = here(c.s, x.at, null, [x.road]);
  return { ...nothing(c), facts: [{ ...common, kind: 'enemy-in-sight', charges: [charge('F', 3, -1, 'pressed', common.seenBy)], data: { of: x.of, men: x.men } }] };
}
/** They may have turned back since. */
export function sight(d: Json, c: C): Out {
  const x = d as unknown as Sight & { by: PersonId; left: number }, body = c.s.slices.time.bodies[x.by]?.at;
  return body && typeof body !== 'string' && body.left === x.left && base(body.road[1]) === x.at ? seen(x, c) : nothing(c);
}
/** A ruler who is not the player leads his men himself, if he wants to. */
export function leads(who: PersonId, c: C): Form[] {
  const own = powerOf(who, c.s), at = placeOf(who, c.s);
  if (!own || !at || who === leaderOf(c.s)) return [];
  const bands = bandsOf(c, (b) => (b.captain === who || b.of === own.id) && standsAt(b) === at).map((b) => b.id);
  return bands.length === 0 ? [] : Object.values(c.s.slices.land.places).filter((p) => p.id !== at).sort(byId)
    .map((p) => form({ verb: 'go', at: p.id, venue: 'road', about: [p.id], aims: ['hold', 'guard', 'take', 'raid', 'burn', 'escort', 'come-back'], parts: ['aim', 'about', 'by', 'means'], means: { stock: {}, bands, people: [] } }));
}
/** Where a band belongs: where its men come from, or else the seat, or else the nearest place that is still theirs. */
export function homeOf(b: Band, c: C, not: PlaceId | null = null): PlaceId | null {
  const seat = placeAt(seatOf(b.of, c.s) ?? 'l:', c.s)?.answersTo === b.of ? seatOf(b.of, c.s) : null, first = b.from ?? seat;
  if (first && first !== not) return first;
  if (seat && seat !== not) return seat;
  const places = Object.values(c.s.slices.land.places).filter((p) => p.answersTo === b.of && p.id !== not).map((p) => ({ id: p.id, far: c.ask.land.travel(b.at, p.id, 'foot', c.s.slices.time.now, c.s)?.minutes ?? null }));
  return places.filter((p) => p.far !== null).sort((x, y) => x.far! - y.far! || (x.id < y.id ? -1 : 1))[0]?.id ?? null;
}
/** The way home, for all bands whose captains are free to lead them. Whoever leads two goes to one home first and then to the other. Whoever goes to the seat takes along whom they hold there. */
export function home(bands: readonly Band[], c: C, cause: FactId[] = [], not: PlaceId | null = null): Act[] {
  const acts: Act[] = [], me = leaderOf(c.s), held = Object.keys(c.mine.taken) as PersonId[], free = bands.filter((b) => b.captain !== me && isFree(b.captain, c.s) && placeOf(b.captain, c.s) === standsAt(b));
  for (const who of new Set(free.map((b) => b.captain))) {
    let left = free.filter((b) => b.captain === who).flatMap((b) => { const to = homeOf(b, c, not); return to ? [{ id: b.id, to, of: b.of }] : []; });
    while (left[0]) {
      const { to, of } = left[0], people = to === seatOf(of, c.s) ? held.filter((p) => c.mine.taken[p]!.by === of && placeOf(p, c.s) === placeOf(who, c.s)) : [];
      for (const p of people) held.splice(held.indexOf(p), 1);
      acts.push(act({ by: who, verb: 'go', venue: 'road', at: to, about: to, cause, say: say({ aim: 'come-back', about: to, at: to, means: { stock: {}, bands: left.map((x) => x.id), people } }) }));
      left = left.filter((x) => x.to !== to);
    }
  }
  return acts;
}
/** Somebody else takes over the men of a captain who is dead or held, or they go home. */
export function heirs(who: readonly PersonId[], c: C): void {
  for (const b of bandsOf(c, (x) => who.includes(x.captain))) {
    const heir = present(standsAt(b) ?? b.from ?? seatOf(b.of, c.s) ?? 'l:', c.s).filter((p) => p !== leaderOf(c.s) && !who.includes(p) && isFree(p, c.s) && under(p, c.s) === b.of).sort()[0];
    if (heir) b.captain = heir; else delete c.mine.bands[b.id];
  }
}
