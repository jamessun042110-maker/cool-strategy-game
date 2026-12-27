/** What a system hands back, put together piece by piece. */
import type { Act, Because, Charge, Due, Emits, FactData, FactId, Json, Minute, NewFact, PersonId, PlaceId } from '@holds/contracts';
import { type C, seatOf } from './look.ts';

type Mine = Emits['affairs'];
export interface Out { facts: NewFact<Mine>[]; dues: Due[]; acts: Act[] }
export const out = (): Out => ({ facts: [], dues: [], acts: [] });

interface More<K> {
  where?: PlaceId | null; by?: PersonId | null; who?: PersonId[]; act?: Act | null; charges?: Charge[]; because?: Because; at?: Minute;
  cause: (FactId | number)[]; seenBy: PersonId[]; data: K extends keyof FactData ? FactData[K] : null;
}
/** Returns the index of the fact in this outcome, so that another can name it as its cause. */
export function fact<K extends Mine>(o: Out, c: C, kind: K, m: More<K>): number {
  o.facts.push({
    kind, at: m.at ?? c.s.slices.time.now, where: m.where ?? null, by: m.by ?? null, who: m.who ?? [], act: m.act ?? null, data: m.data,
    charges: m.charges ?? [], cause: m.cause, seenBy: [...new Set(m.seenBy)], ...(m.because ? { because: m.because } : {}),
  } as unknown as NewFact<Mine>);
  return o.facts.length - 1;
}
export const due = (o: Out, at: Minute, what: string, data: Json): void => { o.dues.push({ at, to: 'affairs', what, data }); };

/** The leader's own seat, and otherwise the place they are in. */
export const seatOfLeader = (c: C): PlaceId => seatOf(c.s.slices.court.leader, c.s) ?? c.s.slices.court.people[c.s.slices.court.leader]?.home ?? ('l:nowhere' as PlaceId);
