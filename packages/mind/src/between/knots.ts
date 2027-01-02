/** Days in which too much came at once, and who got through them together: docs/plan/people.md, section 10, and time-and-trouble.md, section 7. */
import type { Demand, Fact, FactId, Int, PersonId } from '@holds/contracts';
import { codeOf, DAY, leaderOf, monthsOf, type S, serves } from '../who.ts';

const MANY = 4, CLOSING = 2, SPAN = 4, REST = 2, WEEK = 7;
const day = (at: Int): Int => Math.floor(at / DAY);
/** Four or more that you know of in four days, and two of them close in it. */
const isOne = (all: readonly Demand[], d: Int): boolean => {
  const open = all.filter((x) => day(x.opens) < d + SPAN && day(x.closes) >= d);
  return open.length >= MANY && open.filter((x) => day(x.closes) < d + SPAN).length >= CLOSING;
};
interface Knot { from: Int; to: Int; of: Demand[] }
/** Those that ended in the week before today, two days after their last window: the first and the last day of each, and what it was made of. */
function ended(s: S): Knot[] {
  const all = s.slices.affairs.demands.filter((x) => x.told !== null), today = day(s.slices.time.now), out: Knot[] = [];
  for (let last = today - REST; last > today - REST - WEEK; last--) {
    if (!isOne(all, last) || isOne(all, last + 1) || isOne(all, last + REST)) continue;
    let first = last;
    while (isOne(all, first - 1) || isOne(all, first - REST)) first--;
    out.push({ from: first, to: last + SPAN - 1, of: all.filter((x) => day(x.opens) < last + SPAN && day(x.closes) >= first) });
  }
  return out;
}
/** Whether this work was for one of these demands: it names the same thing or person, or it was done where the place itself was in need. */
const serving = (f: Fact, x: Demand): boolean => {
  const about = f.act?.say?.about ?? f.act?.about ?? null;
  return f.cause.includes(x.id) || (about !== null && (about === x.about || about === x.who || about === x.at)) || (x.at !== null && f.where === x.at && (x.at.includes('/') || x.about === x.at));
};
/** Whoever of yours finished some work for one while it lasted, whose job it was or who went along, what bound them together, and who of them shared a job. */
export function through(s: S): { who: PersonId[]; fact: FactId; jobs: PersonId[][] }[] {
  const you = leaderOf(s), yours = (x: PersonId): boolean => x !== you && s.slices.court.people[x]?.dead === null && !!s.slices.mind.cards[x] && serves(x, you, s);
  return ended(s).map((knot) => {
    const jobs: PersonId[][] = [];
    for (const x of (Object.keys(s.slices.mind.cards) as PersonId[]).filter(yours)) for (const id of (s.about[x] ?? []).slice(-40)) {
      const f = s.facts[id];
      if (f?.kind === 'order.done' && f.by === x && day(f.at) >= knot.from && day(f.at) <= knot.to && knot.of.some((d) => serving(f, d))) jobs.push([...new Set([x, ...(f.act?.say?.means.people ?? []).filter(yours)])]);
    }
    return { who: [...new Set(jobs.flat())].sort(), fact: knot.of.reduce((a, b) => (b.closes > a.closes ? b : a)).id, jobs };
  }).filter((x) => x.who.length > 1);
}
/** One who takes charge with one who tries things, or one who is thorough with one who waits: on one job they are fast, and it costs both of them when everything comes at once. */
export function costs(a: PersonId, b: PersonId, s: S): boolean {
  const x = codeOf(a, s), y = codeOf(b, s), i = monthsOf(a, b, s) < 3 ? 0 : 1, two = x && y ? [x.order[i], y.order[i]].sort().join('') : '';
  return two === 'CD' || two === 'HN';
}
