/** Every seventh year they take a new name, and whatever was owed under the old one is gone. What cannot be paid in silver stays. */
import type { Act, FactId, PersonId } from '@holds/contracts';
import { DAY, isFact, leaderOf, type S, YEAR } from '../who.ts';
import { alive, type Custom, dayInWeek, dueAt, HOUR, keeps, nothing, tells } from './common.ts';

const ID = 'seven-names', NAMES = 7;
/** When they took the name they have now: on the first day of a year. */
export function named(who: PersonId, s: S): number {
  const born = Math.floor((s.slices.court.people[who]?.born ?? 0) / YEAR), year = Math.floor(s.slices.time.now / YEAR);
  return (born + NAMES * Math.floor((year - born) / NAMES)) * YEAR;
}
const lapsed = (who: PersonId, debt: FactId, s: S): boolean => { const f = s.facts[debt]; return !!f && f.at < named(who, s); };
/** What somebody points to when they ask. Court hands on what was asked with the asking itself as its cause. */
const points = (a: Act, s: S): FactId[] => [a.about, a.say?.why, ...(a.cause ?? []).flatMap((x) => [x, ...(s.facts[x]?.by === a.by ? s.facts[x].act?.cause ?? [] : [])])].filter(isFact);

export const sevenNames: Custom = {
  owed: (who, whom, debt, s) => !lapsed(who, debt, s) && !(keeps(whom, ID, s) && lapsed(whom, debt, s)),
  breaks: (_k, who, asked, s) => points(asked, s).find((id) => { const f = s.facts[id]; return f?.by === asked.by && f.charges.some((c) => c.good && c.mode === 'gave' && c.size >= 2 && c.on.includes(who)) && lapsed(who, id, s); }) ?? null,
  dates: (s, until) => { const t = dayInWeek(0, s, until); return t === null ? [] : [dueAt(t + 6 * HOUR, { id: ID, what: 'names' })]; },
  /** It is said when it first costs the leader something. */
  due(_k, _d, s) {
    const you = leaderOf(s), today = Math.floor(s.slices.time.now / DAY) * DAY;
    for (const who of (Object.keys(s.slices.mind.stances) as PersonId[]).sort()) {
      const old = alive(who, s) && keeps(who, ID, s) && named(who, s) === today ? s.slices.mind.stances[who]!.find((x) => x.about === you)?.owes.find((o) => lapsed(who, o.fact, s)) : undefined;
      if (old) return { ...nothing(), facts: tells(ID, who, [old.fact], s) };
    }
    return null;
  },
};
