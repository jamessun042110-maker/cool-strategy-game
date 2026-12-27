/** Customs about what a ruler may fetch out of a store. */
import type { Int, PersonId, Place, State } from '@holds/contracts';
import { peopleOf } from './common.ts';

/** Their own scales: a stranger's hand carries away eight of ten. */
export const ownScales = (s: Readonly<State>, from: Place, carrier: PersonId, sacks: Int): Int => (peopleOf(s, carrier) === from.people ? sacks : Math.floor((sacks * 8) / 10));
/** The last sack a household is the seed for a bad spring, and nobody takes it by accident. */
export const seedJar = (from: Place, sacks: Int, named: boolean): Int => (named ? sacks : Math.max(0, Math.min(sacks, from.stock.grain - from.households)));
