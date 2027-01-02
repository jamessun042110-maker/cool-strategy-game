/**
 * What the map may claim: what one person has seen, heard or been told, by whom, and of what day it is. What has changed without
 * their knowing never shows, not even as a gap.
 */
import type {
  BandId, Claim, Ctx, Decision, Fact, FactData, FactId, FactKind, Heard, Holding, Int, KnownPlace, LandApi, Minute, PersonId, Place, PlaceId, PowerId, State, Stock, View,
} from '@holds/contracts';
import { knownBorders } from './borders.ts';
import { DAY, MONTH, YEAR, yearOf } from './calendar.ts';
import { numbers } from './numbers.ts';
import { homeOf, townOf } from './travel.ts';
import { daysBetween, ways } from './ways.ts';

const NAMES = ['knownDays', 'provenDays', 'commonNewsDays', 'countDays', 'toldGrain', 'toldSilver', 'toldHands', 'toldHouseholds'] as const;

/** The part of a claim that says where it comes from. */
type Word = Omit<Claim<null>, 'value'>;
interface Piece { f: Fact; h: Heard }
/** Whose a place is and who runs it, as somebody last knew. `since`: when it came to that ruler. Null: it always was theirs. */
interface Known { whose: PowerId | null; holder: PersonId | null; voice: PersonId | null; since: Minute | null; word: Word }

interface Eyes {
  s: Readonly<State>;
  who: PersonId;
  now: Minute;
  n: Readonly<Record<(typeof NAMES)[number], Int>>;
  home: PlaceId | null;
  /** The power they head, otherwise the one their home answers to. */
  own: PowerId | null;
  heads: boolean;
  seat: PlaceId | null;
  heard: Map<FactId, Heard>;
  /** The news from each place, and of each person who came when called. */
  from: Map<PlaceId | PersonId, Piece[]>;
  /** The last word about each band. */
  bands: Map<BandId, Piece>;
  /** When they were last in a place themselves. Now, where they are. */
  stood: Map<PlaceId, Minute>;
  named: Set<PlaceId>;
  known: Map<PlaceId, Known>;
}

const told = (asOf: Minute): Word => ({ saidBy: null, asOf, how: 'told' });
const seen = (asOf: Minute): Word => ({ saidBy: null, asOf, how: 'saw' });
/** What is older than the game counts from its first minute. */
const wordOf = ({ f, h }: Piece): Word => ({ saidBy: h.from, asOf: Math.max(0, f.at), how: h.how });
const claim = <T>(value: T, word: Word): Claim<T> => ({ value, ...word });
const nearest = (n: Int, step: Int): Int => Math.round(n / step) * step;
const sure = (h: Heard): boolean => h.how === 'saw' || h.how === 'counted';
const COMES: readonly Decision['does'][] = ['as-you-would', 'own-way', 'usual'];

const newsOf = (x: Eyes, ref: PlaceId | PersonId | null): Piece[] => (ref && x.from.get(ref)) || [];
function newest(from: Iterable<Piece>, fits: (p: Piece) => boolean = () => true): Piece | null {
  let best: Piece | null = null;
  for (const p of from) if ((!best || p.f.at >= best.f.at) && fits(p)) best = p;
  return best;
}
const last = (from: Iterable<Piece>, kind: FactKind): Piece | null => newest(from, ({ f }) => f.kind === kind);

