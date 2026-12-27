/** Twice they say no out of politeness, whatever they mean. The third time counts, and after that nobody asks again. */
import { leaderOf } from '../who.ts';
import { answer, answersTo, custom, type Custom, isRequest, NO, said, watchOf } from './common.ts';
import { besieged } from './night-between.ts';

const ID = 'third-no', POLITE = 2;
export const thirdNo: Custom = {
  instead(_k, who, asked, s) {
    if (!isRequest(asked) || asked.by !== leaderOf(s) || besieged(who, s)) return null;
    const before = answersTo(who, asked, s), now = watchOf(s.slices.time.now);
    if (before.some((f) => !said(f, ID, 'told'))) return null;
    // Asked again in the same breath, it is still the same no.
    return new Set(before.map((f) => watchOf(f.at)).filter((w) => w !== now)).size < POLITE ? answer(who, asked, 'refuses', [custom(ID)]) : null;
  },
  breaks: (_k, who, asked, s) => (isRequest(asked) && asked.by === leaderOf(s) ? answersTo(who, asked, s).find((f) => NO.has(f.data.does) && f.data.asksFor === null && !said(f, ID, 'told'))?.id ?? null : null),
  /** Nothing follows from what was only polite. */
  takes: (k, who, f, s) => (f.kind === 'asked' && f.act && thirdNo.instead!(k, who, f.act, s) ? { ...f, charges: [] } : null),
};
