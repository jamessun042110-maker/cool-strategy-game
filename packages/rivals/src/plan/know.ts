/**
 * What a ruler makes of what they have heard. It is built from their View and their own list of news and from nothing else, so it can be wrong,
 * old or somebody's lie. Whoever plans, plans on this.
 */
import type { Aim, BandId, Belief, Card, Fact, FactData, FactId, Goal, Heard, Int, Minute, PersonId, PlaceId, Power, PowerId, Ref, Tie, View } from '@holds/contracts';
import { base, byId, DAY, headed, sentence, YEAR, type C } from '../half.ts';
import { whom } from '../league/convene.ts';
import { allies, heardOf, isPeace, madeBy, pacts, under, type Pact } from '../league/pacts.ts';
import { threats } from '../league/threat.ts';
import { knows, lately, NUMBERS, row } from '../league/words.ts';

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
  /** Armed men inside, those of whoever holds it, and whether somebody has counted them within the year. */
  men: Int;
  counted: boolean;
  ties: Tie[];
  /** What weighs on them there, as far as it has been told. */
  burdens: Int;
  /** When they last went hungry, and when they were last raided and by whom. */
  short: Minute | null;
  raided: { at: Minute; of: PowerId | null } | null;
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
  /** Whether they are at their seat. Nobody plans on the road. */
  home: boolean;
  /** Their own people who are with them now and can be told something. */
  here: PersonId[];
  /** Whether there are words for it now: an order at home, or an offer by letter. */
  says(verb: 'order' | 'offer', aim: Aim): boolean;
  card: Card | undefined;
  /** What they have had done in the last three years, by aim and about what, and how often somebody has said no to them. */
  tried: Map<string, Minute>;
  /** How often they have tried just that in three years. */
  often: Map<string, Int>;
  refused: Map<PersonId, Int>;
  /** Who has hurt them in a year, whom they fear, and whom they have sworn not to touch, with the news it rests on. */
  wrongs: Map<PowerId, { rests: FactId[] }>;
  fears: Map<PowerId, FactId[]>;
  friends: Set<PowerId | null>;
  /** Who is dead, as far as this ruler has heard. */
  dead(who: PersonId): boolean;
  /** The places their want and what they would settle for are about. To want another ruler under them is to want that ruler's seat. */
  wished: PlaceId[];
  /** Men who would come if they called now. */
  levy: Int;
  /** They have called their men, and whoever was going to come is there. */
  called: boolean;
  /** They sit in a league already. */
  leagued: boolean;
  /** What they have given others their word to take, until when, and how many men they count on from those others: half of what each could bring. */
  word: { at: PlaceId; by: Minute; men: Int }[];
  /** Whom they lead against a place, as the commander of a league. */
  leads(at: PlaceId): PersonId[];
  /** Places that somebody has lost who is alive and rules nowhere now. */
  lost: Map<PlaceId, { who: PersonId; home: PlaceId; fact: FactId }>;
  /** Whose seat a place is. */
  at(id: PlaceId): PowerId | null;
  /** The places of others whose people go to market through this one. */
  through(id: PlaceId): PlaceId[];
  /** Who would be asked into a league against somebody, and the men they could bring. */
  others(foe: PowerId): { of: PowerId[]; men: Int };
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

/** Under what a ruler remembers what they have tried. */
export const tryOf = (aim: Aim, about: Ref | null): string => [aim, about].join(' ');
const sayOf = (g: Goal): string => `${g.not ? 'not ' : ''}${g.that}|${g.who}|${g.what ?? ''}|${g.n ?? ''}`;
/** What a piece of news says. Two people who say the same thing in two talks make two facts with one key. */
const HOLDS: ReadonlySet<string> = new Set(['holds', 'gets', 'loses']);
const saysWhat = (f: Fact, h: Heard): string => (f.kind === 'said' && (h.as as FactData['said'] | null)?.claims ? sayOf((h.as as FactData['said']).claims!) : f.id);

