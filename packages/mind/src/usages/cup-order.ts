/** Whoever gets the first cup stands highest. With a chief at the table, the order in which the leader names the guests is the order of the cups. */
import type { Act, Fact, Int, PersonId } from '@holds/contracts';
import { holds, leaderOf, type S } from '../who.ts';
import { type Custom, type Does, free, keeps, nothing, withCharge, wrongs } from './common.ts';

const ID = 'cup-order';
/** How many tents follow them. Nobody is a chief without any. */
const tents = (who: PersonId, s: S): Int => holds(who, s).reduce((n, p) => n + p.households, 0);
const isParent = (who: PersonId, s: S): boolean => !!s.slices.court.people[leaderOf(s)]?.kin.some((k) => k.who === who && k.as === 'parent');
/** The leader's own parents, then the chiefs by the number of their tents, then everybody else by age. Below 0: `a` drinks before `b`. */
function before(a: PersonId, b: PersonId, s: S): Int {
  const own = Number(isParent(b, s)) - Number(isParent(a, s)), born = (who: PersonId): Int => s.slices.court.people[who]?.born ?? 0;
  return own !== 0 ? own : tents(b, s) - tents(a, s) || born(a) - born(b);
}
/** Who drank first at this table, and who should have. Null if nobody minds. */
function cups(f: Fact, s: S): { first: PersonId; due: PersonId } | null {
  const act: Act | null = f.kind === 'met' && f.by === leaderOf(s) ? f.act : null, all = act?.venue === 'table' ? act.to : [], first = all[0];
  if (!first || all.length < 2 || !all.some((x) => tents(x, s) > 0)) return null;
  const due = all.reduce((a, b) => (before(b, a, s) < 0 ? b : a));
  return due === first ? null : { first, due };
}

export const cupOrder: Custom = {
  /** Whoever was raised above their place before everybody knows it. */
  takes(_k, who, f, s) {
    const c = cups(f, s);
    return c?.first === who && !free(ID, leaderOf(s), f.id, s) ? withCharge(f, who, { fn: 'L', size: 2, sign: 1, mode: 'gave', good: true }) : null;
  },
  news(_k, who, f, s): Does | null {
    const c = cups(f, s);
    return c?.due === who && keeps(who, ID, s) ? { ...nothing(), facts: wrongs(ID, who, leaderOf(s), 1, f.id, s) } : null;
  },
};
