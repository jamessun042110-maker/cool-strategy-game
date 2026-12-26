/** The fastest way for somebody on foot, a rider, a cart or a boat. The kernel asks again at every place, so a way must go on as it began. */
import type { Int, LandApi, Minute, PlaceId, Road, State } from '@holds/contracts';
import { DAY, isWinter, YEAR } from './calendar.ts';
import { finished } from './month/works.ts';
import { recent } from './ties/asking.ts';

type Mode = Parameters<LandApi['travel']>[2];
type OnRoad = Exclude<Parameters<LandApi['travel']>[0], string>;

/** `travel` is asked with the State alone, so these numbers cannot be knobs. */
const THIRD = DAY / 3, FLOOD_DAYS = 10, NEVER = 99 * YEAR;
/** Minutes for one foot day of a link, first the way from `a` to `b`, which is downstream. A kind that is missing is no way for them. */
const TAKES: Record<Mode, Partial<Record<Road['kind'], [Minute, Minute]>>> = {
  foot: { road: [DAY, DAY], track: [DAY, DAY], river: [DAY, DAY], coast: [DAY, DAY], pass: [DAY, DAY] },
  rider: { road: [THIRD, THIRD], track: [THIRD, THIRD], river: [THIRD, THIRD], coast: [THIRD, THIRD], pass: [THIRD, THIRD] },
  cart: { road: [2 * DAY, 2 * DAY], river: [2 * DAY, 2 * DAY], track: [4 * DAY, 4 * DAY] },
  boat: { river: [THIRD, DAY], coast: [THIRD, THIRD] },
};

/** A spot inside a place extends its id, and walking between spots costs nothing. */
export const townOf = (id: PlaceId): PlaceId => id.split('/')[0] as PlaceId;

/** `dry`: 1 for a link that does not follow the river. Whoever comes and goes by such links has to cross. */
interface Step { to: Int; dry: 0 | 1; minutes: Minute }
interface Net {
  ids: PlaceId[];
  at: Partial<Record<PlaceId, Int>>;
  /** The places on the river. */
  wet: Set<Int>;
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
  const net: Net = { ids, at: {}, wet: new Set(), out: ids.map(() => []), into: ids.map(() => []), rest: [] };
  ids.forEach((id, i) => { net.at[id] = i; });
  for (const r of roads) {
    const a = net.at[r.a]!, b = net.at[r.b]!, days = winter ? r.days.winter : r.days.summer, takes = TAKES[how][r.kind];
    if (r.kind === 'river') net.wet.add(a).add(b);
    if (days === null || !takes) continue;
    // A boat never crosses: it is on the water already.
    const dry = r.kind === 'river' || how === 'boat' ? 0 : 1;
    for (const [from, to, day] of [[a, b, takes[0]], [b, a, takes[1]]] as const) {
      net.out[from]!.push({ to, dry, minutes: days * day });
      net.into[to]!.push({ to: from, dry, minutes: days * day });
    }
  }
  // By id, so of two equally fast ways everybody takes the same, whatever the order of the roads.
  for (const steps of net.out) steps.sort((s, t) => s.to - t.to || s.dry - t.dry);
  return net;
}

/** Where the river cannot be crossed, because it rose within the last days and has no bridge there. */
function flooded(s: Readonly<State>, net: Net, at: Minute): Set<Int> {
  return new Set([...net.wet].filter((i) => {
    const id = net.ids[i]!, p = s.slices.land.places[id];
    return recent(s, id, at - FLOOD_DAYS * DAY + 1, 'sky.flood').length > 0 && !(p && finished(p, 'bridge'));
  }));
}
/**
 * How somebody arrives by a step: 1 with the river before them, 0 on whichever bank they like, null if it is no step for them. Whoever comes to a
 * flooded place by a dry link is held on that bank: no dry link leads on, and going along the river does not change it.
 */
function arrive(step: Step, held: boolean): 0 | 1 | null {
  return held && step.dry ? null : held || step.dry ? 1 : 0;
}

