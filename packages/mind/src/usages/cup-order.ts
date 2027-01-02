/** Whoever gets the first cup stands highest. With a chief at the table, the order in which the leader names the guests is the order of the cups. */
import type { Act, Fact, Int, PersonId, PowerId } from '@holds/contracts';
import { leaderOf, type S } from '../who.ts';
import { type Custom, type Does, free, keeps, nothing, withCharge, wrongs } from './common.ts';

const ID = 'cup-order';
/** Whoever heads a power has all the tents that answer to it behind them. */
const heads = (who: PersonId, s: S): PowerId[] => (Object.keys(s.slices.rivals.powers) as PowerId[]).filter((id) => s.slices.rivals.powers[id]!.head === who);
/** How many tents follow them. Nobody is a chief without any. */
function tents(who: PersonId, s: S): Int {
  const own = heads(who, s);
  return Object.values(s.slices.land.places).reduce((n, p) => n + (p.holder === who || (p.answersTo !== null && own.includes(p.answersTo)) ? p.households : 0), 0);
}
const isParent = (who: PersonId, s: S): boolean => !!s.slices.court.people[leaderOf(s)]?.kin.some((k) => k.who === who && k.as === 'parent');
/** The leader's own parents, then the chiefs by the number of their tents, a khan before whoever has sworn to him, then everybody else by age. Below 0: `a` drinks before `b`. */
function before(a: PersonId, b: PersonId, s: S): Int {
  const own = Number(isParent(b, s)) - Number(isParent(a, s)), born = (who: PersonId): Int => s.slices.court.people[who]?.born ?? 0;
  return own !== 0 ? own : tents(b, s) - tents(a, s) || heads(b, s).length - heads(a, s).length || born(a) - born(b);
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