/** The news a ruler goes by, in the order in which it was so. What was only guessed at counts once a second house says the same. */
function believed(c: C, head: PersonId, whose: (at: PlaceId) => PowerId | null): { f: Fact; h: Heard }[] {
  // Whoever hears the same thing again goes by what they heard last, and whoever has seen it by what they saw.
  const last = new Map<FactId, { f: Fact; h: Heard }>();
  for (const h of c.s.slices.court.heard[head] ?? []) { const f = c.s.facts[h.fact]; if (f && (h.how !== 'guessed' || !last.has(f.id))) last.set(f.id, { f, h }); }
  const all = [...last.values()];
  const said = new Map<string, Heard[]>();
  for (const { f, h } of all) { const key = saysWhat(f, h); said.set(key, [...(said.get(key) ?? []), h]); }
  const teller = (h: Heard): PersonId | null => h.from ?? (c.s.facts[h.fact]?.kind === 'said' ? c.s.facts[h.fact]!.by : null);
  return all
    .filter(({ f, h }) => h.how !== 'guessed' || said.get(saysWhat(f, h))!.some((o) => o !== h && !together(teller(o), teller(h), whose, c)))
    .map((x, i) => ({ ...x, i })).sort((a, b) => a.f.at - b.f.at || a.i - b.i);
}

/** How a claim reads when it is turned round: not away is there. */
const OTHER: Partial<Record<Goal['that'], Goal['that']>> = { 'is-away': 'stays', moves: 'stays', stays: 'is-away', comes: 'is-away', returns: 'is-away', holds: 'loses', gets: 'loses', loses: 'holds' };

/** Which leagues somebody sits in, as far as they have heard: what for, until when, and who else does. */
function ours(c: C, who: PersonId, now: Minute): { against: PowerId; until: Minute; at: PlaceId[]; with: PersonId[] }[] {
  const { vows } = c.s.slices.court;
  return heardOf(c, who, who).flatMap(({ fact, all }) => {
    const data = row(c.s.facts[fact], 'league.made'), acts = (data?.vows ?? []).flatMap((v) => vows[v]?.words ?? []), say = acts[0]?.say, prize = say?.aim === 'take' ? (say.about?.startsWith('l:') ? (say.about as PlaceId) : say.at) : null;
    if (!data || data.until < now) return [];
    // First what it was made for, then what each of them was promised out of it.
    const shares = acts.flatMap((a) => a.give.flatMap((g) => (say?.aim === 'take' && g.that === 'gets' && g.what?.startsWith('l:') && a.to.includes(g.who as PersonId) ? [g.what as PlaceId] : [])));
    return [{ against: data.against, until: data.until, at: [...(prize ? [prize] : []), ...shares], with: all.filter((x) => x !== who) }];
  });
}

