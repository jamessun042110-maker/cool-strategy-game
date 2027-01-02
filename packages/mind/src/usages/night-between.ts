/** Whatever weighs something is answered the next morning. By then nobody minds any more how it was asked. */
import type { Act, Aim, FactId, FactOf, Goal, Int, PersonId, PostId } from '@holds/contracts';
import { sizeOf } from '../person/charge.ts';
import { between, DAY, leaderOf, placeIn, type S, some, whereIs } from '../who.ts';
import { alive, answer, answersTo, broken, custom, type Custom, dayOf, dueAt, HOUR, isAsked, isRequest, nothing, said, sameThing, together } from './common.ts';

const ID = 'night-between', MORNING = 7 * HOUR, WAITS = 7;
export const besieged = (who: PersonId, s: S): boolean => { const at = whereIs(who, s); return at !== null && s.slices.war.sieges.some((x) => placeIn(x.at) === placeIn(at)); };
/** What is done in passing. Everything else that somebody is asked to do takes them away from their own work. */
const SMALL = new Set<Aim>(['find-out', 'count', 'send-word', 'promise', 'wake-me', 'keep-from-me']);
/** What it would cost them. Grain and silver count by what they live on themselves, and anything that has a name of its own cannot be given twice. */
const worth = (who: PersonId, g: Goal, s: S): Int => (g.what === 's:grain' || g.what === 's:silver' || g.what === 's:hands' ? sizeOf({ ...g, who }, s) : g.what?.startsWith('t:') ? 1 : 2);
const costs = (who: PersonId, a: Act, s: S): Int => Math.max(a.verb === 'appoint' || (a.say !== null && !SMALL.has(a.say.aim)) ? 2 : 1, ...a.want.map((g) => worth(who, g, s)));
const weighs = (who: PersonId, a: Act, s: S): boolean => costs(who, a, s) >= 2;
const applies = (who: PersonId, asked: Act, s: S): boolean => isRequest(asked) && asked.by === leaderOf(s) && !besieged(who, s) && weighs(who, asked, s);
/** What they last answered to this. A trifle on the way there does not count. */
const last = (who: PersonId, asked: Act, s: S): FactOf<'answered'> | undefined => answersTo(who, asked, s).filter((f) => weighs(who, f.act!, s)).at(-1);
/** They have put it off until the morning, not long ago, and nothing has been said since. A larger request needs a night of its own. */
const putOff = (who: PersonId, asked: Act, s: S): FactOf<'answered'> | null => {
  const f = last(who, asked, s);
  return f && said(f, ID, 'told') && dayOf(s.slices.time.now) - dayOf(f.at) <= WAITS && costs(who, asked, s) <= costs(who, f.act!, s) ? f : null;
};
const today = (f: FactOf<'answered'>, s: S): boolean => dayOf(f.at) === dayOf(s.slices.time.now);
/** What they said today that ought to have ended it for today. */
function pressed(who: PersonId, asked: Act, s: S): FactId | null {
  const f = last(who, asked, s);
  // An older breach also stands in the answers of later mornings.
  const why = f?.because?.[0].fact, older = !!why && dayOf(s.facts[why]?.at ?? 0) !== dayOf(s.slices.time.now);
  return f && today(f, s) && (said(f, ID, 'told') || (said(f, ID, 'broken') && !older)) ? f.id : null;
}
/** Settled in the meantime: they have answered to an order for the same thing, the post is no longer free, or the date has passed. */
function settled(who: PersonId, f: FactOf<'answered'>, asked: Act, s: S): boolean {
  const now = s.slices.time.now, post = asked.verb === 'appoint' && asked.about?.startsWith('j:') ? s.slices.court.posts[asked.about as PostId] : undefined;
  if ((post?.who && post.since >= f.at) || (some(asked.say?.by) && asked.say.by < now) || (typeof asked.until === 'number' && asked.until < now)) return true;
  for (const x of between(who, asked.by, s)) { if (x.at < f.at || x.id === f.id) return false; if (x.kind === 'answered' && x.by === who && x.act?.verb === 'order' && sameThing(asked, x.act)) return true; }
  return false;
}

export const nightBetween: Custom = {
  instead(_k, who, asked, s) {
    if (!applies(who, asked, s) || !isAsked(asked, s)) return null;
    const again = pressed(who, asked, s);
    if (again) return answer(who, asked, 'refuses', [broken(ID, -1, again)]);
    return putOff(who, asked, s) ? null : answer(who, asked, 'stalls', [custom(ID)]);
  },
  breaks: (_k, who, asked, s) => (applies(who, asked, s) ? pressed(who, asked, s) : null),
  counts: (who, asked, s) => (isRequest(asked) ? answersTo(who, asked, s).find((f) => said(f, ID, 'broken'))?.id ?? null : null),
  /** The asking itself lies a night back. Whoever asks anew is heard as they ask now. */
  slept: (who, asked, s) => {
    const f = isRequest(asked) ? putOff(who, asked, s) : null;
    return f !== null && !today(f, s) && !isAsked(asked, s);
  },
  answers: (_k, who, f) => (f.act && said(f, ID, 'told') ? { ...nothing(), dues: [dueAt((dayOf(f.at) + 1) * DAY + MORNING, { id: ID, what: 'morning', who, fact: f.id })] } : null),
  /** It is morning, and they say what they think, if the two still are in one place. Whoever wrote has it from the rider who waited. */
  due(_k, d, s) {
    const f = d.fact ? s.facts[d.fact] : undefined, who = d.who, asked = f?.act;
    if (!f || !asked || !alive(who, s) || !alive(asked.by, s) || f.kind !== 'answered' || putOff(who, asked, s)?.id !== f.id || settled(who, f, asked, s)) return null;
    if (asked.venue !== 'letter' && !together(who, asked.by, s)) return null;
    return { ...nothing(), dues: [{ at: s.slices.time.now, to: 'court', what: 'arrive.answer', data: who, act: { ...asked, before: asked.before.filter((x) => alive(x, s) && together(x, who, s)) } }] };
  },
};
