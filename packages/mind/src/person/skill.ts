/** What somebody can do today. For a month after something has weighed on them so much that it shows, they can do a little more than they could. */
import type { Int, PersonId, Skill } from '@holds/contracts';
import { DAY, innerOf, type S } from '../who.ts';

/** What nobody has dealt them they can do as well as anybody. */
const USUAL = 2;
export function skillOf(who: PersonId, skill: Skill, s: S): Int {
  const n = s.slices.court.people[who]?.skill[skill] ?? USUAL, load = innerOf(who, s).load, last = s.slices.mind.landed[who], f = last && s.facts[last.fact];
  const flares = load >= 4 && load <= 6 && !!f && (last.load ?? 0) > 0 && s.slices.time.now - f.at <= 30 * DAY;
  return n > 0 && flares ? Math.min(5, n + 1) : n;
}
