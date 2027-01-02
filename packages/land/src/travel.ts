/** The fastest way for somebody on foot, a rider, a cart or a boat. The kernel asks again at every place, so a way must go on as it began. */
import type { Int, LandApi, Minute, PersonId, PlaceId, Road, State } from '@holds/contracts';
import { DAY, isWinter, YEAR } from './calendar.ts';
import { finished } from './month/works.ts';
import { recent } from './ties/asking.ts';

type Mode = Parameters<LandApi['travel']>[2];
type OnRoad = Exclude<Parameters<LandApi['travel']>[0], string>;

/** `travel` is asked with the State alone, so these numbers cannot be knobs. */
const THIRD = Math.floor(DAY / 3), FLOOD_DAYS = 10, NEVER = 99 * YEAR;
/** Minutes for one foot day of a link, first the way from `a` to `b`, which is downstream. A kind that is missing is no way for them. */
type Takes = Partial<Record<Road['kind'], [Minute, Minute]>>;
const TAKES: Record<Mode, Partial<Record<Road['kind'], [Minute, Minute]>>> = {
  foot: { road: [DAY, DAY], track: [DAY, DAY], river: [DAY, DAY], coast: [DAY, DAY], pass: [DAY, DAY] },
  rider: { road: [THIRD, THIRD], track: [THIRD, THIRD], river: [THIRD, THIRD], coast: [THIRD, THIRD], pass: [THIRD, THIRD] },
  cart: { road: [2 * DAY, 2 * DAY], river: [2 * DAY, 2 * DAY], track: [4 * DAY, 4 * DAY] },
  boat: { river: [THIRD, DAY], coast: [THIRD, THIRD] },
};

/**
 * In the real country a day of a way is what a band of riders makes in a day, and nobody goes on foot. One rider with a second horse makes more than twice
 * that, and families with carts and herds less than half. Carts go wherever riders go.
 */
const both = (day: Minute): [Minute, Minute] => [day, day], over = (day: Minute): Takes => ({ track: both(day), pass: both(day), road: both(day) });
const STEPPE: Record<Mode, Takes> = { foot: over(DAY), rider: over(Math.floor((DAY * 9) / 20)), cart: over(Math.floor((DAY * 5) / 2)), boat: {} };

/** A spot inside a place extends its id, and walking between spots costs nothing. */
export const townOf = (id: PlaceId): PlaceId => id.split('/')[0] as PlaceId;
/** The town somebody lives in. The household of a ruler lives under a roof of its own there. */
export const homeOf = (s: Readonly<State>, who: PersonId): PlaceId | null => { const home = s.slices.court.people[who]?.home; return home ? townOf(home) : null; };

interface Step { to: Int; minutes: Minute }
interface Net {
  ids: PlaceId[];
  at: Partial<Record<PlaceId, Int>>;
  /** The places on the river. */
  wet: Set<PlaceId>;
  out: Step[][];
  into: Step[][];
  /** For each goal, how long it still takes from everywhere if no river is in flood. */
  rest: (Int[] | undefined)[];
}

const kept = new WeakMap<readonly Road[], Partial<Record<string, Net>>>();
function netOf(roads: readonly Road[], how: Mode, winter: boolean): Net {
  let nets = kept.get(roads);
  if (!nets) kept.set(roads, (nets = {}));
  return (nets[`${how}-${winter}`] ??= lay(roads, how, winter));
}
function lay(roads: readonly Road[], how: Mode, winter: boolean): Net {
  const ids = [...new Set(roads.flatMap((r) => [r.a, r.b]))].sort((a, b) => (a < b ? -1 : 1));
  // Only the real country has ways that go over borders.
  const all = roads.some((r) => r.over !== undefined) ? STEPPE : TAKES;
  const net: Net = { ids, at: {}, wet: new Set(), out: ids.map(() => []), into: ids.map(() => []), rest: [] };
  ids.forEach((id, i) => { net.at[id] = i; });
  for (const r of roads) {
    const a = net.at[r.a]!, b = net.at[r.b]!, days = winter ? r.days.winter : r.days.summer, takes = all[how][r.kind];
    if (r.kind === 'river') net.wet.add(r.a).add(r.b);
    if (days === null || !takes) continue;
    for (const [from, to, day] of [[a, b, takes[0]], [b, a, takes[1]]] as const) {
      net.out[from]!.push({ to, minutes: days * day });
      net.into[to]!.push({ to: from, minutes: days * day });
    }
  }
  // By id, so of two equally fast ways everybody takes the same, whatever the order of the roads.
  for (const steps of net.out) steps.sort((s, t) => s.to - t.to);
  return net;
}

type Shut = (from: Int, to: Int) => boolean;
/**
 * For ten days after the river rose, a link between a place on it without a bridge and the other bank is shut, both ways. Such a place counts as
 * standing on the bank where most of its roads lead, on the western one if it is a draw. So nobody gets over by asking again at the crossing.
 * Null: there is no flood.
 */
