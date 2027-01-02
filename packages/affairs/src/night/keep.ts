/** What the first night keeps of itself: a few words with a value, in the one affair it is. Nothing here decides anything. */
import type { Act, Affair, Demand, Goal, LineKey, PersonId, PlaceId, Ref } from '@holds/contracts';
import { boss } from '../demand.ts';
import { act, type C, DAY, isPerson } from '../look.ts';
import { fact, type Out, seatOfLeader } from '../out.ts';
import { type Cast, type Role, ROLES } from './who.ts';

export const KIND = 'night.shot';
export type Thing = 'herder' | 'families' | 'riders';
export const THINGS: readonly Thing[] = ['herder', 'families', 'riders'];
export interface Night { c: C; a: Affair; R: Cast; me: PersonId; seat: PlaceId; opens: number; two: number; dawn: number }

/** The night of this reign, from ten o'clock until the last visitor of the next day has gone. */
export function nightOf(c: C): Night | null {
  const a = Object.values(c.mine.open).find((x) => x.kind === KIND);
  if (!a) return null;
  const R = Object.fromEntries(Object.entries(a.roles ?? {}).filter(([, x]) => isPerson(x ?? null))) as Cast, opens = a.notBefore;
  return { c, a, R, me: boss(c), seat: seatOfLeader(c), opens, two: opens + 4 * 60, dawn: opens + 8 * 60 };
}
export const over = (n: Night): boolean => n.c.s.slices.time.now >= n.opens + DAY;

/** Any affair that keeps its own words, as this night does and as the matters of the camp do. */
export type Keeps = Pick<Night, 'a'>;
export const get = (n: Keeps, word: string): string | null => n.a.signs.find((x) => x.startsWith(`${word}=`))?.slice(word.length + 1) ?? null;
export function put(n: Keeps, word: string, value: string | null): void { n.a.signs = [...n.a.signs.filter((x) => !x.startsWith(`${word}=`)), ...(value === null ? [] : [`${word}=${value}`])]; }
export const is = (n: Keeps, word: string, ...values: string[]): boolean => values.includes(get(n, word) ?? '');
/** A list of short words in one value. */
export const listed = (n: Keeps, word: string): string[] => (get(n, word) ?? '').split(',').filter((x) => x !== '');
export const add = (n: Keeps, word: string, value: string): void => { if (!listed(n, word).includes(value)) put(n, word, [...listed(n, word), value].join(',')); };

export const SPOT: Record<Thing, string> = { herder: 'chief-camp', families: 'camp-edge', riders: 'ford' };
export const spot = (n: Night, thing: Thing): PlaceId => `${n.seat}/${SPOT[thing]}` as PlaceId;
export const roleOf = (n: Night, who: PersonId | null | undefined): Role | null => ROLES.find((r) => n.R[r] === who) ?? null;
/** The matter as the leader knows it. Closed ones stay in the list for a while, so this also finds what is over. */
export const matter = (n: Night, thing: Thing): Demand | undefined => n.c.mine.demands.find((d) => d.say === `${KIND}.${thing}.say`);

/** They say it, and everybody who sits there hears it. */
export function says(n: Night, o: Out, by: PersonId | null, line: LineKey, more: PersonId[] = [], who: PersonId[] = []): number {
  const m = n.c.mine.meeting;
  return fact(o, n.c, 'sign', { where: m?.at ?? n.seat, by, who, data: { line }, cause: [], seenBy: [n.me, ...(m?.who ?? []), ...(by ? [by] : []), ...more] });
}
export const goal = (that: Goal['that'], who: Ref, what: Ref | null, more: { not?: true; n?: number } = {}): Goal => ({ that, who, what, ...more });
export const speak = (n: Night, verb: Act['verb'], to: PersonId, more: Partial<Act> = {}): Act => act({ by: n.me, verb, to: [to], at: n.c.mine.meeting?.at ?? n.seat, venue: n.c.mine.meeting?.venue ?? 'table', ...more });
