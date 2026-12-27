/** Loud deeds for as many years as a test needs. */
import type { NewFact, PersonId } from '@holds/contracts';
import { CAMP, deeds, DORREM, HILLS, RIVER, YOU } from './stage.ts';

/** Those who may die: none of them is in the crowd of sixteen, and none of them comes at the end. */
const MORTAL: readonly PersonId[] = [...HILLS.slice(6, 9), ...HILLS.slice(10), ...CAMP.slice(6, 8), ...CAMP.slice(9)];
/** One deed a month for as long as it is asked for, each of another kind than the last, and none of them small. `you`: who does what a ruler does. */
export const month = (n: number, you: PersonId = YOU): NewFact => {
  const a = RIVER[(n * 5) % 24]!, b = RIVER[(n * 5 + 1) % 24]!, by = n % 2 ? you : DORREM, round = Math.floor(n / 9) * 3,
      at = (['l:oxwait', 'l:cold-kitchen', 'l:iron-stair', 'l:nearly-there'] as const)[n % 4]!, [one, two, three] = MORTAL.slice(round, round + 3);
  return [
    () => deeds.burned(at, by), () => deeds.married(a, b), () => deeds.won(at, you), () => deeds.built(at, by), () => deeds.judged(a, { by: you }),
    () => deeds.opened(at, a), () => (one && two ? deeds.starved(at, [one, two]) : deeds.built(at, by)),
    () => deeds.lost(at, you), () => (three ? deeds.died(three, 'illness') : deeds.opened(at, b)),
  ][n % 9]!();
};
