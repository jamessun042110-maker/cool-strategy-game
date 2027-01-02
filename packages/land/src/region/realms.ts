/** Who lives where and under whom: kinds, roads, gifts, peoples, eight to ten powers, and the river town the player is woken in. */
import type { Content, Gift, Int, PeopleId, Place, PlaceId, PowerId, Road } from '@holds/contracts';
import { daysBetween, fromOne, ways, type Ways } from '../ways.ts';
import type { Ground, Link, Roll, Spot } from './ground.ts';

export interface Realm {
  id: PowerId;
  seat: PlaceId;
  places: PlaceId[];
  size: 'great' | 'small' | 'you';
  under: PowerId | null;
}
export interface Country {
  places: Record<PlaceId, Place>;
  roads: Road[];
  realms: Realm[];
  start: PlaceId;
  /** The four places near the start, under three masters. The first two have one master, who is ill, and the second of them hangs on his word alone. */
  near: [PlaceId, PlaceId, PlaceId, PlaceId];
  settled: [PeopleId, PeopleId];
  moving: { people: PeopleId; stops: [PlaceId, PlaceId, PlaceId, PlaceId] }[];
}
export const YOURS: PowerId = 'w:you';

const least = <T>(from: readonly T[], worth: (t: T) => Int): T | undefined => {
  let best: T | undefined, low = 0;
  for (const t of from) { const w = worth(t); if (best === undefined || w < low) { best = t; low = w; } }
  return best;
};
/** The same list in an order of its own. */
function shuffled<T>(from: readonly T[], roll: Roll, key: string): T[] {
  const got = [...from];
  for (let i = got.length - 1; i > 0; i--) { const j = roll(0, i, 'shuffle', key, i); [got[i], got[j]] = [got[j]!, got[i]!]; }
  return got;
}
/** Only the kinds that a dealt country has. */
const HOUSEHOLDS: Partial<Record<Place['kind'], [Int, Int]>> = { camp: [60, 120], fort: [80, 200], shrine: [80, 200], town: [250, 880], harbour: [400, 1400] };
const GIFTS: [Gift, Int, (s: Spot, kind: Place['kind']) => boolean][] = [
  ['shrine', 2, (_s, kind) => kind === 'shrine'],
  ['crossing', 3, (s) => s.where === 'river'],
  ['horses', 2, (s, kind) => s.where === 'hill' || kind === 'town'],
  ['iron', 2, (s) => s.where === 'hill' || s.where === 'pass' || s.where === 'land'],
  ['timber', 3, (s, kind) => s.where === 'land' && kind !== 'shrine'],
  ['salt', 2, (s) => s.where === 'coast' || s.where === 'land'],
];

function road(l: Link, ids: PlaceId[], kinds: Place['kind'][], roll: Roll): Road {
  const a = ids[l.a]!, b = ids[l.b]!, id: Road['id'] = `r:${a.slice(2)}--${b.slice(2)}`;
  const days = (percent: Int): Int => Math.max(1, Math.round((l.units * percent) / 10000));
  if (l.kind === 'river') return { id, a, b, kind: 'river', days: { summer: days(100), winter: days(100) } };
  if (l.kind === 'coast') return { id, a, b, kind: 'coast', days: { summer: days(100), winter: null } };
  if (l.kind === 'pass') return { id, a, b, kind: 'pass', days: { summer: days(160), winter: null } };
  const wild = [l.a, l.b].some((i) => kinds[i] === 'camp' || kinds[i] === 'shrine');
  if (!wild && roll(0, 2, 'track', l.a, l.b) > 0) return { id, a, b, kind: 'road', days: { summer: days(100), winter: days(100) + (days(100) > 1 ? 1 : 0) } };
  // One track in twelve is marsh. It carries when it is frozen.
  const summer = days(125), marsh = roll(1, 12, 'marsh', l.a, l.b) === 1;
  return { id, a, b, kind: 'track', days: { summer, winter: marsh ? Math.max(1, summer - 1) : summer + 1 } };
}

/** How many places go to this one to buy and to sell, because no other market is as near. */
export function users(w: Ways, at: PlaceId, markets: ReadonlySet<PlaceId>): Int {
  const near = (i: Int): PlaceId | undefined => least(w.ids.filter((id) => markets.has(id)), (id) => w.days[i]![w.at[id]!]!);
  return w.ids.reduce((n, id, i) => n + (!markets.has(id) && near(i) === at ? 1 : 0), 0);
}
/** So many need your crossing at least, or the silver of the first years does not come in. */
const USERS = 8;

