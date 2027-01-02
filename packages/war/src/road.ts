/** Men on the road: whoever leads them takes them along, and the other captains walk beside with their own. */
import type { Act, Aim, Band, BandId, Fact, FactId, FactOf, Form, Json, PersonId, PlaceId, PostId, PowerId } from '@holds/contracts';
import { comers } from './call.ts';
import { fixed } from './day/kept.ts';
import { feeds } from './food.ts';
import { act, alive, also, bandsIn, bandsOf, base, byId, type C, charge, DAY, due, form, here, isFree, lately, leaderOf, type Made, menIn, nothing, type Out, placeAt, placeOf, powerOf, present, say, seatOf, standsAt, under, WATCH, withYou } from './world.ts';

/** What nobody lets come near without a word at the gate. */
const HARMS: readonly Aim[] = ['take', 'raid', 'burn', 'cross', 'chase'];
/** A captain goes with his own band. If he is dead, held or elsewhere, whoever gives the order leads them. */
const walks = (b: Band, by: PersonId, c: C): boolean => b.captain !== by && isFree(b.captain, c.s) && (placeOf(b.captain, c.s) === null ? standsAt(b) === null : placeOf(b.captain, c.s) === standsAt(b));

/** The times somebody has set out since they last left a place, the newest first. Whoever turns round on the way has more than one. */
function journey(by: PersonId, c: C): FactOf<'set-out'>[] {
  const found: FactOf<'set-out'>[] = [];
  for (const x of lately(c.s, by, c.s.slices.time.now - 90 * DAY, 'set-out')) if (x.by === by) { found.push(x); if (x.where !== null && !passes(x, c)) break; }
  return found;
}
/** They have only come through there on their way to somewhere else. */
function passes(x: FactOf<'set-out'>, c: C): boolean { for (const f of lately(c.s, x.by!, x.at, 'came')) if (f.at === x.at && f.by === x.by && f.act && base(f.act.at) !== base(f.where ?? 'l:')) return true; return false; }
/** Everybody who goes along: the bands in the sentence, and whoever came along before somebody turned round. */
const along = (by: PersonId, a: Act | null, c: C, through: PlaceId | null = null): Band[] => [...new Set([...(a ? bandsIn(a, c) : []), ...journey(by, c).flatMap((x) => (x.act ? bandsIn(x.act, c) : [])).filter((b) => standsAt(b) === null || (standsAt(b) === through && b.captain === by))])];

