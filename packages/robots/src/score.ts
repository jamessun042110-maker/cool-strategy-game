/** What a reign has come to. The player never sees any of it as a figure. */
import type { Fact, Int, PersonId, PowerId, State } from '@holds/contracts';
import { leaderOf, YEAR } from './campaign.ts';

/** The leader's own blood, and whoever married into it: enough for a grandchild or a nephew who follows. */
export function family(s: State, of: PersonId = leaderOf(s)): Set<PersonId> {
  const { people } = s.slices.court, all = new Set([of]);
  for (let near = [of], step = 0; step < 3; step++) near = near.flatMap((p) => people[p]?.kin ?? []).flatMap(({ who, as }) => (as === 'parent' && step > 0) || all.has(who) ? [] : (all.add(who), [who]));
  return all;
}
/** Powers of the house: the leader's own, whatever one of the family heads, and everything under these. */
export function houseOf(s: State, own: PowerId | null = ownPower(s)): Set<PowerId> {
  const { powers } = s.slices.rivals, kin = family(s), all = new Set<PowerId>();
  for (const p of Object.values(powers)) {
    const way: PowerId[] = [];
    for (let at: PowerId | null = p.id; at !== null && !way.includes(at); at = powers[at]?.under ?? null) {
      way.push(at);
      const head = powers[at]?.head;
      if (all.has(at) || at === own || (head && kin.has(head))) { for (const x of way) all.add(x); break; }
    }
  }
  return all;
}
/** The power the leader heads, or headed last. */
export function ownPower(s: State): PowerId | null {
  const leader = leaderOf(s), all = Object.values(s.slices.rivals.powers);
  return (all.find((p) => p.head === leader) ?? all.find((p) => p.sewn?.thread === 0) ?? all.find((p) => p.id === 'w:you'))?.id ?? null;
}
/** Places and households that answer to the house. */
export function held(s: State, own?: PowerId | null): { places: Int; of: Int; households: Int } {
  const house = houseOf(s, own), all = Object.values(s.slices.land.places), mine = all.filter((p) => p.answersTo !== null && house.has(p.answersTo));
  return { places: mine.length, of: all.length, households: mine.reduce((n, p) => n + p.households, 0) };
}
/** People alive who owe the leader something and hold nothing against them that was never made good. */
export function wouldComeAgain(s: State): Int {
  const { people } = s.slices.court, leader = leaderOf(s);
  return Object.entries(s.slices.mind.stances).filter(([who, all]) => people[who as PersonId]?.dead === null
    && all.some((x) => x.about === leader && x.owes.length > 0 && x.injuries.every((i) => i.repairedBy !== null))).length;
}

export interface Year { year: Int; places: Int; households: Int; grain: Int; silver: Int }
export function yearOf(s: State, own?: PowerId | null): Year {
  const mine = houseOf(s, own), { places, households } = held(s, own), stores = Object.values(s.slices.land.places).filter((p) => p.answersTo !== null && mine.has(p.answersTo));
  const sum = (x: 'grain' | 'silver'): Int => stores.reduce((n, p) => n + p.stock[x], 0);
  return { year: Math.floor(s.slices.time.now / YEAR) + 1, places, households, grain: sum('grain'), silver: sum('silver') };
}
/** A place that came to the leader's power because it was attacked: the year, counted from 1, of each. */
export function takenByForce(made: readonly Fact[], own: PowerId | null): Int[] {
  const fought = made.some((f) => (f.kind === 'field.won' && f.data.of === own) || ((f.kind === 'order.done' || f.kind === 'came') && f.act?.say?.aim === 'take'));
  return fought ? made.filter((f) => f.kind === 'place.joined' && f.data.to === own).map((f) => Math.floor(f.at / YEAR) + 1) : [];
}
