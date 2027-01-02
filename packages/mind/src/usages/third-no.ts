/** Twice they say no out of politeness, whatever they mean. The third time counts, and after that nobody asks again. */
import type { Act, Int, PersonId } from '@holds/contracts';
import { leaderOf, type S } from '../who.ts';
import { answer, answersTo, custom, type Custom, isAsked, isRequest, NO, said, watchOf } from './common.ts';
import { besieged } from './night-between.ts';

const ID = 'third-no', POLITE = 2;
const applies = (who: PersonId, asked: Act, s: S): boolean => isRequest(asked) && asked.by === leaderOf(s) && !besieged(who, s);
/** In how many watches they have said a polite no to this before that time. Asked again in the same breath, it is still the same no. */
const polite = (who: PersonId, asked: Act, before: Int, s: S): Int => new Set(answersTo(who, asked, s, true).filter((f) => said(f, ID, 'told')).map((f) => watchOf(f.at)).filter((w) => w < watchOf(before))).size;
export const thirdNo: Custom = {
  instead: (_k, who, asked, s) => (applies(who, asked, s) && isAsked(asked, s) && polite(who, asked, s.slices.time.now, s) < POLITE ? answer(who, asked, 'refuses', [custom(ID)]) : null),
  breaks: (_k, who, asked, s) =>
    (applies(who, asked, s) ? answersTo(who, asked, s).find((f) => NO.has(f.data.does) && f.data.asksFor === null && !said(f, ID, 'told') && polite(who, asked, f.at, s) >= POLITE)?.id ?? null : null),
  /** Nothing follows from what was only polite. */
  takes: (k, who, f, s) => (f.kind === 'asked' && f.act?.to.includes(who) && thirdNo.instead!(k, who, { ...f.act, cause: [f.id] }, s) ? { ...f, charges: [] } : null),
};
