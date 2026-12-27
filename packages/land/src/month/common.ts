/** What the files of the month step share: the numbers, who sees a thing, and how people go from one place to another. */
import type { Charge, Ctx, FactId, Int, Kit, Minute, Outcome, PersonId, Place, PlaceId, State } from '@holds/contracts';
import { numbers } from '../numbers.ts';

const NAMES = [
  'eats', 'eatsMidwinter', 'spoils', 'spoilsGranary', 'marketHouseholds', 'duesMarket', 'duesElsewhere', 'toll', 'bridgeReachDays',
  'yield', 'awayAtCut', 'awayAtSowing', 'drawn', 'cartDays', 'cartLoss', 'shortFrom', 'leave', 'leaveDays', 'starve', 'fire', 'fireLarder', 'fireStore',
  'growth', 'growthDays', 'workHands',
] as const;
export type MonthNumbers = Readonly<Record<(typeof NAMES)[number], Int>>;
export const monthNumbers = (tune: Kit['tune']): MonthNumbers => numbers(NAMES, tune);

export type C = Ctx<'land'>;
export interface Month { c: C; at: Minute; n: MonthNumbers; facts: Outcome<'land'>['facts'] }
export const monthOn = (c: C, at: Minute): Month => ({ c, at, n: monthNumbers(c.tune), facts: [] });
export const outcome = (m: Month): Outcome<'land'> => ({ mine: m.c.mine, facts: m.facts, dues: [], acts: [] });

export const living = (c: C): Place[] => Object.values(c.mine.places).filter((p) => p.households > 0).sort((a, b) => (a.id < b.id ? -1 : 1));
export const both = (p: Place): PersonId[] => [...new Set([p.holder, p.voice])].filter((x): x is PersonId => x !== null);
/** Whoever heads the power a place answers to. */
export const headOf = (s: Readonly<State>, p: Place): PersonId[] => {
  const head = p.answersTo && s.slices.rivals.powers[p.answersTo]?.head;
  return head ? [head] : [];
};
export const alive = (s: Readonly<State>, who: PersonId | null): who is PersonId => who !== null && s.slices.court.people[who]?.dead === null;
export const besieged = (s: Readonly<State>, at: PlaceId): boolean => s.slices.war.sieges.some((x) => x.at === at);

/** Those of some people who are in a place now. Without a body they are at home, and the gate of a town is in the town. */
export const present = (s: Readonly<State>, p: Place, who: PersonId[] = both(p)): PersonId[] => [...new Set(who)].filter((x) => {
  const at = s.slices.time.bodies[x]?.at ?? s.slices.court.people[x]?.home;
  return typeof at === 'string' && `${at}/`.startsWith(`${p.id}/`);
});
/** A fact that nobody did. Of the two people who matter there, whoever is away hears of it later like everybody else. */
export const plain = ({ c, at }: Pick<Month, 'c' | 'at'>, p: Place) =>
  ({ at, where: p.id, by: null, who: [] as PersonId[], act: null, charges: [] as Charge[], cause: [] as (FactId | Int)[], seenBy: present(c.s, p) });
export const pressed = (on: PersonId[], fn: Charge['fn'], size: Charge['size']): Charge => ({ fn, size, sign: -1, mode: 'pressed', on });
/** A fire or a flood calls for hands, now. */
export const crisis = (on: PersonId[]): Charge => ({ fn: 'F', size: 3, sign: 1, mode: 'asked', on, act: 'crisis' });

/** `stock.hands` counts the hands at home. The others are under arms. */
const awayFrom = (p: Place): Int => Math.max(0, p.households - p.stock.hands);
/** Sacks the larders owe their people at the end of this month. A hand who is away eats elsewhere. */
export const breadOf = (p: Place, month: Int, n: Pick<MonthNumbers, 'eats' | 'eatsMidwinter'>): Int => p.households * (month === 11 ? n.eatsMidwinter : n.eats) - awayFrom(p);
/** The same, or half of it where the holder of a besieged place has ordered that. */
export function rations({ s }: C, p: Place, month: Int, n: MonthNumbers): Int {
  const bread = breadOf(p, month, n);
  return s.slices.war.sieges.some((x) => x.at === p.id && x.halfRations) ? Math.ceil(bread / 2) : bread;
}

/** Households come or go, and their hands with them. */
export function settle(p: Place, by: Int): void {
  p.households = Math.max(0, p.households + by);
  p.stock.hands = Math.max(0, p.stock.hands + by);
}
export function move(m: Month, from: Place, to: Place, households: Int, cause: (FactId | Int)[]): void {
  settle(from, -households);
  settle(to, households);
  const { s } = m.c;
  m.facts.push({ ...plain(m, from), kind: 'moved-house', data: { to: to.id, households }, cause, seenBy: [...present(s, from), ...present(s, to)] });
}