function eyesOf(who: PersonId, c: Ctx<'land'>): Eyes {
  const { s } = c, { people, heard: all } = s.slices.court, { powers } = s.slices.rivals, now = s.slices.time.now;
  const home = homeOf(s, who), at = s.slices.time.bodies[who]?.at ?? home;
  const x: Eyes = {
    s, who, now, n: numbers(NAMES, c.tune), home, own: null, heads: false, seat: null,
    heard: new Map(), from: new Map(), bands: new Map(), stood: new Map(), named: new Set(), known: new Map(),
  };
  // What is only guessed changes no belief, so it changes no map. And nobody is talked out of what they saw.
  for (const h of all[who] ?? []) {
    const f = s.facts[h.fact], old = x.heard.get(h.fact);
    if (f?.where) x.named.add(townOf(f.where));
    for (const v of Object.values(h.as ?? {})) if (typeof v === 'string' && v.startsWith('l:')) x.named.add(townOf(v as PlaceId));
    if (f && h.how !== 'guessed' && !(old && sure(old) && !sure(h))) x.heard.set(h.fact, h);
  }
  const add = (key: PlaceId | PersonId, piece: Piece): void => {
    const list = x.from.get(key);
    if (list) list.push(piece); else x.from.set(key, [piece]);
  };
  for (const h of x.heard.values()) {
    const f = s.facts[h.fact]!, piece: Piece = { f, h }, where = f.where && townOf(f.where);
    if (where) add(where, piece);
    if (f.kind === 'post.given') {
      // A post is mostly handed over at the seat, and it is news of the place it is for.
      const there = (h.as as FactData['post.given']).post.split('@')[1] as PlaceId | undefined;
      if (there && there !== where) add(there, piece);
    } else if (f.kind === 'band.arrived' || f.kind === 'band.left') {
      const { band } = h.as as FactData['band.arrived'];
      if (f.at >= (x.bands.get(band)?.f.at ?? f.at)) x.bands.set(band, piece);
    } else if (f.kind === 'came' || f.kind === 'set-out') {
      if (f.by === who && where) x.stood.set(where, Math.max(f.at, x.stood.get(where) ?? 0));
    } else if (f.kind === 'mustered') {
      for (const m of f.who) add(m, piece);
    } else if (f.kind === 'answered' && f.act?.verb === 'call' && f.by) {
      if (COMES.includes((h.as as FactData['answered']).does)) add(f.by, piece);
    }
  }
  if (typeof at === 'string') { x.stood.set(townOf(at), now); x.named.add(townOf(at)); }

  const headed = (Object.keys(powers) as PowerId[]).sort().find((id) => powers[id]!.head === who);
  x.heads = headed !== undefined;
  x.own = headed ?? (home && knownOf(x, home).whose);
  x.seat = (x.own && powers[x.own]?.seat) ?? null;
  return x;
}

/** What has happened in a place since some minute, the newest first. */
function* after(x: Eyes, at: PlaceId, when: Minute): Generator<Fact> {
  const list = x.s.about[at] ?? [];
  for (let i = list.length - 1; i >= 0; i--) {
    const f = x.s.facts[list[i]!];
    if (f && f.at <= when) return;
    if (f) yield f;
  }
}
/** How many lived there at some minute and what the store held, as far as facts tell: whatever has come or gone since is taken back. */
function backTo(x: Eyes, p: Place, when: Minute): Pick<Place, 'households' | 'stock'> {
  const was = { households: p.households, stock: { ...p.stock } };
  for (const f of after(x, p.id, when)) {
    if (f.kind === 'stock.drawn') {
      if (f.data.from === p.id) was.stock[f.data.stock] = (was.stock[f.data.stock] ?? 0) + f.data.n;
      if (f.data.to === p.id) was.stock[f.data.stock] = (was.stock[f.data.stock] ?? 0) - f.data.n;
    } else if (f.kind === 'moved-house' || f.kind === 'starved' || f.kind === 'place.burned') {
      // A hand goes with every household.
      const n = f.data.households, gone = f.kind === 'place.burned' ? n - was.households : f.where === p.id ? n : -n;
      was.households += gone;
      was.stock.hands += gone;
    }
  }
  return was;
}

/**
 * The slice keeps only what is so now. So this goes back from there over every change they have not heard of, until one they know.
 * Besides `place.left` and `place.joined`, `kept` may hold the facts by which a holder or a voice went or came.
 */