/** Null if this ground has no river town that could be the start, or no room for two great powers. */
export function realms(g: Ground, roll: Roll, content: Pick<Content, 'placeNames' | 'peoples'>): Country | null {
  const all = g.spots.map((_, i) => i), free = new Set(all);
  const settledKinds = content.peoples.filter((p) => p.moves === null).map((p) => p.id), movingKinds = content.peoples.filter((p) => p.moves !== null);
  const two = shuffled(settledKinds.length > 1 ? settledKinds : (['n:river', 'n:salt'] as PeopleId[]), roll, 'settled');
  const settled: [PeopleId, PeopleId] = [two[0]!, two[1]!];

  // Kinds. A pass has a fort, two more stand inland, and four shrines.
  const kinds: Place['kind'][] = g.spots.map((s) => (s.where === 'coast' || s.where === 'mouth' ? 'harbour' : s.where === 'hill' ? 'camp' : s.where === 'pass' ? 'fort' : 'town'));
  const inland = shuffled(all.filter((i) => g.spots[i]!.where === 'land'), roll, 'inland');
  inland.slice(0, 2).forEach((i) => { kinds[i] = 'fort'; });
  inland.slice(2, 6).forEach((i) => { kinds[i] = 'shrine'; });

  // Names give the ids, so a report can be read.
  const used = new Set<string>();
  const named = all.map((i) => {
    const fits = content.placeNames.filter((n) => n.kinds.includes(kinds[i]!) && !used.has(n.id));
    const id = fits.length > 0 ? fits[roll(0, fits.length - 1, 'name', i)]!.id : `place.${g.spots[i]!.where}-${i}`;
    used.add(id);
    return id;
  });
  const ids = named.map((n): PlaceId => `l:${n.replace(/^place\./, '')}`);
  const roads = g.links.map((l) => road(l, ids, kinds, roll));
  const households = all.map((i) => roll(...(HOUSEHOLDS[kinds[i]!] ?? [60, 120]), 'households', i));

  const places: Record<PlaceId, Place> = {};
  all.forEach((i) => {
    const h = households[i]!;
    places[ids[i]!] = {
      id: ids[i]!, name: named[i]!, people: settled[0], x: g.spots[i]!.x, y: g.spots[i]!.y, kind: kinds[i]!, households: h,
      larder: h * roll(27, 36, 'larder', i), stock: { grain: h * roll(3, 6, 'store', i), silver: Math.floor((h * roll(10, 50, 'chest', i)) / 100), hands: h },
      wall: kinds[i] === 'fort' ? 1 : h >= 700 && roll(0, 1, 'wall', i) === 1 ? 1 : 0, gift: null, holder: null, voice: null, answersTo: null, works: [],
    };
  });
  const w = ways({ places, roads });
  const apart = (a: Int, b: Int): Int => daysBetween(w, ids[a]!, ids[b]!);
  const near = (a: Int, days: Int): Int[] => all.filter((b) => b !== a && apart(a, b) <= days).sort((b, c) => apart(a, b) - apart(a, c) || b - c);

  // The start: a river town with three links and four neighbours to share out, with two great seats far from it and from one another, and with a crossing
  // that enough places need. Harbours and the two great seats are markets as well.
  const links = all.map((i) => g.links.filter((l) => l.a === i || l.b === i).length);
  const starts = shuffled(all.filter((i) => g.spots[i]!.where === 'river' && links[i] === 3 && near(i, 3).length >= 4), roll, 'start');
  const big = all.filter((i) => kinds[i] === 'town' || kinds[i] === 'harbour');
  let start = -1, seats: [Int, Int] | null = null;
  for (const s of starts) {
    const far = shuffled(big.filter((i) => apart(s, i) >= 4 && apart(s, i) <= 9), roll, 'seats');
    const pairs = far.flatMap((a) => far.filter((b) => b > a && apart(a, b) >= 7 && apart(a, b) <= 10).map((b): [Int, Int] => [a, b]))
      .filter((pair) => users(w, ids[s]!, new Set([...all.filter((i) => kinds[i] === 'harbour'), s, ...pair].map((i) => ids[i]!))) >= USERS);
    if (pairs.length === 0) continue;
    start = s;
    seats = pairs[roll(0, pairs.length - 1, 'pair')]!;
    break;
  }
  if (!seats) return null;

  const realmsOf: { seat: Int; has: Int[]; size: Realm['size'] }[] = [];
  const take = (i: Int, r: { has: Int[] }): void => { free.delete(i); r.has.push(i); };
  const found = (seat: Int, size: Realm['size']): { seat: Int; has: Int[]; size: Realm['size'] } => {
    const r = { seat, has: [], size };
    realmsOf.push(r);
    take(seat, r);
    return r;
  };
  const you = found(start, 'you');
  const greats = [found(seats[0], 'great'), found(seats[1], 'great')];

  // Four places within three days under three masters. The first master holds two, and somebody else than the player is near the second.
  const close = near(start, 3).filter((i) => free.has(i));
  if (close.length < 4) return null;
  const first = close.filter((i) => kinds[i] !== 'camp' && kinds[i] !== 'harbour')[0];
  if (first === undefined) return null;
  // The second place can get to your market without him, so it does not need him for that.
  const round = fromOne(w.next, w.at[ids[start]!]!, (i) => i !== w.at[ids[first]!]);
  const second = least(close.filter((i) => i !== first && apart(first, i) <= 4 && round[w.at[ids[i]!]!] === apart(start, i)), (i) => apart(first, i) * 10 + roll(0, 9, 'second', i));
  if (second === undefined) return null;
  const others = close.filter((i) => i !== first && i !== second).slice(0, 3);
  const third = others[roll(0, others.length - 1, 'third')]!, fourth = others.filter((i) => i !== third)[0];
  if (fourth === undefined) return null;
  const masters = [found(first, 'small'), found(third, 'small'), found(fourth, 'small')];
  take(second, masters[0]!);

  /** The free place that lies nearest to the seat among those next to what the realm has. */
  const next = (r: { seat: Int; has: Int[] }, keepOff: Int = 0): Int | undefined => {
    const edge = [...free].filter((i) => apart(start, i) > keepOff && w.next[w.at[ids[i]!]!]!.some((l) => r.has.some((h) => w.at[ids[h]!] === l.to)));
    return least(edge, (i) => apart(r.seat, i) * 100 + i);
  };
  const goal = greats.map((_, k) => roll(10, 12, 'great', k));
  for (let more = true; more;) {
    more = false;
    greats.forEach((r, k) => {
      if (r.has.length >= goal[k]!) return;
      const i = next(r, 1);
      if (i !== undefined) { take(i, r); more = true; }
    });
  }
  if (greats.some((r) => r.has.length < 10)) return null;

  const wanted = roll(8, 10, 'powers');
  for (let k = 5; k < wanted; k++) {
    const seat = least([...free].filter((i) => kinds[i] !== 'camp'), (i) => roll(0, 999, 'small', k, i));
    if (seat === undefined || free.size <= 5) break;
    found(seat, 'small');
  }
  if (realmsOf.length - 1 < 8) return null;
  for (const [k, r] of realmsOf.entries()) {
    if (r.size !== 'small') continue;
    for (let size = roll(1, 4, 'size', k); r.has.length < size && free.size > 4;) {
      const i = next(r, masters.includes(r) ? 3 : 0);
      if (i === undefined || apart(r.seat, i) > 4) break;
      take(i, r);
    }
  }
  if (free.size < 4) return null;

  // Households of the seats, gifts and peoples.
  const seatOf = (r: { seat: Int }): Place => places[ids[r.seat]!]!;
  const settle = (p: Place, h: Int, larder: Int): void => { p.households = h; p.stock.hands = h; p.larder = h * larder; };
  settle(seatOf(you), roll(380, 460, 'start-size'), 27);
  Object.assign(seatOf(you).stock, { grain: Math.floor((seatOf(you).households * 10) / 3), silver: 180 });
  greats.forEach((r, k) => {
    settle(seatOf(r), roll(1500, 2400, 'seat-size', k), 32);
    Object.assign(seatOf(r), { wall: 2, stock: { grain: seatOf(r).households * 5, silver: roll(900, 1500, 'treasury', k), hands: seatOf(r).households } });
  });
  for (const r of realmsOf) if (r.size === 'small') seatOf(r).stock.silver += roll(80, 240, 'treasury', r.seat);
  seatOf(you).gift = 'crossing';
  const markets = new Set(all.filter((i) => kinds[i] === 'harbour' || i === start || i === seats[0] || i === seats[1]).map((i) => ids[i]!));
  for (const [gift, n, fits] of GIFTS) {
    let left = n - (gift === 'crossing' ? 1 : 0);
    for (const i of shuffled(all.filter((j) => fits(g.spots[j]!, kinds[j]!) && !places[ids[j]!]!.gift && !(gift === 'crossing' && j === first)), roll, gift)) {
      if (left === 0) break;
      // Another crossing is another market, and it may not take away what the first one lives on.
      if (gift === 'crossing' && users(w, ids[start]!, new Set([...markets, ids[i]!])) < USERS) continue;
      if (gift === 'crossing') markets.add(ids[i]!);
      places[ids[i]!]!.gift = gift;
      left--;
    }
    if (gift === 'crossing' && left > 0) return null;
  }

  const seeds: Int[] = [];
  for (const i of shuffled(all.filter((j) => kinds[j] === 'town' || kinds[j] === 'harbour'), roll, 'seeds')) {
    if (seeds.length < 4 && seeds.every((j) => apart(i, j) >= 4)) seeds.push(i);
  }
  if (seeds.length < 4) return null;
  const reach = seeds.map((i) => fromOne(w.next, w.at[ids[i]!]!));
  all.forEach((i) => {
    const k = least([0, 1, 2, 3], (j) => reach[j]![w.at[ids[i]!]!]!)! % 2, other = roll(1, 7, 'mixed', i) === 1;
    places[ids[i]!]!.people = settled[other ? 1 - k : k]!;
  });

  const camps = all.filter((i) => kinds[i] === 'camp'), shore = all.filter((i) => g.spots[i]!.where === 'coast' || g.spots[i]!.where === 'mouth' || i === 7);
  const valley = all.filter((i) => g.spots[i]!.where === 'land' && i !== start);
  const wanderers = shuffled(movingKinds.length > 1 ? movingKinds.map((p) => ({ id: p.id, moves: p.moves })) : [{ id: 'n:walkers' as PeopleId, moves: 'herds' as const }, { id: 'n:low-boats' as PeopleId, moves: 'boats' as const }], roll, 'moving').slice(0, 2);
  const moving = wanderers.map(({ id, moves }): Country['moving'][number] => {
    const from = moves === 'boats' ? shore : camps;
    const home = from[roll(0, from.length - 1, 'home', id)]!;
    const [a, b] = from.filter((i) => i !== home).sort((i, j) => apart(home, i) - apart(home, j) || i - j);
    const low = least(valley, (i) => apart(home, i) * 10 + roll(0, 9, 'winter', id, i))!;
    const round = moves === 'boats' ? [a!, home, b!, home] : moves === 'herds' ? [a!, home, b!, low] : [low, home, home, low];
    if (moves !== 'boats') for (const i of new Set([home, a!, b!])) places[ids[i]!]!.people = id;
    return { people: id, stops: round.map((i) => ids[i]!) as Country['moving'][number]['stops'] };
  });

  const nameOf = (r: { seat: Int; size: Realm['size'] }): PowerId => (r.size === 'you' ? YOURS : `w:${ids[r.seat]!.slice(2)}`);
  const over = (r: { seat: Int; size: Realm['size'] }): PowerId | null => {
    if (r.size === 'great') return null;
    const great = least(greats, (o) => apart(o.seat, r.seat))!;
    if (r.size === 'you') return roll(1, 3, 'under-you') > 1 ? nameOf(great) : null;
    return apart(great.seat, r.seat) <= 6 && r !== masters[0] && roll(1, 4, 'under', r.seat) === 1 ? nameOf(great) : null;
  };
  const country: Country = {
    places, roads, start: ids[start]!, near: [ids[first]!, ids[second]!, ids[third]!, ids[fourth]!], settled, moving,
    realms: realmsOf.map((r) => ({ id: nameOf(r), seat: ids[r.seat]!, places: r.has.map((i) => ids[i]!), size: r.size, under: over(r) })),
  };
  for (const r of country.realms) for (const p of r.places) places[p]!.answersTo = r.id;
  return country;
}

/** Why this country cannot be used. Empty if it can. */
export function faults(c: Country): string[] {
  const wrong: string[] = [], summer = ways(c), winter: Ways = ways(c, 'winter');
  const long = Math.max(...summer.days.map((row) => Math.max(...row)));
  if (long >= 99) wrong.push('unreachable');
  else if (long < 12 || long > 19) wrong.push(`long-way-${long}`);
  const home = winter.days[winter.at[c.start]!]!;
  const cut = home.filter((d) => d >= 99).length;
  if (cut > 12) wrong.push(`cut-off-${cut > 24 ? 'start' : 'many'}`);
  return wrong;
}
