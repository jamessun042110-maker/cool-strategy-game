/** What somebody wants to hear yes or no to. It is the same that can be said about any offer, with everything filled in. */
import type { Form, Line, Minute, Question } from '@holds/contracts';
import { base, type C, DAY, leaderOf, now, placeOf } from '../look.ts';
import { lastHeard } from '../news/heard.ts';
import { believedAt, leavesAt, leavingFor, wayFor } from '../news/riders.ts';
import type { Numbers } from '../numbers.ts';
import { mindOf } from './known.ts';

const OPEN = 3 * DAY;
export function questions(c: C, n: Numbers): Question[] {
  const s = c.s, t = now(s), me = leaderOf(s), here = placeOf(me, s), talk = s.slices.affairs.meeting;
  if (s.slices.chronicle.end || here === null) return [];
  const shape = (x: Pick<Form, 'verb' | 'at' | 'venue'> & Partial<Form>): Form => ({ to: [], about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [], ...x });
  const no = (key: string, when: Minute): Line => ({ who: null, key, fact: null, at: when, text: c.ask.voice.text({ at: when, who: null, key, slots: {}, fact: null, because: null }, s) });
  const mind = mindOf(me, [], c, n), found: Question[] = [];
  for (const f of mind.asked) {
    const a = f.act!, by = f.by!, since = lastHeard(me, f.id, s)?.at ?? f.at, near = talk ? talk.who.includes(by) : placeOf(by, s) === here;
    if (a.want.length === 0 || t - since > OPEN || mind.gone(by)) continue;
    const at = near ? talk?.at ?? here : here, others = near && talk ? talk.who.filter((x) => x !== by && x !== me) : [], answer = { at, venue: near ? talk?.venue ?? 'table' as const : 'letter' as const, to: [by], about: [f.id], seenBy: others };
    // Whoever is not here gets a letter, and in the middle of a talk nobody writes one.
    if (!near && talk) continue;
    const way = near ? null : letter(believedAt(me, by, s)), more: Partial<Form> = !way ? {} : 'blocked' in way ? way : { arrives: { [by]: { value: way.at, saidBy: null, asOf: t, how: 'guessed' } } };
    found.push({ fact: f.id, by, since, want: a.want, give: a.give, yes: shape({ verb: 'promise', ...answer, goals: { give: a.want }, ...more }), no: shape({ verb: 'refuse', ...answer, ...more }) });
  }
  return found.sort((x, y) => x.since - y.since || (x.fact < y.fact ? -1 : 1));

  function letter(to: ReturnType<typeof believedAt>): { at: Minute } | { blocked: Line } {
    const same = leavingFor(me, to, s), leaves = leavesAt(me, s, n);
    if (same !== null) return { at: same };
    if (leaves !== null && leaves > t) return { blocked: no('blocked.no-rider', leaves) };
    const way = wayFor(me, base(to), leaves, c);
    return way ? { at: (leaves ?? t) + way.minutes } : { blocked: no('blocked.no-way', t) };
  }
}
