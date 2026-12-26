import type { Int, Place, PlaceId, Road } from '@holds/contracts';

/** How many foot days apart any two places are, by the shortest way. `FAR` means that no way leads there. */
export const FAR = 99;
export interface Ways {
  ids: PlaceId[];
  at: Partial<Record<PlaceId, Int>>;
  /** Neighbours of each place, by index, with the days of the link. */
  next: { to: Int; days: Int }[][];
  days: Int[][];
}

/** `through`: false for a place nobody may pass. It can still be where a way begins or ends. */
export function fromOne(next: Ways['next'], start: Int, through: (place: Int) => boolean = () => true): Int[] {
  const days = next.map(() => FAR);
  const open = [start];
  days[start] = 0;
  while (open.length > 0) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (days[open[i]!]! < days[open[best]!]!) best = i;
    const here = open.splice(best, 1)[0]!;
    if (here !== start && !through(here)) continue;
    for (const link of next[here]!) {
      const sum = days[here]! + link.days;
      if (sum >= days[link.to]!) continue;
      if (days[link.to] === FAR) open.push(link.to);
      days[link.to] = sum;
    }
  }
  return days;
}

export function waysOf(ids: readonly PlaceId[], roads: readonly Road[], when: 'summer' | 'winter'): Ways {
  const sorted = [...ids].sort((a, b) => (a < b ? -1 : 1));
  const at: Ways['at'] = {};
  sorted.forEach((id, i) => { at[id] = i; });
  const next: Ways['next'] = sorted.map(() => []);
  for (const r of roads) {
    const a = at[r.a], b = at[r.b], days = r.days[when];
    if (a === undefined || b === undefined || days === null) continue;
    next[a]!.push({ to: b, days });
    next[b]!.push({ to: a, days });
  }
  return { ids: sorted, at, next, days: sorted.map((_, i) => fromOne(next, i)) };
}

/** Roads change a few times in a reign, and are asked for all the time. A change makes a new list, so the list itself can be the key. */
const kept = new WeakMap<readonly Road[], Partial<Record<'summer' | 'winter', Ways>>>();
export function ways(land: { places: Record<PlaceId, Place>; roads: Road[] }, when: 'summer' | 'winter' = 'summer'): Ways {
  let both = kept.get(land.roads);
  if (!both) kept.set(land.roads, (both = {}));
  return (both[when] ??= waysOf(Object.keys(land.places) as PlaceId[], land.roads, when));
}

export function daysBetween(w: Ways, a: PlaceId, b: PlaceId): Int {
  const i = w.at[a], j = w.at[b];
  return i === undefined || j === undefined ? FAR : w.days[i]![j]!;
}
