/** A place that is shut in: who holds the ring, what is still inside, who might open, and the morning on which it is over. War.md, section 13. */
import type { Act, Band, Fact, FactId, FactKind, Form, Goal, Int, Json, Minute, PersonId, Place, PlaceId, PowerId, Siege } from '@holds/contracts';
import { friendsOf } from './call.ts';
import { flee } from './day/end.ts';
import { inBattle, meets } from './day/field.ts';
import { ended } from './near.ts';
import { home } from './road.ts';
import {
  act, also, bandsOf, base, BREATH, type C, DAY, due, form, handsAt, here, isFree, lately, leaderOf, type Made, menIn, nothing, order, type Out, placeAt, placeOf, powerOf, present, type S, say, standsAt, strongest, under, why,
} from './world.ts';

const FIVE = 5 * DAY, NIGHT = Math.floor(DAY / 2), PROMISED = 180 * DAY, FILTH = 30 * DAY;
/** Defenders on a wall, and men outside for each hundred of them: an open place, a bank, stone. */
const STORM = [210, 250, 333] as const;

export const siegeAt = (at: PlaceId | null, c: C): Siege | null => (at ? c.mine.sieges.find((x) => x.at === base(at)) ?? null : null);
const inside = (p: Place, c: C): Int => menIn(garrison(p, c)) + Math.floor(handsAt(p, c.mine) / 2);
const garrison = (p: Place, c: C): Band[] => bandsOf(c, (b) => standsAt(b) === p.id && p.answersTo !== null && friendsOf(p.answersTo, c).includes(b.of));
const ring = (x: Pick<Siege, 'at' | 'by'>, c: C): Band[] => { const sides = friendsOf(x.by, c); return bandsOf(c, (b) => standsAt(b) === x.at && sides.includes(b.of)).sort(strongest); };
/** Whoever is inside a ring stays there, except those whose ring it is and whom they hold. On the day of a battle people get through. */
export function shut(who: PersonId, s: S): boolean {
  const c = { s, mine: s.slices.war } as C, x = siegeAt(placeOf(who, s), c);
  if (!x || inBattle(x.at, c)) return false;
  const sides: (PowerId | null | undefined)[] = friendsOf(x.by, c), [fought] = lately(s, x.at, s.slices.time.now - NIGHT, 'field.won', 'field.lost');
  // Whoever has been set free there is let through.
  for (const f of lately(s, who, s.slices.time.now - DAY, 'after.free' as FactKind)) if (f.where === x.at && f.who.includes(who)) return false;
  return !fought && !sides.includes(under(who, s)) && !sides.includes(s.slices.war.taken[who]?.by);
}
/** Who leads outside: the head of that power if they are there, then their own captains, and a friend's only if there is nobody else. */
function eldest(x: Pick<Siege, 'at' | 'by'>, c: C): PersonId | null {
  const head = c.s.slices.rivals.powers[x.by]?.head ?? null, there = ring(x, c).filter((b) => isFree(b.captain, c.s) && placeOf(b.captain, c.s) === x.at);
  return there.length > 0 && isFree(head, c.s) && placeOf(head, c.s) === x.at ? head : (there.find((b) => b.of === x.by) ?? there[0])?.captain ?? null;
}
/** Days of bread left inside: four sacks a month for a household, one for a man of the garrison, and half of it if the holder says so. */
export function daysInside(p: Place, half: boolean, c: C): Int {
  const month = 4 * p.households + menIn(garrison(p, c));
  return Math.floor(((p.larder + p.stock.grain) * 30 * (half ? 2 : 1)) / Math.max(1, month));
}

