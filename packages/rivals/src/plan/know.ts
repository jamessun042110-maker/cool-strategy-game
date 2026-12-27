/**
 * What a ruler makes of what they have heard. It is built from their View and their own list of news and from nothing else, so it can be wrong,
 * old or somebody's lie. Whoever plans, plans on this.
 */
import type { Aim, BandId, Belief, Fact, FactData, FactId, Goal, Heard, Int, Minute, PersonId, PlaceId, Power, PowerId, Ref, Tie, View } from '@holds/contracts';
import { base, byId, DAY, headed, YEAR, type C } from '../half.ts';

/** One place, as this ruler sees it. */
export interface Idea {
  id: PlaceId;
  /** Days on foot from this ruler's seat. Null: there is no way now. */
  days: Int | null;
  /** Null: it answers to nobody. */
  whose: PowerId | null;
  holder: PersonId | null;
  voice: PersonId | null;
  households: Int;
  wall: Int;
  /** Armed men inside, those of whoever holds it. */
  men: Int;
  ties: Tie[];
  /** What weighs on them there, as far as it has been told. */
  burdens: Int;
  /** When they last went hungry, and when they were last raided and by whom. */
  short: Minute | null;
  raided: { at: Minute; of: PowerId | null } | null;
  /** When this ruler last had something done about it, by aim. */
  tried: Partial<Record<Aim, Minute>>;
  asOf: Minute;
  from: PersonId | null;
  /** The news this rests on, the newest first. */
  rests: FactId[];
}
export interface Troop { id: string; whose: PowerId | null; men: Int; at: PlaceId | null; asOf: Minute }
export interface Known {
  power: Power;
  head: PersonId;
  now: Minute;
  v: View;
  places: Idea[];
  of(id: PlaceId): Idea | undefined;
  troops: Troop[];
  /** Who heads whom, as this ruler has heard. */
  heads: Map<PowerId, PersonId | null>;
  /** The seat of a power: where its head holds a place. */
  seats: Map<PowerId, PlaceId>;
  /** The places near enough to plan about, the nearest first: this ruler's own, and those within eight days or named in a goal. */
  near: Idea[];
  /** Their own people who are with them now and can be told something. */
  here: PersonId[];
}

/** Whether somebody belongs to the same house as another. Where people live is no secret. */
function together(a: PersonId | null, b: PersonId | null, whose: (at: PlaceId) => PowerId | null, c: C): boolean {
  if (a === null || b === null) return a === b;
  if (a === b) return true;
  const { people } = c.s.slices.court, { powers } = c.mine;
  const of = (p: PersonId): PowerId | null => headed(powers, p)?.id ?? (people[p] ? whose(base(people[p]!.home)) : null);
  const x = of(a);
  return x !== null && x === of(b);
}

const sayOf = (g: Goal): string => `${g.not ? 'not ' : ''}${g.that}|${g.who}|${g.what ?? ''}|${g.n ?? ''}`;
/** What a piece of news says. Two people who say the same thing in two talks make two facts with one key. */
const saysWhat = (f: Fact, h: Heard): string => (f.kind === 'said' && (h.as as FactData['said'] | null)?.claims ? sayOf((h.as as FactData['said']).claims!) : f.id);

/** The news a ruler goes by, in the order in which it was so. What was only guessed at counts once a second house says the same. */
function believed(c: C, head: PersonId, whose: (at: PlaceId) => PowerId | null): { f: Fact; h: Heard }[] {
  const all: { f: Fact; h: Heard }[] = [];
  for (const h of c.s.slices.court.heard[head] ?? []) { const f = c.s.facts[h.fact]; if (f) all.push({ f, h }); }
  const said = new Map<string, Heard[]>();
  for (const { f, h } of all) { const key = saysWhat(f, h); said.set(key, [...(said.get(key) ?? []), h]); }
  const teller = (h: Heard): PersonId | null => h.from ?? (c.s.facts[h.fact]?.kind === 'said' ? c.s.facts[h.fact]!.by : null);
  return all
    .filter(({ f, h }) => h.how !== 'guessed' || said.get(saysWhat(f, h))!.some((o) => o !== h && !together(teller(o), teller(h), whose, c)))
    .map((x, i) => ({ ...x, i })).sort((a, b) => a.f.at - b.f.at || a.i - b.i);
}

