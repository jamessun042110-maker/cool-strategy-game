/** Whoever gets an order asks back for one part of it: one that nothing in them decides. What they have made up their mind about they do not ask. */
import type { Gap, Letter, PersonId, Venue } from '@holds/contracts';
import { codeOf, type S } from '../who.ts';
import { leaning } from './fill.ts';
import { manner } from './show.ts';

/** What each letter wants to know first: when, what else could be, with how much, and for whom. */
const FIRST: Record<Letter, readonly Gap[]> = {
  D: ['by', 'means', 'ifThen', 'doNot', 'tellMe'], C: ['ifThen', 'doNot', 'by', 'means', 'tellMe'], N: ['means', 'by', 'doNot', 'ifThen', 'tellMe'], H: ['tellMe', 'doNot', 'by', 'means', 'ifThen'],
};
/** The more somebody asks by nature, the less has to be open. H asks about a single part, C from two on, N from three, and D hears it and goes. */
const MANY = 6;
export function asksBack(who: PersonId, left: readonly Gap[], venue: Venue, s: S): Gap | null {
  const c = codeOf(who, s), { letter, speaks } = manner(who, venue, s);
  if (!c || venue === 'letter') return null;
  const open = FIRST[letter ?? c.order[0]].filter((gap) => left.includes(gap) && leaning(c, gap) === 0);
  return open.length * speaks.asks >= MANY ? open[0] ?? null : null;
}