function knownOf(x: Eyes, at: PlaceId): Known {
  const old = x.known.get(at);
  if (old) return old;
  const { places, kept } = x.s.slices.land, p = places[at], list = kept[at] ?? [], stood = x.stood.get(at) ?? null;
  const k: Known = { whose: p?.answersTo ?? null, holder: p?.holder ?? null, voice: p?.voice ?? null, since: null, word: stood === null ? told(0) : seen(stood) };
  const common = Math.max(0, x.now - x.n.commonNewsDays * DAY);
  let whose = true, seats = true;
  for (let i = list.length - 1; i >= 0 && (whose || seats); i--) {
    const f = x.s.facts[list[i]!];
    if (!f) continue;
    const h = x.heard.get(f.id), saw = f.seenBy.includes(x.who), there = stood !== null && f.at <= stood, knows = there || h !== undefined || saw || f.at < common;
    if (f.kind === 'place.left' || f.kind === 'place.joined') {
      if (!whose) continue;
      if (!knows) { k.whose = f.data.from; continue; }
      whose = false;
      k.since = f.at;
      if (there) continue;
      if (h) k.whose = (h.as as FactData['place.left']).to;
      k.word = h ? wordOf({ f, h }) : (saw ? seen : told)(Math.max(0, f.at));
    } else if (knows) seats = false;
    else if (seats) before(k, f);
  }
  // Whoever is paid the tenth rules there, but a ruler's own seat pays whoever stands above that ruler, so it never shows whose it is. The payment itself comes after the change.
  const paid = last(newsOf(x, at), 'tenth.paid'), own = k.whose ? x.s.slices.rivals.powers[k.whose] : undefined;
  if (paid && paid.f.at > k.word.asOf && own?.seat !== at) {
    const { to } = paid.h.as as FactData['tenth.paid'];
    if (to !== k.whose) k.since = paid.f.at - 1;
    Object.assign(k, { whose: to, word: wordOf(paid) });
  }
  x.known.set(at, k);
  return k;
}
/** Takes back one change of holder or voice. A holder's seat stands empty until somebody is named, or the voice moves up into it. */
function before(k: Known, f: Fact): void {
  if (f.kind === 'post.given') { k.holder = null; return; }
  const gone = f.kind === 'set-out' ? f.by : f.who[0] ?? null;
  if (k.holder === null && k.voice === null) k.holder = k.voice = gone;
  else if (k.holder === null || k.holder === k.voice) k.holder = gone;
  else k.voice = gone;
}

/** Under whom somebody lives, as far as `x` knows. */
const realmOf = (x: Eyes, who: PersonId | null): PowerId | null => {
  const home = who && homeOf(x.s, who);
  return who === x.who ? x.own : home ? knownOf(x, home).whose : null;
};
/** The news says whose band it is. The band itself is never asked: by now it may be somewhere else, or no more. */
const ofBand = (as: Fact['data']): PowerId | null => (as as FactData['band.arrived']).of ?? null;

/** What a place has done for this ruler, by all they have heard: it paid, let men in, took a judgement, or its holder came when called. */
function deeds(x: Eyes, at: PlaceId, { whose, holder, since }: Known): Piece[] {
  if (whose === null) return [];
  const here = newsOf(x, at).filter(({ f, h }) => {
    if (f.kind === 'tenth.paid') { const as = h.as as FactData['tenth.paid']; return as.to === whose && as.sacks > 0; }
    return f.kind === 'band.arrived' ? ofBand(h.as) === whose : f.kind === 'judged' && realmOf(x, f.by) === whose;
  });
  const came = newsOf(x, holder).filter(({ f }) => realmOf(x, f.kind === 'answered' ? f.act!.by : f.by) === whose);
  // The men who took a place were not let in.
  return [...here, ...came].filter(({ f }) => since === null || f.at > since);
}

