/** Whatever weighs something is answered the next morning. By then nobody minds any more how it was asked. */
import type { Act, Aim, FactId, FactOf, Goal, Int, PersonId } from '@holds/contracts';
import { sizeOf } from '../person/charge.ts';
import { DAY, leaderOf, placeIn, type S, whereIs } from '../who.ts';
import { alive, answer, answersTo, broken, custom, type Custom, dayOf, dueAt, HOUR, isRequest, nothing, said, together } from './common.ts';

const ID = 'night-between', MORNING = 7 * HOUR;
export const besieged = (who: PersonId, s: S): boolean => { const at = whereIs(who, s); return at !== null && s.slices.war.sieges.some((x) => placeIn(x.at) === placeIn(at)); };
/** What is done in passing. Everything else that somebody is asked to do takes them away from their own work. */
const SMALL = new Set<Aim>(['find-out', 'count', 'send-word', 'promise', 'wake-me', 'keep-from-me']);
/** What it would cost them. Grain and silver count by what they live on themselves, and anything that has a name of its own cannot be given twice. */
const worth = (who: PersonId, g: Goal, s: S): Int => (g.what === 's:grain' || g.what === 's:silver' || g.what === 's:hands' ? sizeOf({ ...g, who }, s) : g.what?.startsWith('t:') ? 1 : 2);
const weighs = (who: PersonId, a: Act, s: S): boolean => a.verb === 'appoint' || (a.say !== null && !SMALL.has(a.say.aim)) || a.want.some((g) => worth(who, g, s) >= 2);
const applies = (who: PersonId, asked: Act, s: S): boolean => isRequest(asked) && asked.by === leaderOf(s) && !besieged(who, s) && weighs(who, asked, s);
/** They have put it off until the morning, and nothing has been said since. */
const putOff = (who: PersonId, asked: Act, s: S): FactOf<'answered'> | null => { const last = answersTo(who, asked, s).at(-1); return last && said(last, ID, 'told') ? last : null; };
const today = (f: FactOf<'answered'>, s: S): boolean => dayOf(f.at) === dayOf(s.slices.time.now);
/** What they said today that ought to have ended it for today. */
function pressed(who: PersonId, asked: Act, s: S): FactId | null {
  const last = answersTo(who, asked, s).at(-1);
  return last && today(last, s) && (said(last, ID, 'told') || said(last, ID, 'broken')) ? last.id : null;
}

export const nightBetween: Custom = {
  instead(_k, who, asked, s) {
    if (!applies(who, asked, s)) return null;
    const again = pressed(who, asked, s);
    if (again) return answer(who, asked, 'refuses', [broken(ID, -1, again)]);
    return putOff(who, asked, s) ? null : answer(who, asked, 'stalls', [custom(ID)]);
  },
  breaks: (_k, who, asked, s) => (applies(who, asked, s) ? pressed(who, asked, s) : null),
  counts: (who, asked, s) => (isRequest(asked) ? answersTo(who, asked, s).find((f) => said(f, ID, 'broken'))?.id ?? null : null),
  slept: (who, asked, s) => { const last = isRequest(asked) ? putOff(who, asked, s) : null; return last !== null && !today(last, s); },
  answers: (_k, who, f) => (f.act && said(f, ID, 'told') ? { ...nothing(), dues: [dueAt((dayOf(f.at) + 1) * DAY + MORNING, { id: ID, what: 'morning', who, fact: f.id })] } : null),
  /** It is morning, and they say what they think, if the two still are in one place. Whoever wrote has it from the rider who waited. */
  due(_k, d, s) {
    const f = d.fact ? s.facts[d.fact] : undefined, who = d.who, asked = f?.act;
    if (!f || !asked || !alive(who, s) || !alive(asked.by, s) || putOff(who, asked, s)?.id !== f.id) return null;
    if (asked.venue !== 'letter' && !together(who, asked.by, s)) return null;
    return { ...nothing(), dues: [{ at: s.slices.time.now, to: 'court', what: 'arrive.answer', data: who, act: asked }] };
  },
};