export function setOut(f: FactOf<'set-out'>, c: C): Out {
  const out = nothing(c), a = f.act, by = f.by, others = new Map<PersonId, BandId[]>();
  if (!a || !by) return out;
  const body = c.s.slices.time.bodies[by]?.at, before = f.where === null ? journey(by, c).map((x) => x.id) : [];
  // Nobody takes men out of a line while the day lasts, or through a ring of others in the night.
  const stuck = c.mine.field && f.where && c.mine.field.at === base(f.where) ? fixed(c.mine.field, c) : [];
  for (const b of along(by, a, c, f.where && passes(f, c) ? base(f.where) : null)) {
    if (stuck.includes(b.id)) continue;
    const here = f.where === null ? followsIn(b, before, c) : standsAt(b) === base(f.where);
    if (walks(b, by, c)) { if (here) others.set(b.captain, [...(others.get(b.captain) ?? []), b.id]); continue; }
    // Nobody takes along men who are somewhere else.
    if (!here && typeof b.at === 'string') continue;
    if (body && typeof body !== 'string') b.at = { ...body, road: [...body.road] };
    out.facts.push(moves('band.left', b, by, f.where, f, c));
  }
  const own = under(by, c.s), start = f.where && base(f.where);
  if (own && start && a.say && a.say.means.bands.length > 0) for (const b of comers(own, a.say.about ?? a.at, start, a.say.aim, c)) if (b.captain !== leaderOf(c.s) && walks(b, by, c)) others.set(b.captain, [...(others.get(b.captain) ?? []), b.id]);
  for (const [who, bands] of others) {
    const goes = act({ by: who, verb: 'go', venue: 'road', at: a.at, about: a.say?.about ?? a.about, cause: [f.id], say: say({ aim: 'escort', about: a.say?.about ?? a.about, by: a.say?.by ?? null, means: { stock: {}, bands, people: [] } }) }), busy = c.s.slices.time.bodies[who]?.doing;
    // Whoever has only just come catches up as soon as his men are settled.
    if (busy && powerOf(who, c.s)) out.dues.push(due('leaves', busy.ends, bands[0]!, goes)); else out.acts.push(goes);
  }
  return out;
}
/** Somebody sets out with his men. If they are at home and he is not, he fetches them first. */
export function leavesWith(id: BandId, a: Act, c: C): Out {
  const out = nothing(c), b = c.mine.bands[id], at = b && standsAt(b), { now, bodies } = c.s.slices.time;
  if (!b || !at || b.captain !== a.by || !isFree(a.by, c.s)) return out;
  if (placeOf(a.by, c.s) === at) { out.acts.push(a); return out; }
  // Nobody walks away from men he leads elsewhere. Then somebody at home leads these.
  if (bandsOf(c, (x) => x.captain === a.by && x.id !== id && standsAt(x) !== null && standsAt(x) === placeOf(a.by, c.s)).length > 0) {
    const next = heir(b, [a.by], c);
    if (next) { b.captain = next; out.acts.push({ ...a, by: next }); } else delete c.mine.bands[id];
    return out;
  }
  if (b.homeBy !== null && b.homeBy <= now + DAY) return out;
  out.dues.push(due('leaves', now + WATCH, id, a));
  const busy = bodies[a.by]?.doing;
  if (!busy) out.acts.push(act({ by: a.by, verb: 'go', venue: 'road', at, about: at, cause: a.cause ?? [], say: say({ aim: 'hold', about: at }) }));
  return out;
}
/** Whoever walks beside somebody turns round with them. */
const followsIn = (b: Band, set: readonly FactId[], c: C): boolean => c.s.slices.time.bodies[b.captain]?.doing?.act.cause?.some((id) => set.includes(id)) === true;
const moves = (kind: 'band.left' | 'band.arrived', b: Band, by: PersonId, where: PlaceId | null, f: Fact, c: C): Made => ({ ...here(c.s, where, by, [f.id], { seenBy: f.seenBy }), kind, data: { band: b.id, of: b.of, men: b.men } });

export function came(f: FactOf<'came'>, c: C): Out {
  const out = nothing(c), a = f.act, by = f.by, at = f.where;
  if (!a || !by || !at) return out;
  for (const b of along(by, a, c)) {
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
      acts.push(act({ by: who, verb: 'go', venue: 'road', at: to, about: to, cause, say: say({ aim: 'come-back', about: to, means: { stock: {}, bands: left.map((x) => x.id), people } }) }));
      left = left.filter((x) => x.to !== to);
    }
  }
  return acts;
}
/** Who could lead a band instead of its captain: somebody of theirs who is where it is. For the guard, whoever has the post, before anybody else. */
export function heir(b: Band, not: readonly PersonId[], c: C): PersonId | null {
  const at = standsAt(b), near = at ? present(at, c.s) : onRoad(b, c), watch = b.from === null ? watchOf(b.of, c) : null;
  const fits = near.filter((p) => p !== leaderOf(c.s) && !not.includes(p) && isFree(p, c.s) && under(p, c.s) === b.of).sort();
  return watch && fits.includes(watch) ? watch : fits[0] ?? null;
}
/** Who has the post of the watch at the seat of a power. */
export const watchOf = (of: PowerId, c: C): PersonId | null => { const { posts } = c.s.slices.court; for (const id in posts) { const p = posts[id as PostId]!; if (p.of === of && p.job === 'watch_captain') return p.who; } return null; };
/** Whoever is on the road with a band. */
const onRoad = (b: Band, c: C): PersonId[] => (Object.keys(c.s.slices.time.bodies) as PersonId[]).filter((p) => placeOf(p, c.s) === null && alive(p, c.s) && along(p, null, c).includes(b));
/** Somebody else takes over the men of a captain who is dead or held, or they go home. */
export function heirs(who: readonly PersonId[], c: C): void {
  for (const b of bandsOf(c, (x) => who.includes(x.captain))) { const next = heir(b, who, c); if (next) b.captain = next; else delete c.mine.bands[b.id]; }
}
/** Men on a road whom nobody leads any more come out of it at its end. */
export function strays(c: C): void {
  for (const b of bandsOf(c, (x) => typeof x.at !== 'string')) if (typeof b.at !== 'string' && onRoad(b, c).length === 0) b.at = base(b.at.road[1]);
}
