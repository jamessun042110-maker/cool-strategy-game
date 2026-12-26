/** Throws countries until one has no fault. The same seed always gives the same country, and no seed gives none. */
import type { Casting, Content, Dice, PersonId, PlaceId } from '@holds/contracts';
import { ground, rollWith, type Roll } from './ground.ts';
import { faults, realms, YOURS, type Country } from './realms.ts';

export type Names = Pick<Content, 'placeNames' | 'peoples'>;
/** Two throws in three are good, so nobody ever sees the end of this. */
const THROWS = 200;

export function region(dice: Dice, names: Names): Country & { roll: Roll } {
  for (let throwNo = 0; throwNo < THROWS; throwNo++) {
    const roll = rollWith(dice, 'region', String(throwNo));
    const g = ground(roll), c = g && realms(g, roll, names);
    if (c && faults(c).length === 0) return { ...c, roll };
  }
  throw new Error(`No country in ${THROWS} throws. Something is wrong with the rules of the region maker.`);
}

export const LEADER: PersonId = 'p:you';
const person = (as: string, at: PlaceId): PersonId => `p:${as}-${at.slice(2)}`;

/** The people who matter in each place. It writes them into the places, and Court makes them from the list. */
export function people(c: Country, roll: Roll): Casting[] {
  const cast: Casting[] = [];
  for (const r of c.realms) {
    const head = r.id === YOURS ? LEADER : person('head', r.seat);
    cast.push({ id: head, as: 'head', at: r.seat, people: c.places[r.seat]!.people, of: r.id, ...(r.under ? { under: r.under } : {}) });
    c.places[r.seat]!.holder = head;
  }
  for (const m of c.moving) cast.push({ id: `p:head-${m.people.slice(2)}`, as: 'head', at: m.stops[0], people: m.people, of: `w:${m.people.slice(2)}` });
  for (const [i, p] of Object.values(c.places).entries()) {
    const of = p.answersTo ? { of: p.answersTo } : {};
    if (!p.holder) {
      p.holder = person('holder', p.id);
      cast.push({ id: p.holder, as: 'holder', at: p.id, people: p.people, ...of });
    }
    // In one place of twelve the holder is also the one the others would follow. Never at a seat: somebody there must be able to turn.
    if (roll(1, 12, 'one-person', i) === 1 && !c.realms.some((r) => r.seat === p.id)) { p.voice = p.holder; continue; }
    p.voice = person('voice', p.id);
    const kin = p.holder !== LEADER && roll(1, 4, 'kin', i) === 1;
    cast.push({ id: p.voice, as: 'voice', at: p.id, people: p.people, ...of, ...(kin ? { kinOf: { who: p.holder, as: roll(0, 2, 'kin-as', i) === 0 ? 'child' : 'sibling' } } : {}) });
  }
  return cast;
}
