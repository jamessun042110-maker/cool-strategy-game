/** Days in which too much came at once, and who got through them together: docs/plan/people.md, section 10, and time-and-trouble.md, section 7. */
import type { Demand, FactId, Int, PersonId } from '@holds/contracts';
import { codeOf, DAY, leaderOf, monthsOf, type S } from '../who.ts';

const MANY = 4, CLOSING = 2, SPAN = 4, REST = 2, WEEK = 7;
const day = (at: Int): Int => Math.floor(at / DAY);
/** Four or more that you know of in four days, and two of them close in it. */
const isOne = (all: readonly Demand[], d: Int): boolean => {
  const open = all.filter((x) => day(x.opens) < d + SPAN && day(x.closes) >= d);
  return open.length >= MANY && open.filter((x) => day(x.closes) < d + SPAN).length >= CLOSING;
};
/** The one that ended in the week before today, two days after its last window: its first and its last day, and what it was made of. */
function ended(s: S): { from: Int; to: Int; of: Demand[] } | null {
  const all = s.slices.affairs.demands.filter((x) => x.told !== null), today = day(s.slices.time.now);
  let last = today - REST;
  while (last > today - REST - WEEK && !isOne(all, last)) last--;
  if (last <= today - REST - WEEK || isOne(all, last + 1) || isOne(all, last + REST)) return null;
  let first = last;
  while (isOne(all, first - 1) || isOne(all, first - REST)) first--;
  return { from: first, to: last + SPAN - 1, of: all.filter((x) => day(x.opens) < last + SPAN && day(x.closes) >= first) };
}
/** Whoever finished some work for it while it lasted, and what bound them together. */
export function through(s: S): { who: PersonId[]; fact: FactId } | null {
  const knot = ended(s), you = leaderOf(s);
  if (!knot) return null;
  const at = new Set<string | null>(knot.of.flatMap((x) => [x.at, x.about, x.who]));
  const who = (Object.keys(s.slices.mind.cards) as PersonId[]).filter((x) => x !== you && s.slices.court.people[x]?.dead === null && (s.about[x] ?? []).slice(-40).some((id) => {
    const f = s.facts[id];
    return f?.kind === 'order.done' && f.by === x && day(f.at) >= knot.from && day(f.at) <= knot.to && (at.has(f.act?.say?.about ?? f.act?.about ?? null) || at.has(f.where));
  })).sort();
  return who.length > 1 ? { who, fact: knot.of.reduce((a, b) => (b.closes > a.closes ? b : a)).id } : null;
}
/** One who takes charge with one who tries things, or one who is thorough with one who waits: they are fast, and it costs both of them when everything comes at once. */
export function costs(a: PersonId, b: PersonId, s: S): boolean {
  const x = codeOf(a, s), y = codeOf(b, s), i = monthsOf(a, b, s) < 3 ? 0 : 1, two = x && y ? [x.order[i], y.order[i]].sort().join('') : '';
  return two === 'CD' || two === 'HN';
}