function flood(s: Readonly<State>, { ids, wet }: Net, at: Minute): Shut | null {
  const { places, roads } = s.slices.land, since = at - FLOOD_DAYS * DAY + 1;
  const high = new Set([...wet].filter((id) => !finished(places[id]!, 'bridge') && recent(s, id, since, 'sky.flood').length > 0));
  if (high.size === 0) return null;
  const river = [...wet].map((id) => places[id]!).sort((p, q) => p.y - q.y);
  /** -1 west of the river, 1 east of it. Between two places on the river it runs straight, and beyond the first and the last due north and south. */
  const side = (id: PlaceId): Int => {
    const p = places[id]!, below = river.findIndex((q) => q.y > p.y), down = river.at(below)!, up = below > 0 ? river[below - 1]! : down;
    return Math.sign((p.x - up.x) * Math.max(1, down.y - up.y) - (down.x - up.x) * (p.y - up.y));
  };
  const most = (id: PlaceId): Int => Math.sign(roads.reduce((n, r) => n + (r.kind === 'river' ? 0 : r.a === id ? side(r.b) : r.b === id ? side(r.a) : 0), 0)) || -1;
  /** A place on the river that has a bridge lies on neither bank, and that is 0. */
  const bank = ids.map((id) => (high.has(id) ? most(id) : side(id)));
  return (from, to) => bank[from]! * bank[to]! < 0 && (high.has(ids[from]!) || high.has(ids[to]!));
}

/** How long it still takes to the goal from everywhere. */
function restTo(net: Net, goal: Int, shut: Shut | null): Int[] {
  const rest = net.ids.map(() => NEVER), open = [goal];
  rest[goal] = 0;
  while (open.length > 0) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (rest[open[i]!]! < rest[open[best]!]!) best = i;
    const here = open.splice(best, 1)[0]!;
    for (const { to: before, minutes } of net.into[here]!) {
      const sum = rest[here]! + minutes;
      if (sum >= rest[before]! || shut?.(before, here)) continue;
      if (rest[before] === NEVER) open.push(before);
      rest[before] = sum;
    }
  }
  return rest;
}

/**
 * Somebody on a link goes on or turns back, also if the river has risen meanwhile. The link is as long as it was when they set out, so nobody is caught
 * on a pass by the first day of winter.
 */
function onRoad(roads: readonly Road[], from: OnRoad, how: Mode, at: Minute): Step[] {
  const net = netOf(roads, how, isWinter(from.left)), a = net.at[townOf(from.road[0])], b = net.at[townOf(from.road[1])];
  if (a === undefined || b === undefined) return [];
  const long = Math.max(1, from.due - from.left), gone = Math.min(long, Math.max(0, at - from.left));
  const part = (here: Int, to: Int, share: Int): Step[] => net.out[here]!.filter((o) => o.to === to).map((o) => ({ to, minutes: Math.ceil((o.minutes * share) / long) }));
  return [...part(a, b, long - gone), ...part(b, a, gone)];
}

export const travel: LandApi['travel'] = (from, to, how, at, s) => {
  if (typeof from === 'string' && townOf(from) === townOf(to)) return { minutes: 0, via: from === to ? [] : [to] };
  const { roads } = s.slices.land, net = netOf(roads, how, isWinter(at)), goal = net.at[townOf(to)], here = typeof from === 'string' ? net.at[townOf(from)] : undefined;
  if (goal === undefined) return null;
  // A boat is on the water already.
  const shut = how === 'boat' ? null : flood(s, net, at), rest = shut ? restTo(net, goal, shut) : (net.rest[goal] ??= restTo(net, goal, null));
  const all = (o: Step): Int => o.minutes + rest[o.to]!;
  const starts = typeof from !== 'string' ? onRoad(roads, from, how, at) : here === undefined ? [] : [{ to: here, minutes: 0 }];
  const start = starts.sort((o, p) => all(o) - all(p) || o.to - p.to)[0];
  if (!start || all(start) >= NEVER) return null;

  const via: PlaceId[] = here === undefined ? [net.ids[start.to]!] : [];
  for (let i = start.to; i !== goal;) {
    i = net.out[i]!.find((o) => all(o) === rest[i] && !shut?.(i, o.to))!.to;
    via.push(net.ids[i]!);
  }
  return { minutes: all(start), via: [...via.slice(0, -1), to] };
};

/**
 * What is lost of a load between two places, in a thousand: a part of it for every few days on the way. It goes by boat all the way or by cart all the
 * way, whichever loses less. Null: neither gets there now.
 */
export function wayLoss(from: PlaceId, to: PlaceId, at: Minute, s: Readonly<State>, n: Readonly<Record<'cartLoss' | 'cartDays' | 'boatLoss' | 'boatDays', Int>>): Int | null {
  const by = (how: Mode, perCent: Int, days: Int): Int[] => {
    const way = travel(from, to, how, at, s);
    return way ? [Math.min(1000, Math.floor((way.minutes * perCent * 10) / (days * DAY)))] : [];
  };
  const lost = [...by('cart', n.cartLoss, n.cartDays), ...by('boat', n.boatLoss, n.boatDays)];
  return lost.length > 0 ? Math.min(...lost) : null;
}
