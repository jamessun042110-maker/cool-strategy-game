/** What the mixture at a full table does to everybody who sits there: what they say yes to, what gets finished, what is heard. docs/plan/people.md, section 10. */
import type { Act, Decision, Fact, FactId, Int, PersonId } from '@holds/contracts';
import { moment } from '../person/moments.ts';
import { reason } from '../person/reasons.ts';
import { isQuestion } from '../usages/common.ts';
import { DAY, isFact, leaderOf, openInjury, placeIn, QUARTER, type S, stanceOf, whereIs } from '../who.ts';
import { room } from './contact.ts';

const FULL = 5, FELT = 3, EVERY = 5;
/** Many who take charge or try things, or hardly any. Many who finish things, or hardly any. Many who listen, or hardly any. */
export type Mood = 'heated' | 'idle' | 'shut' | 'loose' | 'agreed' | 'deaf';
/** What can be felt among these people. From 3 it shows every second time, and from 5 every time. Whoever has no stool does not count, and neither do you. */
export function moods(who: readonly PersonId[], turn: Int, s: S): Mood[] {
  const { seats, leader } = s.slices.court, here = [...new Set(who)].filter((x) => x !== leader && seats.includes(x));
  if (here.length < FULL) return [];
  const { heat, closure, hearing } = room(here, s), shows = (n: Int): boolean => n >= EVERY || (n >= FELT && turn % 2 === 0), out: Mood[] = [];
  for (const [n, high, low] of [[heat, 'heated', 'idle'], [closure, 'shut', 'loose'], [hearing, 'agreed', 'deaf']] as const) if (shows(n)) out.push(high); else if (shows(-n)) out.push(low);
  return out;
}
export const today = (s: S): Int => Math.floor(s.slices.time.now / DAY);
/** Everybody who is in the room when this is said, or could be: whoever sits with the two of them, and nobody who hears of it later from a rider. */
function present(who: PersonId, a: Act, more: readonly PersonId[], s: S): PersonId[] {
  const sits = s.slices.affairs.meeting, here = whereIs(who, s), all = sits?.who.includes(who) && sits.who.includes(a.by) ? sits.who : [];
  const near = (x: PersonId): boolean => { const at = whereIs(x, s); return at !== null && placeIn(at) === placeIn(a.at); };
  return here && near(who) ? [...new Set([who, ...a.to.filter(near), ...a.before, ...more, ...all])] : [];
}
/** The council somebody hears this in, if it is one: five with a stool in one room make one, at the map or at supper. */
const council = (who: PersonId, a: Act, more: readonly PersonId[], s: S): Mood[] => (a.venue !== 'letter' && s.slices.court.seats.includes(who) ? moods(present(who, a, more, s), today(s), s) : []);