/** A `take` with a day later than five days off. The host lies down before the place, or joins those who lie there already. */
export function begins(a: Act, of: PowerId, cause: FactId[], c: C): Out {
  const place = placeAt(a.at, c.s), now = c.s.slices.time.now, old = siegeAt(a.at, c);
  if (!place || (old && friendsOf(of, c).includes(old.by))) return nothing(c);
  const x: Siege = { at: place.id, by: of, since: now, halfRations: false, offer: null };
  c.mine.sieges.push(x);
  if (menIn(ring(x, c)) < inside(place, c)) {
    c.mine.sieges.pop();
    // Whoever is on the last stretch to them will be here today.
    const sides = friendsOf(of, c), coming = bandsOf(c, (b) => typeof b.at !== 'string' && base(b.at.road[1]) === place.id && b.at.due <= now + NIGHT && sides.includes(b.of)), last = Math.max(...coming.map((b) => (typeof b.at === 'string' ? now : b.at.due)));
    return menIn(ring(x, c)) + menIn(coming) >= inside(place, c) ? { ...nothing(c), dues: [due('siege.set', last + BREATH, { of, cause }, a)] } : few(a, c, cause);
  }
  return { ...nothing(c), facts: [{ ...here(c.s, place.id, a.by, cause, { act: a, who: [place.holder, place.voice].filter((p, i, all): p is PersonId => p !== null && all.indexOf(p) === i) }), kind: 'siege.set', data: { of } }], dues: [due('siege', now + FIVE, { at: place.id, since: now }), ...(typeof a.say?.by === 'number' ? [due('siege.date', a.say.by, { at: place.id, since: now, act: a } as unknown as Json)] : [])] };
}
/** They waited for the last of theirs, and lie down together. */
export function late(d: Json, a: Act | undefined, c: C): Out {
  const { of, cause } = d as { of: PowerId; cause: FactId[] }, at = a && base(a.at);
  return !a || !isFree(a.by, c.s) || placeOf(a.by, c.s) !== at || siegeAt(at, c) || placeAt(at, c.s)?.answersTo === of ? nothing(c) : begins(a, of, cause, c);
}
/** Fewer than stand inside: nobody can keep them there. */
const few = (a: Act, c: C, cause: Made['cause']): Out => ({ ...nothing(c), facts: [order(a, c, 'take', cause, why('because.too-few', 2))], acts: home(a.say!.means.bands.flatMap((id) => c.mine.bands[id] ?? []).filter((b) => standsAt(b) === base(a.at)), c, [], base(a.at)) });

/** Every morning: is the ring still closed? */
export function ringHolds(c: C): Out {
  const outs: Out[] = [nothing(c)];
  for (const x of [...c.mine.sieges]) {
    const place = placeAt(x.at, c.s), outside = ring(x, c), peace = place?.answersTo ? ended(x.by, place.answersTo, c) : null;
    // The besieged do not get out of it because their own call has come to an end.
    const over = peace && peace.at >= x.since && (peace.kind !== 'war.over' || peace.data.how === 'treaty' || peace.by === c.s.slices.rivals.powers[x.by]?.head) ? peace : null;
    if (inBattle(x.at, c) || (place && place.answersTo !== x.by && !over && menIn(outside) >= Math.max(1, inside(place, c)))) continue;
    c.mine.sieges = c.mine.sieges.filter((y) => y !== x);
    if (!place || place.answersTo === x.by) continue;
    const lead = eldest(x, c), set = setOf(x, c), facts: Made[] = lead && set?.act && !over ? [order({ ...set.act, by: lead }, c, 'take', [set.id], why('because.too-few', 2))] : [{ ...here(c.s, x.at, null, [...(set ? [set.id] : []), ...(over ? [over.id] : [])]), kind: 'field.none', data: null }];
    outs.push({ ...nothing(c), facts, acts: home(outside, c, set ? [set.id] : [], x.at) });
  }
  return also(...outs);
}
const setOf = (x: Siege, c: C): Extract<Fact, { kind: 'siege.set' }> | null => { for (const f of lately(c.s, x.at, x.since, 'siege.set')) return f; return null; };

/** Every five days somebody inside is asked, somebody counts sacks, and somebody outside coughs. */
export function fifth(d: Json, c: C): Out {
  const { at, since } = d as { at: PlaceId; since: Minute }, x = siegeAt(at, c), place = placeAt(at, c.s), { now } = c.s.slices.time;
  if (!x || x.since !== since || !place) return nothing(c);
  const opened = asks(x, place, c);
  if (opened) return opened;
  const out: Out = { ...nothing(c), dues: [due('siege', now + FIVE, d)] }, set = setOf(x, c), cause = set ? [set.id] : [];
  const sign = (line: string, seenBy: PersonId[]): void => { if (seenBy.length > 0 && !signed(at, line, x.since, c)) out.facts.push({ ...here(c.s, at, null, cause, { seenBy }), kind: 'sign', data: { line } }); };
  // A holder who is not the player halves the measure while there is still something to halve.
  const left = daysInside(place, x.halfRations, c), within = present(at, c.s).filter((p) => !ring(x, c).some((b) => b.captain === p) && powerOf(p, c.s)?.id !== x.by), outside = present(at, c.s).filter((p) => !within.includes(p));
  if (left < 40 && place.holder !== leaderOf(c.s) && !spoken(x, c)) x.halfRations = true;
  if (place.larder * 4 <= place.households * 27) sign('sign.siege.larder', within);
  if (left <= 10) { sign('sign.siege.last-bread', within); sign('sign.siege.no-smoke', outside); }
  // Many men in one place, for longer than a month.
  if (now - since >= FILTH - 7 * DAY) sign('sign.siege.flies', outside);
  if (now - since >= FILTH) for (const b of ring(x, c)) if (c.dice.chance(300, 'camp', b.id, `${now}`)) b.men = Math.max(1, b.men - Math.max(1, Math.floor(b.men / 25)));
  return out;
}
const signed = (at: PlaceId, line: string, since: Minute, c: C): boolean => { for (const f of lately(c.s, at, since, 'sign')) if (f.data.line === line) return true; return false; };

