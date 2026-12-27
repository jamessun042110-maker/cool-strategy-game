/** What a custom is asked with. Both sides judge by the customs of their own people, so everything asks for the people. */
import type { PeopleId, PersonId, State } from '@holds/contracts';

export const DAY = 1440, YEAR = 360 * DAY;

/** Does this people keep that custom in this campaign? One without a people belongs to everybody. */
export function keeps(s: Readonly<State>, people: PeopleId | null | undefined, id: string): boolean {
  const { usages } = s.slices.land;
  return usages.length > 0 && !!people && usages.some((u) => u.id === id && (u.people === null || u.people === people));
}
export const peopleOf = (s: Readonly<State>, who: PersonId | null | undefined): PeopleId | null => (who ? s.slices.court.people[who]?.people ?? null : null);