/** How far a ruler plans, and about how many places of others at once. */
const REACH = 8, NEAREST = 16, LEAST = 8;
/** So far on foot is four days' ride at the most. */
export const RIDE = 12;
/** What somebody has had in their head since before the game does not grow old. */
const ALWAYS = -1;
/** The map as this ruler has it in mind. A seat has its paid guard, whether anybody has counted it or not. */
export function look(c: C, power: Power): Known | null {
  const { head } = power, { people } = c.s.slices.court;
  if (!head) return null;
  const v = c.view(head), now = v.now, stands = c.s.slices.time.bodies[head]?.at, guess = c.tune('rivals.guardGuess'), garrison = c.tune('rivals.garrisonGuess'), card = c.s.slices.mind.cards[head];
  const own = (w: PowerId | null): PowerId | null => (w?.startsWith('w:own:') ? null : w);
  const heads = new Map<PowerId, PersonId | null>(v.powers.map((w) => [w.id, w.head])), headsOf = new Map([...heads].map(([w, p]) => [p, w]));
  const ideas = new Map<PlaceId, Idea>();
  for (const p of v.places) ideas.set(p.id, {
    id: p.id, days: daysTo(c, power.seat, p.id, now), whose: own(p.whose.value), holder: p.holder?.value ?? null, voice: p.voice?.value ?? null, households: p.households?.value ?? 200, wall: p.wall?.value ?? 0,
    men: 0, counted: false, ties: [], burdens: 0, short: null, raided: null, asOf: p.whose.asOf, from: p.whose.saidBy, rests: [],
  });
  const troops = new Map<string, Troop>(v.bands.map((b) => [b.id, { id: b.id, whose: b.whose, men: b.men.value, at: base(b.at.value), asOf: b.at.asOf }]));
  /** Places about whose own men somebody has said something, so nobody has to guess. After a year it is as if nobody had. */
  const told = new Map<PlaceId, Minute>(), stale = (at: Minute): boolean => at !== ALWAYS && at <= now - YEAR;
  const count = (i: Idea, at: Minute): void => { if ((told.get(i.id) ?? at) <= at) told.set(i.id, at); };
  const owner = (r: Ref): PowerId | null => (r.startsWith('w:') ? own(r as PowerId) : r.startsWith('p:') ? headsOf.get(r as PersonId) ?? null : r.startsWith('l:') ? ideas.get(base(r as PlaceId))?.whose ?? null : null);
  /** `seen` is where they stand, or where they have just left. */
  const troop = (id: string, whose: PowerId | null, at: PlaceId | null, asOf: Minute, men?: Int, seen = at): void => {
    const old = troops.get(id);
    if (old && old.asOf > asOf) return;
    const t = { id, whose: whose ?? old?.whose ?? null, men: men ?? old?.men ?? guess, at, asOf };
    troops.set(id, t);
    // Men who were only counted by the head have a name now. They are not there twice.
    for (const x of seen && id.startsWith('b:') ? [`stood ${seen}`, `said ${seen}`] : []) { const n = troops.get(x); if (n && n.at === seen && n.whose === t.whose && n.asOf <= asOf && (old?.asOf ?? n.asOf) <= n.asOf) n.men = Math.max(0, n.men - t.men); }
    const i = at ? ideas.get(at) : undefined;
    if (i && t.whose === i.whose) count(i, asOf);
  };
  const note = (i: Idea | undefined, f: Fact, h: Heard): void => {
    if (!i) return;
    i.rests = [f.id, ...i.rests.filter((x) => x !== f.id)].slice(0, 4);
    if (f.at >= i.asOf) { i.asOf = f.at; i.from = h.from ?? (f.kind === 'said' ? f.by : null); }
  };
  const dead = new Set<PersonId>(), refused: Known['refused'] = new Map(), wrongs: Known['wrongs'] = new Map(), gone = new Map<PlaceId, { of: PowerId; fact: FactId }>();
  const wrong = (of: PowerId | null | undefined, f: Fact): void => {
    if (of && of !== power.id && f.at > now - YEAR) wrongs.set(of, { rests: [f.id, ...(wrongs.get(of)?.rests ?? [])].slice(0, 4) });
  };

  /** Somebody has told this ruler that something is so, or they have had it in their head since before anybody asked. */
  function claim(g: Goal, when: Minute, noted: (i: Idea) => void): void {
    const that = g.not ? OTHER[g.that] : g.that, at = g.what?.startsWith('l:') ? base(g.what as PlaceId) : null, i = at ? ideas.get(at) : undefined, { who } = g;
    if (g.that === 'dies' && who.startsWith('p:')) { if (g.not) dead.delete(who as PersonId); else dead.add(who as PersonId); return; }
    if (who.startsWith('l:')) {
      const here = base(who as PlaceId), place = ideas.get(here);
      if (!place) return;
      if (g.what === 's:hands') {
        for (const t of troops.values()) if (t.at === here && t.asOf <= when) t.at = null;
        if (that === 'holds' || that === 'gets') troop(`said ${here}`, place.whose, here, when, g.n ?? guess);
        count(place, when);
        noted(place);
      }
      if (g.what === 's:grain') { place.short = that === 'loses' ? Math.max(when, 0) : null; noted(place); }
      return;
    }
    if (!at || !i) return;
    const band = who.startsWith('b:') ? (who as BandId) : null, whose = owner(who), away = that === 'is-away' || that === 'moves' || that === 'loses';
    // Where a ruler is says nothing about their men. Only a band has a place, or all the men of a power together.
    if (band || (who.startsWith('w:') && ['is-away', 'moves', 'comes', 'stays', 'returns'].includes(that ?? ''))) {
      const which = band ? [band] : [...troops.values()].filter((t) => t.whose === whose && (away ? t.at === at : t.at === null)).map((t) => t.id), of = band ? troops.get(band)?.whose ?? i.whose : whose;
      for (const id of which) if (!away || (troops.get(id)?.at ?? at) === at) troop(id, of, away ? null : at, when, g.n, at);
      if (away && of === i.whose) count(i, when);
      noted(i);
      return;
    }
    if (who.startsWith('p:') && !HOLDS.has(that ?? '')) return;
    if (that === 'holds' || that === 'gets') {
      // Whoever heads nothing can only have it as its holder.
      if (whose === null && who.startsWith('p:')) { i.holder = who as PersonId; noted(i); }
      if (whose !== null && when >= i.asOf) { i.whose = whose; noted(i); }
    }
    if (that === 'loses' && whose !== null && i.whose === whose && when >= i.asOf) { i.whose = null; noted(i); }
  }

  if (card?.believesWrongly) claim(card.believesWrongly.value as unknown as Goal, ALWAYS, () => undefined);
  const whoseNow = (at: PlaceId): PowerId | null => ideas.get(at)?.whose ?? null;
  for (const { f, h } of believed(c, head, whoseNow)) {
    const i = f.where ? ideas.get(base(f.where)) : undefined, as = h.as as never;
    switch (f.kind) {
      case 'said': { const g = (as as FactData['said'] | null)?.claims; if (g) claim(g, f.at, (x) => note(x, f, h)); break; }
      case 'place.left': case 'place.joined': {
        const d = as as FactData['place.left'];
        if (i && f.at >= i.asOf) { if (i.whose !== own(d.to)) told.delete(i.id); i.whose = own(d.to); }
        if (i && d.from && !d.from.startsWith('w:own:') && f.kind === 'place.left') gone.set(i.id, { of: d.from, fact: f.id });
        if (d.from === power.id) wrong(own(d.to), f);
        note(i, f, h);
        break;
      }
      case 'place.burned': if (i?.whose === power.id) wrong(f.by && headed(c.mine.powers, f.by)?.id, f); if (i) { i.households = 0; i.men = 0; } note(i, f, h); break;
      case 'band.arrived': case 'band.left': {
        const d = as as FactData['band.arrived'];
        if (i) { troop(d.band, d.of ?? null, f.kind === 'band.arrived' ? i.id : null, f.at, d.men, i.id); if (d.of === i.whose) count(i, f.at); }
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
        if (i?.whose === power.id && i.whose !== d.of) wrong(d.of, f); else if (d.of === power.id) wrong(other, f);
        note(i, f, h);
        break;
      }
      case 'raid.done': { const { of } = as as FactData['raid.done']; if (i) i.raided = { at: f.at, of }; if (i?.whose === power.id) wrong(of, f); note(i, f, h); break; }
      case 'answered': if (f.by && f.who.includes(head) && (as as FactData['answered']).does === 'refuses') refused.set(f.by, (refused.get(f.by) ?? 0) + 1); break;
      case 'store.short': case 'starved': if (i) i.short = f.at; note(i, f, h); break;
      case 'tenth.paid': { const d = as as FactData['tenth.paid']; if (i && d.sacks > d.due && f.at > now - YEAR) i.burdens += d.sacks > 2 * d.due ? 2 : 1; break; }
      case 'person.died': for (const p of f.who) dead.add(p); break;
      default:
    }
  }

  /** A death they have heard of, or one so old that nobody remembers how it was. */
  const isDead = (who: PersonId): boolean => {
    if (dead.has(who)) return true;
    if (people[who]?.dead == null) return false;
    const died = [...lately(c, who, 0)].filter((f) => f.kind === 'person.died' && f.who.includes(who));
    return died.length === 0 || died.some((f) => knows(c, head, f));
  };
  const seats = new Map<PowerId, PlaceId>();
  for (const [w, p] of heads) { const at = p && [...ideas.values()].filter((i) => i.holder === p && i.whose === w).sort(byId)[0]; if (at) seats.set(w, at.id); }
  seats.set(power.id, power.seat);
  const places = [...ideas.values()].sort(byId), isSeat = new Set(seats.values()), standing = new Map(v.places.map((p) => [p.id, p.garrisoned.value]));
  for (const i of places) {
    if (i.holder && isDead(i.holder)) i.holder = null;
    if (i.voice && isDead(i.voice)) i.voice = null;
    // Whoever went hungry holds it against the one whose store stayed shut.
    if (i.short !== null && i.short > now - YEAR) i.burdens += 1;
    const here = [...troops.values()].filter((t) => t.at === i.id && t.whose === i.whose && !stale(t.asOf));
    i.counted = here.length > 0 || !stale(told.get(i.id) ?? -9 * YEAR);
    i.men = i.counted || i.whose === power.id || i.whose === null ? here.reduce((n, t) => n + t.men, 0) : isSeat.has(i.id) ? guess : standing.get(i.id) ? garrison : 0;
  }
  // Where somebody lives is no secret, so a goal about a person names a place too, and one about a ruler's allegiance names their seat.
  const placeIn = (r: Ref | null | undefined): PlaceId[] => { const at = r?.startsWith('l:') ? r : r?.startsWith('w:') && r !== power.id ? seats.get(r as PowerId) : r?.startsWith('p:') && r !== head ? people[r as PersonId]?.home : null; return at ? [base(at as PlaceId)] : []; };
  const named = [card?.want, card?.settlesFor, card?.fear].flatMap((g) => (g ? [...placeIn(g.who), ...placeIn(g.what)] : []));
  const wished = [card?.want, card?.settlesFor].flatMap((g) => (g && !g.not ? [...(g.what?.startsWith('l:') ? placeIn(g.what) : []), ...(g.who.startsWith('w:') && (g.what === head || g.what === power.id) ? placeIn(g.who) : [])] : []));
  const far = (i: Idea): Int => (named.includes(i.id) ? -1 : (i.days ?? 99)), held = places.filter((i) => i.whose === power.id), others = places.filter((i) => i.whose !== power.id && far(i) <= REACH).sort((a, b) => far(a) - far(b) || byId(a, b)).slice(0, Math.max(LEAST, NEAREST - held.length));
  // The seat of a ruler who pays no guard is on everybody's mind, however many places lie nearer.
  const near = [...held, ...others, ...places.filter((i) => i.whose !== null && i.whose !== power.id && isSeat.has(i.id) && i.counted && i.men === 0 && far(i) <= RIDE && !others.includes(i))];
  for (const i of near) {
    const who = i.holder ?? i.voice;
    if (who && i.whose && heads.get(i.whose) !== who) i.ties = c.ask.land.ties(who, i.whose, c.s, head);
  }
  // What they have done themselves they need not hear from anybody.
  const tried: Known['tried'] = new Map(), often: Known['often'] = new Map();
  for (const f of lately(c, head, now - 3 * YEAR)) {
    const a = f.by === head ? f.act : null;
    if (!a?.say || (f.kind !== 'order.given' && f.kind !== 'asked')) continue;
    // A letter about a power is an offer of peace to its own head, and a call against it to anybody else.
    const key = a.verb === 'offer' && a.about?.startsWith('w:') ? `${a.to[0] === heads.get(a.about as PowerId) ? 'send-word' : 'bring'} ${a.about}` : `${a.say.aim} ${a.say.about}`;
    if (!tried.has(key)) tried.set(key, f.at);
    often.set(key, (often.get(key) ?? 0) + 1);
  }
  const lost: Known['lost'] = new Map();
  for (const [at, x] of gone) {
    const who = heads.get(x.of) ?? null, p = who ? people[who] : undefined;
    if (p && !isDead(p.id) && who !== head && places.every((i) => i.whose !== x.of) && ideas.get(at)?.whose !== null) lost.set(at, { who: p.id, home: base(p.home), fact: x.fact });
  }
  const mine = ours(c, head, now), rides = [...new Set(mine.flatMap((l) => l.with))].flatMap((p) => headsOf.get(p) ?? []), help = rides.reduce((n, w) => n + Math.floor(might(w, places, c) / 2), 0);
  // The first prize that the other one still has. If it is won, what the others were promised.
  const word = mine.flatMap((l) => { const at = l.at.filter((x) => ideas.get(base(x))?.whose === l.against), first = l.at[0]; return (first && at[0] === first ? [first] : at).map((x) => ({ at: base(x), by: l.until, men: help })); });
  const answered = (p: Pact): boolean => { const made = madeBy(c, p); return made !== null && knows(c, head, made); };
  const joined = mine.length > 0 || pacts(c).some((p) => (p.by === head || p.with === head) && !isPeace(c, p) && (p.with === head || answered(p)));
  // Who comes is what War says of those whom this ruler takes for their own. Whoever has gone over or died in silence still counts for a third of the hands.
  const sure = new Map(c.ask.war.wouldCome(power.id, sentence({ aim: 'take' }), c.s).map((x) => [x.who, x.men])), levy = held.reduce((n, i) => n + (i.holder && i.holder !== head && i.id !== power.seat ? sure.get(i.holder) ?? (c.s.slices.land.places[i.id]?.answersTo !== power.id || people[i.holder]?.dead != null ? Math.floor(i.households / NUMBERS.levy) : 0) : 0), 0);
  const whoseSeat = new Map([...seats].map(([w, at]) => [at, w]));
  return {
    power, head, now, v, places, home: typeof stands === 'string' && base(stands) === power.seat, of: (id) => ideas.get(base(id)), troops: [...troops.values()], heads, seats, near, here: v.can.filter((f) => f.verb === 'order' && f.venue !== 'letter').flatMap((f) => f.to),
    says: (verb, aim) => v.can.some((f) => f.verb === verb && (f.venue === 'letter') === (verb === 'offer') && f.aims.includes(aim)),
    card, tried, often, dead: isDead, wished, levy, called: false, refused, wrongs, lost, fears: new Map(threats(c, power, v).map((t) => [t.of, t.rests])), friends: new Set(allies(c, power)), leagued: joined, word,
    at: (id) => whoseSeat.get(id) ?? null, leads: (at) => under(c, head, at), through: passing(c, places, near, power.id, now),
    others(foe) { const of = whom(c, power, foe, v).slice(0, 4).map((w) => w.id); return { of, men: of.reduce((n, w) => n + might(w, places, c), 0) }; },
  };
}
/** Men a ruler could bring against somebody, as this one supposes: the guard, and a part of those they could call. */
export const might = (w: PowerId, places: readonly Idea[], c: C): Int =>
  places.reduce((n, i) => n + (i.whose === w ? i.men + Math.floor((i.households * c.tune('rivals.levy')) / 100) : 0), 0);