/** Whoever inside can reach a gate: the holder, the voice, and whoever keeps it. */
const keepers = (p: Place, x: { by: PowerId }, c: C): PersonId[] =>
  [...new Set([p.holder, p.voice, ...garrison(p, c).map((b) => b.captain)])].filter((who): who is PersonId => isFree(who, c.s) && placeOf(who, c.s) === p.id && who !== leaderOf(c.s) && under(who, c.s) !== x.by);
const YES: readonly string[] = ['as-you-would', 'own-way', 'usual'];
/** The standing offer. If nobody has made one, it is the usual one: open, and nobody is hurt. */
function asks(x: Siege, p: Place, c: C): Out | null {
  const head = c.s.slices.rivals.powers[x.by]?.head ?? null, lead = eldest(x, c), by = head ?? lead;
  if (!by || !lead) return null;
  const offer: Act = x.offer ?? act({ by, verb: 'offer', at: p.id, about: p.id, say: say({ aim: 'open', about: p.id }), give: [{ that: 'loses', who: p.id, what: 's:grain', not: true }] });
  for (const who of keepers(p, x, c)) { const { does, because } = c.ask.mind.decide(who, { ...offer, to: [who] }, c.s); if (YES.includes(does)) return opens(who, lead, p, x.by, because, c); }
  return null;
}
/** Somebody inside lets them in. Nobody has fought, and whoever stood guard for the other one goes home. */
function opens(who: PersonId, lead: PersonId, p: Place, by: PowerId, because: Fact['because'], c: C): Out {
  const x = siegeAt(p.id, c), set = x && setOf(x, c), loser = p.answersTo;
  c.mine.sieges = c.mine.sieges.filter((y) => y !== x);
  const out: Out = { ...nothing(c), facts: [{ ...here(c.s, p.id, lead, set ? [set.id] : lastFor(who, c), { who: [who], act: set?.act ?? null }), kind: 'gate.opened', data: null, ...(because ? { because } : {}) }] };
  if (set?.act) out.facts.push(order(set.act, c, 'take', [0]));
  return also(out, flee(bandsOf(c, (b) => b.of === loser && b.of !== by && standsAt(b) === p.id && b.captain !== who), p.id, c));
}
const lastFor = (who: PersonId, c: C): FactId[] => { for (const f of lately(c.s, who, c.s.slices.time.now - PROMISED, 'answered')) if (f.by === who) return [f.id]; return []; };
/** In the night after a host has come: somebody who has said yes before is asked once more. */
export function secretly(at: PlaceId, by: PowerId, c: C): Out | null {
  const p = placeAt(at, c.s), head = c.s.slices.rivals.powers[by]?.head, lead = eldest({ at: base(at), by }, c);
  if (!p || !head || !lead) return null;
  for (const who of keepers(p, { by }, c)) for (const f of lately(c.s, who, c.s.slices.time.now - PROMISED, 'answered')) {
    if (f.by !== who || f.act?.by !== head || f.act.say?.aim !== 'open' || base((f.act.say.about ?? f.act.about ?? 'l:') as PlaceId) !== p.id) continue;
    const { does, because } = YES.includes(f.data.does) ? c.ask.mind.decide(who, f.act, c.s) : { does: 'refuses', because: undefined };
    if (YES.includes(does)) return opens(who, lead, p, by, because, c);
    break;
  }
  return null;
}
/** What was offered to somebody inside stands until something else is offered. */
export function offered(f: Fact, c: C): void {
  const a = f.act, x = a?.verb === 'offer' && a.say?.aim === 'open' ? siegeAt((a.say.about ?? a.about ?? a.at) as PlaceId, c) : null;
  if (a && x && powerOf(a.by, c.s)?.id === x.by) x.offer = { ...a, to: [], cause: [f.id] };
}

