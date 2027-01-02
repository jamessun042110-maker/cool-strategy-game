/** What men eat on the way, and the morning on which they go home for the cut. War.md, section 4. */
import type { Band, FactId, FactOf, Form, Int, Json, PersonId, Place, PlaceId } from '@holds/contracts';
import { inBattle } from './day/field.ts';
import { cutAfter, friendsOf, SERVICE } from './call.ts';
import { grazing, outfit } from './riders.ts';
import { heir, home, strays } from './road.ts';
import { daysInside, ringHolds, siegeAt } from './siege.ts';
import {
  act, also, bandsIn, bandsOf, base, type C, DAWN, dawnAfter, DAY, due, form, handsAt, here, isFree, lately, leaderOf, menIn, nothing, type Out, placeAt, placeOf, powerOf, standsAt, strongest, why, withYou,
} from './world.ts';

/** Man-days in a sack, days of bread a man carries, and days between two visits to the same store. */
const SACK = 30, CARRY = 10, VISIT = 5, STAYS = 30 * DAY, SENT = 40;

export const first = (now: number): Out['dues'][number] => due('day', dawnAfter(now));

/** Every morning, before anybody forms a line. */
export function day(c: C): Out {
  const { now } = c.s.slices.time, places = new Map<PlaceId, Band[]>(), outs: Out[] = [{ ...nothing(c), dues: [first(now)] }, ringHolds(c)];
  strays(c);
  grazing(c);
  for (const b of bandsOf(c, () => true)) {
    const at = standsAt(b), place = at && placeAt(at, c.s);
    // At home everybody eats in his own house, and the guard at the seat's table.
    if (place && isHome(b, place, c)) {
      b.food = CARRY * b.men;
      if (b.homeBy !== null && now >= b.homeBy && !inBattle(place.id, c)) delete c.mine.bands[b.id];
      continue;
    }
    const shut = siegeAt(at, c);
    // Whoever is shut in eats what there is inside, and nobody leaves.
    if (place && shut && !friendsOf(shut.by, c).includes(b.of)) { b.food = daysInside(place, shut.halfRations, c) > 0 ? CARRY * b.men : Math.max(0, b.food - b.men); continue; }
    // Riders live off their own animals, and off what the grass feeds.
    b.food = b.kit ? CARRY * b.men : Math.max(0, b.food - b.men);
    if (place) places.set(place.id, [...(places.get(place.id) ?? []), b]);
  }
  for (const [at, bands] of [...places].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (inBattle(at, c)) continue;
    outs.push(...hostsIn(bands).map((host) => eats(host, placeAt(at, c.s)!, c)));
    // Who leads whom is settled before the first of them goes.
    for (const [who, own] of [...new Set(bands.map((b) => b.captain))].map((who) => [who, bands.filter((b) => b.captain === who)] as const)) outs.push(leaves(who, own, c));
  }
  return also(...outs);
}
const isHome = (b: Band, p: Place, c: C): boolean => b.from === p.id || (b.from === null && p.answersTo === b.of && c.s.slices.rivals.powers[b.of]?.seat === p.id);
const hostsIn = (bands: readonly Band[]): Band[][] => [...new Set(bands.map((b) => b.of))].sort().map((of) => bands.filter((b) => b.of === of).sort(strongest));