/** Which of the near places of others lie behind one of theirs on the way to market. Worked out once, and only if somebody asks. */
function passing(c: C, places: readonly Idea[], near: readonly Idea[], me: PowerId, now: Minute): Known['through'] {
  let ways: Map<PlaceId, PlaceId[]> | null = null;
  return (id) => {
    if (!ways) {
      ways = new Map();
      const { places: map } = c.s.slices.land, markets = places.filter((i) => i.households >= 600 || map[i.id]?.kind === 'harbour');
      const far = (a: PlaceId, b: PlaceId): Int => { const x = map[a]!.x - map[b]!.x, y = map[a]!.y - map[b]!.y; return x * x + y * y; };
      for (const i of near) {
        const market = i.whose === me ? undefined : markets.filter((m) => m !== i).sort((a, b) => far(i.id, a.id) - far(i.id, b.id) || byId(a, b))[0];
        for (const x of (market && c.ask.land.travel(i.id, market.id, 'cart', now, c.s)?.via) ?? []) ways.set(x, [...(ways.get(x) ?? []), i.id]);
      }
    }
    return ways.get(id) ?? [];
  };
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
  // A holder who has said no twice to this ruler says it a third time too.
  const sulks = i.whose === k.power.id && i.holder !== null && (k.refused.get(i.holder) ?? 0) >= 2 ? 2 : 0;
  return i.ties.reduce((n, t) => n + (t.firm === 2 && !old(t) ? 2 : 1), 0) - i.burdens - sulks;
}

/** The table that goes into the slice, for everybody who asks later what this ruler thought. */
export const table = (ideas: readonly Idea[]): Belief[] =>
  ideas.map((i) => ({ place: i.id, holder: i.holder, voice: i.voice, ties: i.ties, burdens: i.burdens, men: i.men, asOf: i.asOf, from: i.from }));