const shown = (f: Fact, who: PersonId, s: S): boolean => f.seenBy.includes(who) && f.seenBy.filter((x) => s.slices.court.seats.includes(x)).length >= FULL;
/** What became of an order: they did not say yes to it, or it is over, done as it was said or otherwise. */
export function became(who: PersonId, order: Fact, s: S): { what: 'no' | 'over'; at: Int } | null {
  const list = s.about[who] ?? [];
  for (let i = list.length - 1; i >= 0; i--) {
    const f = s.facts[list[i]!];
    if (f && f.at < order.at) return null;
    if (f?.by !== who || !f.cause.includes(order.id)) continue;
    if (f.kind === 'order.done' || f.kind === 'order.bent') return { what: 'over', at: f.at };
    if (f.kind === 'answered' && !WILL.has(f.data.does)) return { what: 'no', at: f.at };
  }
  return null;
}
/** What was laid out for them at the table this season on the same matter, and is now to go otherwise. What somebody else was told is another job. */
function laidOut(who: PersonId, asked: Act, s: S): Fact | null {
  const say = asked.say, list = s.about[asked.by] ?? [];
  if (!say?.about) return null;
  for (let i = list.length - 1; i >= 0; i--) {
    const f = s.facts[list[i]!];
    if (!f || f.at < s.slices.time.now - QUARTER) return null;
    if (f.kind !== 'order.given' || f.by !== asked.by || f.at === s.slices.time.now || !f.who.includes(who) || f.act?.say?.about !== say.about || !shown(f, who, s)) continue;
    const end = became(who, f, s)?.what;
    if (end === 'no') continue;
    return end === 'over' || (f.act.say.aim === say.aim && f.act.say.at === say.at) ? null : f;
  }
  return null;
}
/** The fact of this very asking. */
const asking = (asked: Act, s: S): FactId | null => (s.about[asked.by] ?? []).slice(-20).findLast((id) => { const f = s.facts[id]; return f?.at === s.slices.time.now && f.by === asked.by && f.act?.verb === asked.verb && f.act.about === asked.about && f.act.say?.aim === asked.say?.aim; }) ?? null;
const ASKS = new Set<Act['verb']>(['order', 'ask', 'call']), WILL = new Set<Decision['does']>(['as-you-would', 'own-way', 'usual']), WONT = new Set<Decision['does']>(['refuses', 'asks-for', 'stalls']);
/** What becomes of an answer that is given at a full table. Taken aside, everybody answers for themselves. */
export function atTable(who: PersonId, asked: Act, d: Decision, s: S): Decision {
  const you = leaderOf(s);
  if (asked.by !== you || !ASKS.has(asked.verb)) return d;
  const is = council(who, asked, [], s);
  if (is.length === 0) return d;
  // What has been shown once is not changed again.
  const before = is.includes('shut') && asked.verb === 'order' && (d.does === 'own-way' || d.does === 'usual') ? laidOut(who, asked, s) : null;
  if (before) return { ...d, does: 'stalls', because: [reason(who, 'habit', -1, before.id, s)] };
  // What everybody is to do nobody does: each of them waits for the others to begin.
  if (is.includes('loose') && asked.to.length > 1 && WILL.has(d.does)) return { ...d, does: 'stalls', because: [reason(who, 'habit', -1, null, s)] };
  // Nobody says no before the others. To a mere question they nod, and a deed they put off, because an empty yes would have it done. Whoever asks them alone hears the no.
  const fact = is.includes('agreed') ? asking(asked, s) : null;
  if (fact && WONT.has(d.does) && !d.hides && openInjury(stanceOf(who, you, s)) === null) {
    return { ...d, does: isQuestion(asked) ? 'says-yes-does-little' : 'stalls', hides: { fact, about: you, rung: 2, because: 'kindness' } };
  }
  return d;
}
/** Where nobody listens, a warning has to come twice, from whomever. What is said against them, and what somebody says against themselves, everybody hears. */
export function unheard(who: PersonId, f: Fact, s: S): boolean {
  const a = f.act, of = isFact(a?.about) ? s.facts[a.about] : undefined, heard = s.slices.court.heard[who] ?? [];
  if (a?.verb !== 'tell' || !a.about || !f.by || f.by === who || of?.by === who || of?.by === f.by || f.charges.some((c) => c.harm && c.on.includes(who)) || !council(who, a, [f.by, ...f.seenBy], s).includes('deaf')) return false;
  for (let i = heard.length - 1; i >= 0 && heard[i]!.at > f.at - QUARTER; i--) { const g = s.facts[heard[i]!.fact]; if (g && g.id !== f.id && g.act?.verb === 'tell' && g.act.about === a.about) return false; }
  return true;
}
/** Where nobody starts anything, nobody comes before you with a proposal of their own. What has just happened to them, and a post they want to be rid of, is none. `month` counts the times they were asked. */
export const holdsBack = (who: PersonId, a: Act, month: Int, s: S): boolean =>
  (a.verb === 'ask' || a.verb === 'offer') && a.venue !== 'letter' && a.to.includes(leaderOf(s)) && s.slices.court.seats.includes(who) && moment(who, s) === null && !a.want.some((g) => g.that === 'loses' && g.who === who)
  && moods(s.slices.court.seats.filter((x): x is PersonId => x !== null), month, s).includes('idle');