/** Whoever comes through with less than five days of bread takes some, unless he has come to fight there. */
export const feeds = (bands: readonly Band[], at: PlaceId, c: C): Out => { const p = placeAt(at, c.s); return p ? also(nothing(c), ...hostsIn(bands.filter((b) => standsAt(b) === p.id && !isHome(b, p, c))).map((h) => eats(h, p, c))) : nothing(c); };
/** A host with less than five days of bread takes up to a sack from each house, every five days. Not from a place it lies before. */
function eats(host: readonly Band[], place: Place, c: C): Out {
  const out = nothing(c), [lead] = host, men = menIn(host), has = host.reduce((n, b) => n + b.food, 0), { now } = c.s.slices.time;
  if (!lead) return out;
  if (siegeAt(place.id, c)) return sends(host, place.id, c);
  if (has >= VISIT * men) return out;
  for (const f of lately(c.s, place.id, now - VISIT * DAY + DAWN, 'stock.drawn')) if (f.by && host.some((b) => b.captain === f.by) && f.data.from === place.id) return out;
  const n = Math.min(Math.ceil((CARRY * men - has) / SACK), place.households, place.stock.grain);
  if (n < 1) return sends(host, place.id, c);
  loads(host, n * SACK);
  out.facts.push({ ...here(c.s, place.id, lead.captain, [], { cause: lastly(lead, c) }), kind: 'stock.drawn', data: { from: place.id, stock: 'grain', n, to: null } });
  return out;
}
/** Where there is nothing to take, carts come from the nearest store that is theirs, and lose a tenth on five days of road. */
function sends(host: readonly Band[], at: PlaceId, c: C): Out {
  const out = nothing(c), lead = host[0]!, { now } = c.s.slices.time, men = menIn(host), has = host.reduce((n, b) => n + b.food, 0), load = Math.ceil((CARRY * men) / SACK);
  if (c.s.slices.time.queue.some((q) => 'due' in q.what && q.what.due.to === 'war' && q.what.due.what === 'carts' && (q.what.due.data as unknown as Carts).at === at && (q.what.due.data as unknown as Carts).of === lead.of)) return out;
  const stores = Object.values(c.s.slices.land.places).filter((p) => p.answersTo === lead.of && p.id !== at && p.stock.grain > 1 && !siegeAt(p.id, c)).flatMap((p) => { const way = c.ask.land.travel(p.id, at, 'cart', now, c.s); return way ? [{ p, minutes: way.minutes }] : []; }).sort((a, b) => a.minutes - b.minutes || (a.p.id < b.p.id ? -1 : 1));
  // The nearest that can fill the carts without going short itself, or else the fullest.
  const from = stores.find((x) => x.p.stock.grain >= 2 * load) ?? [...stores].sort((a, b) => b.p.stock.grain - a.p.stock.grain)[0], n = from ? Math.min(load, Math.floor(from.p.stock.grain / 2)) : 0;
  if (!from || n < 1 || has >= men * (Math.ceil(from.minutes / DAY) + 4)) return out;
  out.facts.push({ ...here(c.s, from.p.id, lead.captain, lastly(lead, c)), kind: 'stock.drawn', data: { from: from.p.id, stock: 'grain', n, to: null } });
  out.dues.push(due('carts', now + from.minutes, { at, of: lead.of, n: n - Math.floor((n * from.minutes) / (50 * DAY)) }));
  return out;
}
interface Carts { at: PlaceId; of: Band['of']; n: Int }
export function carts(d: Json, c: C): Out {
  const { at, of, n } = d as unknown as Carts;
  loads(bandsOf(c, (b) => b.of === of && standsAt(b) === at), n * SACK);
  return nothing(c);
}
/** Bread is shared out by heads. */
function loads(host: readonly Band[], days: Int): void { const men = Math.max(1, menIn(host)); for (const b of host) b.food += Math.floor((days * b.men) / men); }
/** What brought them here: their coming, or whatever is known of them last. */
function lastly(b: Band, c: C): FactId[] { for (const f of lately(c.s, b.captain, 0, 'band.arrived', 'came', 'war.called', 'band.left')) return [f.id]; return []; }

/**
 * Whoever has a date goes on that morning. Whoever has had no bread left asks himself every third day what he is doing there.
 * If their captain is elsewhere, or has others there who have to stay, somebody else of theirs leads them, or they find their own way.
 */
