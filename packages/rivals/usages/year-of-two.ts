/** Among this people the heir rules for a year beside the dead ruler's partner, or beside the eldest who lived under that roof. Until then the heir calls nobody against anyone. */
import type { Minute, PersonId } from '@holds/contracts';

const YEAR = 360 * 1440;
export const besideTheHeir = (partner: PersonId | null, roof: readonly PersonId[], heir: PersonId): PersonId | null => (partner && partner !== heir ? partner : roof.find((x) => x !== heir) ?? null);
export const isYearOfTwo = (named: Minute | null, now: Minute): boolean => named !== null && now < named + YEAR;