/** The day that was given for it. With men enough they storm it now, and otherwise they go home. */
export function dated(d: Json, c: C): Out {
  const { at, since, act: a } = d as unknown as { at: PlaceId; since: Minute; act: Act }, x = siegeAt(at, c), p = placeAt(at, c.s), lead = x && eldest(x, c);
  const me = leaderOf(c.s);
  // If you are there yourself it waits for your word.
  if (!x || x.since !== since || !p || !lead || (powerOf(me, c.s)?.id === x.by && placeOf(me, c.s) === x.at)) return nothing(c);
  if (100 * menIn(ring(x, c)) >= STORM[p.wall] * inside(p, c)) return storms({ ...a, by: lead }, c);
  c.mine.sieges = c.mine.sieges.filter((y) => y !== x);
  return few({ ...a, by: lead, say: { ...a.say!, means: { ...a.say!.means, bands: ring(x, c).map((b) => b.id) } } }, c, setOf(x, c) ? [setOf(x, c)!.id] : []);
}
const storms = (a: Act, c: C): Out => { const p = placeAt(a.at, c.s), x = siegeAt(a.at, c), set = x && setOf(x, c); return p?.answersTo && x ? meets({ at: p.id, how: 'assault', cause: set ? [set.id] : [], act: a, sides: [x.by, p.answersTo] }, c) : nothing(c); };

/** Before a place that is not yours you can storm it in the morning, or lie down before it until a day. From inside you can go out to them. */
export function can(who: PersonId, c: C): Form[] {
  const own = powerOf(who, c.s), at = placeOf(who, c.s), x = siegeAt(at, c), p = at && placeAt(at, c.s);
  if (!own || !at || !p || c.mine.field || (!x && (who !== leaderOf(c.s) || p.answersTo === own.id))) return [];
  const mine = friendsOf(own.id, c), bands = bandsOf(c, (b) => standsAt(b) === at && mine.includes(b.of)).map((b) => b.id);
  if (bands.length === 0 || (x && x.by !== own.id && p.answersTo !== own.id) || (p.answersTo !== null && p.answersTo !== own.id && mine.includes(p.answersTo))) return [];
  return [form({ verb: 'go', at, venue: 'road', about: [at], aims: ['take'], parts: p.answersTo === own.id ? ['aim', 'about', 'means'] : ['aim', 'about', 'by', 'means'], means: { stock: {}, bands, people: [] } })];
}
/** Whoever rules a place that is shut in, and is in there, can set the measure of bread: half of it lasts twice as long. */
export function rations(who: PersonId, c: C): Form[] {
  const own = powerOf(who, c.s), at = placeOf(who, c.s), x = siegeAt(at, c), p = at && placeAt(at, c.s), talk = who === leaderOf(c.s) ? c.s.slices.affairs.meeting : null;
  if (!own || !x || !p || p.answersTo !== own.id) return [];
  const to = [...new Set([p.holder, p.voice, ...garrison(p, c).map((b) => b.captain)])].filter((q): q is PersonId => q !== who && isFree(q, c.s) && placeOf(q, c.s) === p.id && (!talk || talk.who.includes(q)));
  return to.length > 0 ? [form({ verb: 'order', at: talk?.at ?? p.id, venue: talk?.venue ?? 'table', to, about: ['s:grain'], aims: ['feed'], parts: ['about'], goals: { want: [HALF(p.id, x.halfRations)] } })] : [];
}
/** "Half of the bread is held back." The same with `not`: nobody holds anything back any more. */
const HALF = (at: PlaceId, not: boolean): Goal => ({ that: 'holds', who: at, what: 's:grain', ...(not ? { not: true as const } : {}) });
const measure = (a: Act | null): Goal | undefined => (a?.verb === 'order' && a.say?.aim === 'feed' ? a.want.find((y) => y.that === 'holds' && y.what === 's:grain') : undefined);
/** Whoever rules the place has already said how much they eat. */
function spoken(x: Siege, c: C): boolean {
  for (const f of lately(c.s, leaderOf(c.s), x.since, 'order.given')) if (f.by === leaderOf(c.s) && measure(f.act)?.who === x.at) return true;
  return false;
}
export function measured(f: Fact, c: C): void {
  const a = f.act, g = measure(a), x = g?.who.startsWith('l:') ? siegeAt(g.who as PlaceId, c) : null;
  if (a && g && x && placeAt(x.at, c.s)?.answersTo === powerOf(a.by, c.s)?.id) x.halfRations = !g.not;
}
/** Somebody has won a day before the walls. If the ring was theirs it stays, unless the place is theirs now. */
export function after(at: PlaceId, winner: PowerId | null, took: boolean, c: C): void {
  c.mine.sieges = c.mine.sieges.filter((x) => x.at !== base(at) || (!took && winner !== null && friendsOf(x.by, c).includes(winner)));
}
/** From inside, against whoever holds the ring. */
export function sallies(a: Act, of: PowerId, cause: FactId[], c: C): Out {
  const x = siegeAt(a.at, c);
  return x && !friendsOf(of, c).includes(x.by) ? meets({ at: x.at, how: 'field', cause, act: a, sides: [of, x.by] }, c) : nothing(c);
}
