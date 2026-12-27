/** Among this people nobody can be named who does not stand at the bier on the tenth day. Four carry the poles, and those who carried are remembered. */
import type { PersonId } from '@holds/contracts';

export const atTheBier = (present: readonly PersonId[]) => (who: PersonId): boolean => present.includes(who);
/** The nearest in kin first, then the heads of other powers, the one with the longest way first. */
export function bearers(present: readonly PersonId[], heir: PersonId, kin: readonly PersonId[], heads: readonly { who: PersonId; days: number }[]): PersonId[] {
  const far = [...heads].sort((a, b) => b.days - a.days || (a.who < b.who ? -1 : 1)).map((x) => x.who);
  return [...new Set([...kin, ...far])].filter((x) => x !== heir && present.includes(x)).slice(0, 4);
}