/** Null: by the last word nobody of the ruler's stands there. */
function garrison(x: Eyes, at: PlaceId, ruler: PowerId | null): Word | null {
  if (ruler === null) return null;
  const stood = x.stood.get(at) ?? null, { bands } = x.s.slices.war;
  const word = newest(x.bands.values(), ({ f, h }) =>
    f.kind === 'band.arrived' && f.where !== null && townOf(f.where) === at && (stood === null || f.at > stood) && ofBand(h.as) === ruler);
  if (word || stood === null) return word && wordOf(word);
  // Whose men they left there: those who are there now, less whoever has come since, and whoever has gone since.
  const there = new Map<BandId, PowerId | null>(Object.values(bands).filter((b) => typeof b.at === 'string' && townOf(b.at) === at).map((b) => [b.id, b.of]));
  for (const f of after(x, at, stood)) {
    if (f.kind === 'band.arrived') there.delete(f.data.band);
    if (f.kind === 'band.left') there.set(f.data.band, ofBand(f.data));
  }
  for (const [id, of] of there) if (of === ruler && (x.bands.get(id)?.f.at ?? stood) <= stood) return seen(stood);
  return null;
}

const WALLS: Partial<Record<string, 1 | 2>> = { bank: 1, 'stone-wall': 2 };
function placeAs(x: Eyes, p: Place): KnownPlace {
  const k = knownOf(x, p.id), from = newsOf(x, p.id), here = x.stood.get(p.id) === x.now ? seen(x.now) : null;
  const did = deeds(x, p.id, k), latest = newest(did), since = x.now - x.n.provenDays * DAY;
  // Whoever does something for a ruler also shows whose they are.
  const word = latest && latest.f.at > k.word.asOf ? wordOf(latest) : k.word;
  const inside = garrison(x, p.id, k.whose), left = last(from, 'band.left');
  const person = (who: PersonId | null, always: boolean): KnownPlace['holder'] => {
    const met = who && newest(from, ({ f }) => f.by === who || f.who.includes(who));
    return who && (met || always) ? claim(who, here ?? (met ? wordOf(met) : word)) : null;
  };

  const burned = last(from, 'place.burned'), empty = burned && wordOf(burned);
  // Everybody counts when the year ends, and all who live under a ruler are told how many there are at the seat.
  const newYear = Math.max(0, yearOf(x.now) * YEAR), read = p.id === x.seat ? claim(nearest(backTo(x, p, newYear).households, x.n.toldHouseholds), told(newYear)) : null;
  const built = from.filter(({ f }) => f.kind === 'work.done'), what = ({ h }: Piece): string => (h.as as FactData['work.done']).what;
  const works = built.filter(({ f }) => !burned || f.at > burned.f.at), done = newest(works), wall = newest(built, (w) => what(w) in WALLS);
  return {
    id: p.id, name: p.name, kind: p.kind, people: p.people, x: p.x, y: p.y,
    whose: claim(k.whose, word),
    proven: did.some(({ f, h }) => sure(h) && f.at >= since),
    garrisoned: claim(inside !== null, inside ?? (left && left.f.at > word.asOf ? wordOf(left) : word)),
    households: here ? claim(p.households, here) : empty && !(read && read.asOf > empty.asOf) ? claim(0, empty) : read,
    wall: here ? claim(p.wall, here) : wall && claim(WALLS[what(wall)]!, wordOf(wall)),
    works: here ? claim(p.works.filter((w) => w.left <= 0).map((w) => w.what), here) : done ? claim(works.map(what), wordOf(done)) : empty && claim([], empty),
    holder: person(k.holder, here !== null || (x.own !== null && k.whose === x.own)),
    voice: person(k.voice, p.id === x.home),
    ...(p.held === undefined ? {} : heldAs(x, p, k, word, here, empty || null)),
  };
}
/** How a land is held, as far as they know: over every change they have not heard of it goes back to what was before, like whose it is. */
function heldBefore(x: Eyes, p: Place, k: Known, word: Word): Holding | null {
  let old: Holding | null | undefined;
  for (const f of after(x, p.id, word.asOf)) if (f.kind === 'place.held' && !x.heard.has(f.id) && !f.seenBy.includes(x.who)) old = f.data.was;
  if (old !== undefined) return old;
  // A land that has left everybody has no fact for how it was held. Most have sworn, and only a ruler's seat is their own.
  return k.whose === p.answersTo ? p.held ?? null : k.whose === null ? null : x.s.slices.rivals.powers[k.whose]?.seat === p.id ? 'own' : 'sworn';
}
/** Everybody on the grassland knows how large a people was when the month began, about. How many come to a call is another matter, and so is who has accepted whom. */
function heldAs(x: Eyes, p: Place, k: Known, word: Word, here: Word | null, empty: Word | null): Pick<KnownPlace, 'held' | 'riders' | 'claimed' | 'households'> {
  const heard = last(newsOf(x, p.id), 'place.held'), now = here ? p.held ?? null : heldBefore(x, p, k, word);
  const held = heard && heard.f.at >= word.asOf ? claim((heard.h.as as FactData['place.held']).how, wordOf(heard)) : now ? claim(now, word) : null;
  // Families come and go when a month ends, so this is the count of that day. Whoever has heard of a fire since knows that nobody is left.
  const month = Math.floor(x.now / MONTH) * MONTH, burned = !here && empty !== null && empty.asOf >= month, was = here ? p.households : burned ? 0 : backTo(x, p, month).households;
  const many = here || k.whose === x.own ? was : nearest(was, was >= 200 ? 50 : 10), counted = here ?? (burned ? empty : told(month));
  return { held, households: claim(many, counted), riders: claim(here ? p.stock.hands : many, counted), claimed: (p.claimed ?? []).map((one) => one.by) };
}

