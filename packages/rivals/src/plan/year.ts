/** The year as everybody reckons it who lives from herds. Day 0 is the first of March: lambs are born and the horses are weak. From September they are fat. */
import type { Int, Minute } from '@holds/contracts';
import { DAY, YEAR } from '../half.ts';

const GREEN = 75, MAY = 60, CALL = 190, DONE = 195, LONG = 360;
const dayOf = (at: Minute): Int => Math.floor((((at % YEAR) + YEAR) % YEAR) / DAY);
/** Until the grass is green in the middle of May no horse carries anybody far. */
export const thin = (at: Minute): boolean => dayOf(at) < GREEN;
/** On how many of these days every hand is needed at home: from May to the middle of September there are lambs, milk, wool and hay. */
export function busy(from: Minute, days: Int): Int {
  const a = dayOf(from), b = a + days;
  let n = 0;
  for (let y = 0; y < b; y += LONG) n += Math.max(0, Math.min(b, y + DONE) - Math.max(a, y + MAY));
  return n;
}
/** Days until there is green grass. None from the middle of May on. */
export const toGreen = (at: Minute): Int => Math.max(0, GREEN - dayOf(at));
/** Days until the autumn call, when the horses are fat and the felt is finished. None from then to the end of February. */
export const toAutumn = (at: Minute): Int => Math.max(0, CALL - dayOf(at));
