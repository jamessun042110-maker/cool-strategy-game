/** Cloth: what the map reads from a View. A place is sewn after what somebody said of it, never after the truth. */
import type { Claim, KnownPlace, KnownPower, Minute, Motif, Picture, View } from '@holds/contracts';

/** Everything the map draws. A change anywhere else in the View moves no thread. */
export type MapView = Pick<View, 'now' | 'at' | 'date' | 'look' | 'places' | 'roads' | 'powers' | 'bands' | 'matters'>;

const DAY = 1440;
/** How far old news has gone back into the cloth, in per cent. */
export const faded = (c: Claim<unknown>, now: Minute): 0 | 25 | 60 => (now - c.asOf >= 180 * DAY ? 60 : now - c.asOf >= 30 * DAY ? 25 : 0);

/** The six rows of the table in look-sound-words.md, section 5. */
export type Sewing = 'proven' | 'proven-guarded' | 'guarded' | 'said' | 'free' | 'heard-of';
export function sewing(p: KnownPlace): Sewing {
  if (p.whose.value === null) return p.whose.how === 'saw' || p.whose.how === 'counted' ? 'free' : 'heard-of';
  if (p.proven) return p.garrisoned.value ? 'proven-guarded' : 'proven';
  return p.garrisoned.value ? 'guarded' : 'said';
}
/** A burned place has nobody left in it. */
export const burned = (p: KnownPlace): boolean => p.households?.value === 0;

/** The places whose thread is pulled out when this View follows that one, in the order in which the news arrived. */
export function unpicked(before: MapView, after: MapView): KnownPlace[] {
  const was = new Map(before.places.map((p) => [p.id, p.whose.value]));
  return after.places.filter((p) => (was.get(p.id) ?? null) !== null && was.get(p.id) !== p.whose.value).sort((a, b) => a.whose.asOf - b.whose.asOf);
}
/** Rulers' threads: 0 is the leader, and more rulers than threads share them. */
export const thread = (power: KnownPower, threads: readonly string[]): string => threads[power.thread % threads.length]!;

/** A composition of the hem stands in content/motifs/hem under the name in `shows`. The first of the cast stands at its first anchor. */
export const stands = (p: Pick<Picture, 'cast'>, m: Motif): [string, readonly [number, number]][] =>
  Object.entries(m.anchors).slice(0, p.cast.length).map(([name, at]) => [name, at]);