/** Whoever heads a power is told in round numbers what the seat holds, and exactly for a while after somebody has counted. */
function stocksOf(x: Eyes): View['stocks'] {
  const p = x.heads && x.seat && x.s.slices.land.places[x.seat];
  if (!p) return { grain: null, silver: null, hands: null };
  const from = newsOf(x, p.id), asOf = Math.max(0, x.stood.get(p.id) ?? 0, newest(from)?.f.at ?? 0), { stock } = backTo(x, p, asOf);
  const counted = newest(from, ({ f, h }) => f.kind === 'order.done' && (h.as as FactData['order.done']).aim === 'count' && f.at >= x.now - x.n.countDays * DAY);
  const steward = Object.values(x.s.slices.court.posts).filter((o) => o.of === x.own && o.job === 'steward' && o.who)
    .sort((a, b) => Number(b.at.includes(p.id)) - Number(a.at.includes(p.id)) || (a.id < b.id ? -1 : 1))[0];
  const by = counted ? counted.f.by : steward?.who ?? null;
  const word: Word = { saidBy: by === x.who ? null : by, asOf: counted ? counted.f.at : asOf, how: counted ? 'counted' : 'told' };
  const say = (n: Int, step: Int): Claim<Int> => claim(Math.max(0, counted ? n : nearest(n, step)), word);
  // Herds and goods, where there are any, in round numbers too.
  const more = (Object.keys(stock) as Stock[]).filter((g) => g !== 'grain' && g !== 'silver' && g !== 'hands').sort().map((g) => [g, say(stock[g] ?? 0, 10)] as const);
  return { grain: say(stock.grain, x.n.toldGrain), silver: say(stock.silver, x.n.toldSilver), hands: say(stock.hands, x.n.toldHands), ...Object.fromEntries(more) };
}

/** The map and the tallies of one person. Everybody knows the country some way round, and of what lies further off what they have heard of. */
export function see(who: PersonId, c: Ctx<'land'>, api: Pick<LandApi, 'beside'> = {}): Partial<Pick<View, 'places' | 'roads' | 'stocks' | 'borders'>> {
  const x = eyesOf(who, c), { places, roads } = c.s.slices.land, w = ways(c.s.slices.land), middle = x.heads ? x.seat : x.home;
  // The real country is the same in every reign, and everybody in it has heard of every land.
  const real = (c.content.lands?.length ?? 0) > 0, ids = w.ids.filter((id) => real || x.named.has(id) || (middle !== null && daysBetween(w, middle, id) <= x.n.knownDays)), shown = new Set(ids);
  return { places: ids.map((id) => placeAs(x, places[id]!)), roads: roads.filter((r) => shown.has(r.a) && shown.has(r.b)), stocks: stocksOf(x), ...(c.content.edges?.length ? { borders: knownBorders(who, c, api, (at) => knownOf(x, at).whose) } : {}) };
}