function leaves(who: PersonId, bands: readonly Band[], c: C): Out {
  const { now } = c.s.slices.time, out = nothing(c), at = standsAt(bands[0]!)!, there = isFree(who, c.s) && placeOf(who, c.s) === at;
  const over = bands.filter((b) => b.homeBy !== null && now >= b.homeBy && !keptBack(b, c)), errand = over.find((b) => b.id === withYou(who)), due = over.filter((b) => b !== errand);
  if (errand) delete c.mine.bands[errand.id];
  if (who === leaderOf(c.s)) return out;
  if (due.length > 0 && there && due.length === bands.filter((b) => b !== errand).length) { out.acts.push(...home(due, c, lastly(due[0]!, c))); return out; }
  for (const b of due) {
    // Nobody leaves men of his own behind to bring somebody else's home.
    const next = heir(b, [who, ...bandsOf(c, (x) => standsAt(x) === at).map((x) => x.captain), ...Object.values(c.s.slices.rivals.powers).flatMap((w) => w.head ?? [])], c);
    if (next) { b.captain = next; out.acts.push(...home([b], c, lastly(b, c))); } else delete c.mine.bands[b.id];
  }
  const left = bands.filter((b) => b !== errand && !due.includes(b)), b = left.find((x) => x.food === 0);
  if (!b || !there || Math.floor(now / DAY) % 3 !== 0) return out;
  const head = c.s.slices.rivals.powers[b.of]?.head, asked = act({ by: head ?? who, verb: 'ask', venue: 'hall', to: [who], at, about: b.id, want: [{ that: 'stays', who: b.id, what: at }] });
  const { does, because } = head && head !== who ? c.ask.mind.decide(who, asked, c.s) : { does: 'usual', because: null };
  if (does !== 'refuses' && does !== 'leaves' && does !== 'stalls' && does !== 'says-yes-does-little') return out;
  const acts = home(left, c, lastly(b, c));
  if (acts[0]) out.facts.push({ ...here(c.s, at, who, lastly(b, c), { act: acts[0] }), kind: 'order.bent', data: { aim: 'come-back' }, because: because ? [...why('because.no-bread', 2, 'cannot'), because[0]] : why('because.no-bread', 2, 'cannot') });
  out.acts.push(...acts);
  return out;
}
/** They have been asked to stay through the cut, and have said yes. It holds for thirty days. */
function keptBack(b: Band, c: C): boolean {
  for (const f of lately(c.s, b.captain, c.s.slices.time.now - STAYS, 'answered')) if (f.by === b.captain && f.act?.want.some((g) => g.that === 'stays' && g.who === b.id)) return ['as-you-would', 'own-way', 'usual'].includes(f.data.does);
  return false;
}
/** A captain whose men are wanted at home can be asked to stay, by whoever leads. */
export function can(who: PersonId, c: C): Form[] {
  const own = powerOf(who, c.s), at = placeOf(who, c.s), { now } = c.s.slices.time;
  if (!own || !at || c.mine.field) return [];
  const bands = bandsOf(c, (b) => b.of === own.id && b.homeBy !== null && b.homeBy < now + 10 * DAY && standsAt(b) === at && b.from !== at && b.captain !== who && placeOf(b.captain, c.s) === at);
  return bands.map((b) => form({ verb: 'ask', at, venue: 'hall', to: [b.captain], upTo: 1, about: [b.id], goals: { want: [{ that: 'stays', who: b.id, what: at }] } }));
}

// ------------------------------------------------------------------ what somebody takes along

/** Grain goes onto the carts, and up to forty hands of the place go along under whoever carries the sentence. */
export function takesAlong(f: FactOf<'set-out'>, c: C): Out {
  const out = nothing(c), a = f.act, by = f.by, at = f.where, place = at && placeAt(at, c.s), stock = a?.say?.means.stock, { now } = c.s.slices.time;
  if (!a || !by || !place || !stock) return out;
  const id = withYou(by), of = place.answersTo, hands = Math.min(SENT, stock.hands ?? 0, handsAt(place, c.mine));
  // Only where they begin, and not again at every place on the way.
  if (!of || started(by, a.at, f, c)) return out;
  const kit = hands > 0 ? outfit(place, of, hands, false, c) : null;
  if (hands > 0 && !c.mine.bands[id]) c.mine.bands[id] = { id, of, captain: by, from: place.id, men: hands, ...(kit ? { kit } : { mounted: false }), at: place.id, homeBy: Math.min(dawnAfter(now) + SERVICE, cutAfter(now)), food: CARRY * hands, unpaid: 0 };
  // Whoever has no band carries grain to somebody, and not for himself.
  const bands = bandsIn(a, c).filter((b) => standsAt(b) === place.id), n = a.say!.means.bands.length > 0 ? Math.min(stock.grain ?? 0, place.stock.grain) : 0;
  if (n < 1) return out;
  loads(bands, n * SACK);
  out.facts.push({ ...here(c.s, place.id, by, [f.id]), kind: 'stock.drawn', data: { from: place.id, stock: 'grain', n, to: null } });
  return out;
}
/** Whether this is a later stretch of the same way. */
function started(by: PersonId, to: PlaceId, now: FactOf<'set-out'>, c: C): boolean {
  for (const f of lately(c.s, by, now.at, 'came')) if (f.id !== now.id && f.at === now.at && f.act?.at === to && base(f.where ?? 'l:') !== base(to)) return true;
  return false;
}