/** How a claim reads when it is turned round: not away is there. */
const OTHER: Partial<Record<Goal['that'], Goal['that']>> = { 'is-away': 'stays', moves: 'stays', stays: 'is-away', comes: 'is-away', returns: 'is-away', holds: 'loses', gets: 'loses', loses: 'holds' };

/** How far a ruler plans, and about how many places at once. */
const REACH = 8, NEAREST = 16;
/** The map as this ruler has it in mind. A seat has its paid guard, whether anybody has counted it or not. */
export function look(c: C, power: Power): Known | null {
  const { head } = power;
  if (!head) return null;
  const v = c.view(head), now = v.now, guess = c.tune('rivals.guardGuess'), garrison = c.tune('rivals.garrisonGuess'), card = c.s.slices.mind.cards[head];
  const own = (w: PowerId | null): PowerId | null => (w?.startsWith('w:own:') ? null : w);
  const heads = new Map<PowerId, PersonId | null>(v.powers.map((w) => [w.id, w.head])), headsOf = new Map([...heads].map(([w, p]) => [p, w]));
  const ideas = new Map<PlaceId, Idea>();
  for (const p of v.places) ideas.set(p.id, {
    id: p.id, days: daysTo(c, power.seat, p.id, now), whose: own(p.whose.value), holder: p.holder?.value ?? null, voice: p.voice?.value ?? null, households: p.households?.value ?? 200, wall: p.wall?.value ?? 0,
    men: 0, ties: [], burdens: 0, short: null, raided: null, tried: {}, asOf: p.whose.asOf, from: p.whose.saidBy, rests: [],
  });
  const troops = new Map<string, Troop>(v.bands.map((b) => [b.id, { id: b.id, whose: b.whose, men: b.men.value, at: base(b.at.value), asOf: b.at.asOf }]));
  /** Places about whose men somebody has said something, so nobody has to guess. */
  const told = new Map<PlaceId, Minute>();
  const owner = (r: Ref): PowerId | null => (r.startsWith('w:') ? own(r as PowerId) : r.startsWith('p:') ? headsOf.get(r as PersonId) ?? null : r.startsWith('l:') ? ideas.get(base(r as PlaceId))?.whose ?? null : null);
  const troop = (id: string, whose: PowerId | null, at: PlaceId | null, asOf: Minute, men?: Int): void => {
    const old = troops.get(id);
    if (old && old.asOf > asOf) return;
    troops.set(id, { id, whose: whose ?? old?.whose ?? null, men: men ?? old?.men ?? guess, at, asOf });
    if (at) told.set(at, asOf);
  };
  const note = (i: Idea | undefined, f: Fact, h: Heard): void => {
    if (!i) return;
    i.rests = [f.id, ...i.rests.filter((x) => x !== f.id)].slice(0, 4);
    if (f.at >= i.asOf) { i.asOf = f.at; i.from = h.from ?? (f.kind === 'said' ? f.by : null); }
  };
  const dead = new Set<PersonId>();

  /** Somebody has told this ruler that something is so, or they have had it in their head since before anybody asked. */
  function claim(g: Goal, when: Minute, noted: (i: Idea) => void): void {
    const that = g.not ? OTHER[g.that] : g.that, at = g.what?.startsWith('l:') ? base(g.what as PlaceId) : null, i = at ? ideas.get(at) : undefined, { who } = g;
    if (that === 'dies' && who.startsWith('p:')) { dead.add(who as PersonId); return; }
    if (who.startsWith('l:')) {
      const here = base(who as PlaceId), place = ideas.get(here);
      if (!place) return;
      if (g.what === 's:hands') {
        for (const t of troops.values()) if (t.at === here && t.asOf <= when) t.at = null;
        if (that === 'holds' || that === 'gets') troop(`said ${here}`, place.whose, here, when, g.n ?? guess);
        told.set(here, when);
        noted(place);
      }
      if (g.what === 's:grain') { place.short = that === 'loses' ? Math.max(when, 0) : null; noted(place); }
      return;
    }
    if (!at || !i) return;
    const band = who.startsWith('b:') ? (who as BandId) : null, whose = owner(who);
    if (band || (whose !== null && ['is-away', 'moves', 'comes', 'stays', 'returns'].includes(that ?? ''))) {
      const which = band ? [band] : [...troops.values()].filter((t) => t.whose === whose).map((t) => t.id);
      const away = that === 'is-away' || that === 'moves' || that === 'loses';
      for (const id of which) if (!away || (troops.get(id)?.at ?? at) === at) troop(id, troops.get(id)?.whose ?? whose ?? i.whose, away ? null : at, when, g.n);
      if ((told.get(at) ?? when) <= when) told.set(at, when);
      noted(i);
      return;
    }
    if (that === 'holds' || that === 'gets') {
      // Whoever heads nothing can only have it as its holder.
      if (whose === null && who.startsWith('p:')) { i.holder = who as PersonId; noted(i); }
      if (whose !== null && when >= i.asOf) { i.whose = whose; noted(i); }
    }
    if (that === 'loses' && whose !== null && i.whose === whose && when >= i.asOf) { i.whose = null; noted(i); }
  }

  if (card?.believesWrongly) claim(card.believesWrongly.value as unknown as Goal, -1, () => undefined);
  const whoseNow = (at: PlaceId): PowerId | null => ideas.get(at)?.whose ?? null;
  for (const { f, h } of believed(c, head, whoseNow)) {
    const i = f.where ? ideas.get(base(f.where)) : undefined, as = h.as as never;
    switch (f.kind) {
      case 'said': { const g = (as as FactData['said'] | null)?.claims; if (g) claim(g, f.at, (x) => note(x, f, h)); break; }
      case 'place.left': case 'place.joined': if (i && f.at >= i.asOf) i.whose = own((as as FactData['place.left']).to); note(i, f, h); break;
      case 'place.burned': if (i) { i.households = 0; i.men = 0; } note(i, f, h); break;
      case 'band.arrived': case 'band.left': {
        const d = as as FactData['band.arrived'];
        if (i) { troop(d.band, d.of ?? null, f.kind === 'band.arrived' ? i.id : null, f.at, d.men); if ((told.get(i.id) ?? f.at) <= f.at) told.set(i.id, f.at); }
        note(i, f, h);
        break;
      }
      case 'enemy-in-sight': { const d = as as FactData['enemy-in-sight']; if (i && f.at > now - 10 * DAY) troop(`seen ${d.of ?? ''}@${i.id}`, d.of, i.id, f.at, d.men); note(i, f, h); break; }
      case 'field.won': case 'field.lost': {
        // Both sides have seen how many stood there. What is left of them, less the people of the place, is what stands there now.
        const d = as as FactData['field.won'], other = (d as Partial<FactData['field.won'] & FactData['field.lost']>)[f.kind === 'field.won' ? 'over' : 'to'] ?? null;
        const left = !i || i.whose === null || i.whose === power.id ? null : i.whose === d.of ? d.men[0] - d.lost : i.whose === other ? d.men[1] : null;
        if (i && left !== null && (told.get(i.id) ?? f.at) <= f.at) {
          for (const t of troops.values()) if (t.at === i.id && t.whose === i.whose && t.asOf <= f.at) t.at = null;
          troop(`stood ${i.id}`, i.whose, i.id, f.at, Math.max(0, left - Math.floor((i.households * c.tune('rivals.onWall')) / 100)));
        }
        note(i, f, h);
        break;
      }
      case 'raid.done': if (i) i.raided = { at: f.at, of: (as as FactData['raid.done']).of }; note(i, f, h); break;
      case 'store.short': case 'starved': if (i) i.short = f.at; note(i, f, h); break;
      case 'tenth.paid': { const d = as as FactData['tenth.paid']; if (i && d.sacks > d.due && f.at > now - YEAR) i.burdens += d.sacks > 2 * d.due ? 2 : 1; break; }
      case 'order.done': case 'order.bent': {
        const about = f.act?.say?.about, on = about?.startsWith('l:') ? ideas.get(base(about as PlaceId)) : undefined;
        if (on && f.act?.by !== head && f.act?.cause?.some((id) => c.s.facts[id]?.by === head)) on.tried[(as as FactData['order.done']).aim] = f.at;
        break;
      }
      case 'person.died': for (const p of f.who) dead.add(p); break;
      default:
    }
  }

  const seats = new Map<PowerId, PlaceId>();
  for (const [w, p] of heads) { const at = p && [...ideas.values()].filter((i) => i.holder === p && i.whose === w).sort(byId)[0]; if (at) seats.set(w, at.id); }
  seats.set(power.id, power.seat);
  const places = [...ideas.values()].sort(byId), isSeat = new Set(seats.values()), standing = new Map(v.places.map((p) => [p.id, p.garrisoned.value]));
  for (const i of places) {
    if (i.holder && dead.has(i.holder)) i.holder = null;
    if (i.voice && dead.has(i.voice)) i.voice = null;
    // Whoever went hungry holds it against the one whose store stayed shut.
    if (i.short !== null && i.short > now - YEAR) i.burdens += 1;
    const here = [...troops.values()].filter((t) => t.at === i.id && t.whose === i.whose);
    i.men = here.length > 0 || told.has(i.id) || i.whose === power.id || i.whose === null ? here.reduce((n, t) => n + t.men, 0) : isSeat.has(i.id) ? guess : standing.get(i.id) ? garrison : 0;
  }
  const named = [card?.want, card?.settlesFor, card?.fear].flatMap((g) => (g ? [g.who, g.what] : [])).flatMap((r) => (r?.startsWith('l:') ? [base(r as PlaceId)] : []));
  const far = (i: Idea): Int => (i.whose === power.id ? -2 : named.includes(i.id) ? -1 : (i.days ?? 99));
  const near = places.filter((i) => far(i) <= REACH).sort((a, b) => far(a) - far(b) || byId(a, b)).slice(0, NEAREST);
  for (const i of near) {
    const who = i.holder ?? i.voice;
    if (who && i.whose && heads.get(i.whose) !== who) i.ties = c.ask.land.ties(who, i.whose, c.s, head);
  }
  return { power, head, now, v, places, of: (id) => ideas.get(base(id)), troops: [...troops.values()], heads, seats, near, here: v.can.filter((f) => f.verb === 'order' && f.venue !== 'letter').flatMap((f) => f.to) };
}
/** Days on foot, a part of a day counted as a whole one. */
export function daysTo(c: C, from: PlaceId, to: PlaceId, at: Minute): Int | null {
  const way = c.ask.land.travel(from, to, 'foot', at, c.s);
  return way ? Math.floor((way.minutes + DAY - 1) / DAY) : null;
}

/** How firmly a place seems to sit where it is, 0 for one that answers to nobody. What is a year old counts as thin. */
export function grip(k: Known, i: Idea, c: C): Int {
  if (i.whose === null) return 0;
  if (k.heads.get(i.whose) === i.holder && i.holder !== null) return 6;
  const old = (t: Tie): boolean => t.rests.length > 0 && t.rests.every((id) => (c.s.facts[id]?.at ?? -YEAR) < k.now - YEAR);
  return i.ties.reduce((n, t) => n + (t.firm === 2 && !old(t) ? 2 : 1), 0) - i.burdens;
}

/** The table that goes into the slice, for everybody who asks later what this ruler thought. */
export const table = (ideas: readonly Idea[]): Belief[] =>
  ideas.map((i) => ({ place: i.id, holder: i.holder, voice: i.voice, ties: i.ties, burdens: i.burdens, men: i.men, asOf: i.asOf, from: i.from }));