/** How long it still takes to the goal, two numbers for each place: at 2 × place for whoever starts there or came along the river, and one further if not. */
function restTo(net: Net, goal: Int, shut: ReadonlySet<Int>): Int[] {
  const rest = net.ids.flatMap(() => [NEVER, NEVER]), open = [2 * goal, 2 * goal + 1];
  for (const end of open) rest[end] = 0;
  while (open.length > 0) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (rest[open[i]!]! < rest[open[best]!]!) best = i;
    const here = open.splice(best, 1)[0]!;
    for (const step of net.into[Math.floor(here / 2)]!) for (const came of [0, 1]) {
      const before = 2 * step.to + came, sum = rest[here]! + step.minutes;
      if (arrive(step, came === 1 && shut.has(step.to)) !== here % 2 || sum >= rest[before]!) continue;
      if (rest[before] === NEVER) open.push(before);
      rest[before] = sum;
    }
  }
  return rest;
}

/** The place somebody is at, or the first one they can reach. `met`: they are not there yet, so it is the first place they pass. */
interface Start { at: Int; came: 0 | 1; minutes: Minute; met: boolean }
/** Somebody on a link goes on or turns back. It is as long as it was when they set out, so nobody is caught on a pass by the first day of winter. */
function onRoad(roads: readonly Road[], from: OnRoad, how: Mode, at: Minute): Start[] {
  const net = netOf(roads, how, isWinter(from.left)), a = net.at[townOf(from.road[0])], b = net.at[townOf(from.road[1])];
  if (a === undefined || b === undefined) return [];
  const long = Math.max(1, from.due - from.left), gone = Math.min(long, Math.max(0, at - from.left));
  const part = (here: Int, there: Int, share: Int): Start[] => net.out[here]!.filter((s) => s.to === there)
    .map((s) => ({ at: there, came: s.dry, minutes: Math.ceil((s.minutes * share) / long), met: true }));
  return [...part(a, b, long - gone), ...part(b, a, gone)];
}

export const travel: LandApi['travel'] = (from, to, how, at, s) => {
  const { roads } = s.slices.land, net = netOf(roads, how, isWinter(at)), goal = net.at[townOf(to)];
  let starts: Start[];
  if (typeof from !== 'string') starts = onRoad(roads, from, how, at);
  else {
    if (townOf(from) === townOf(to)) return { minutes: 0, via: from === to ? [] : [to] };
    const here = net.at[townOf(from)];
    starts = here === undefined ? [] : [{ at: here, came: 0, minutes: 0, met: false }];
  }
  if (goal === undefined) return null;
  const shut = flooded(s, net, at), rest = shut.size > 0 ? restTo(net, goal, shut) : (net.rest[goal] ??= restTo(net, goal, shut));
  const all = (o: Start): Int => o.minutes + rest[2 * o.at + o.came]!;
  const start = starts.sort((o, p) => all(o) - all(p) || o.at - p.at)[0];
  if (!start || all(start) >= NEVER) return null;

  const via: PlaceId[] = start.met ? [net.ids[start.at]!] : [];
  for (let here = start.at, came: Int = start.came; here !== goal;) {
    const held = came === 1 && shut.has(here), left = rest[2 * here + came]!;
    const step = net.out[here]!.find((o) => { const next = arrive(o, held); return next !== null && o.minutes + rest[2 * o.to + next]! === left; })!;
    here = step.to;
    came = arrive(step, held)!;
    via.push(net.ids[here]!);
  }
  return { minutes: all(start), via: [...via.slice(0, -1), to] };
};

/** What carts lose of a load between two places, in a thousand: a part of it for every few days on the way. Null: no cart gets there now. */
export function cartLoss(from: PlaceId, to: PlaceId, at: Minute, s: Readonly<State>, n: Readonly<Record<'cartLoss' | 'cartDays', Int>>): Int | null {
  const way = travel(from, to, 'cart', at, s);
  return way && Math.min(1000, Math.floor((way.minutes * n.cartLoss * 10) / (n.cartDays * DAY)));
}
