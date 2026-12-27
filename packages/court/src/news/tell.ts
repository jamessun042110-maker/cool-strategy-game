/** Telling: whatever one person says to another goes through here, so what they make of it and how sure the other can be is decided in one place. */
import type { Fact, FactId, Heard, How, PersonId } from '@holds/contracts';
import { type C, leaderOf, type Out, placeOf, seatOf } from '../look.ts';
import type { Numbers } from '../numbers.ts';
import { gains, retold } from './gain.ts';
import { lastHeard, learn } from './heard.ts';

/** Whoever saw it, or stood there when it was said. */
export function saw(c: C, n: Numbers, f: Fact): Out {
  const told: NonNullable<Out['told']> = [];
  for (const who of f.seenBy) {
    if (c.mine.people[who]?.dead !== null && who !== c.mine.leader) continue;
    const line = learn(c, who, f, 'saw', null, f.data, n.keepHeard);
    if (line) told.push(line);
  }
  return { mine: c.mine, facts: [], dues: [], acts: [], told };
}
/** What somebody knew when they wrote it down. It stands in the letter, whatever becomes of them. */
export type Written = Partial<Record<FactId, Pick<Heard, 'as' | 'how'>>>;
/** One person tells others what they have heard, as they have heard it, and as they like to say it. Nobody can tell what they do not know. */
export function tells(c: C, n: Numbers, from: PersonId, to: readonly PersonId[], facts: readonly FactId[], how?: How, written: Written = {}): Out {
  const told: NonNullable<Out['told']> = [];
  for (const id of facts) {
    const f = c.s.facts[id], known = f && (written[id] ?? lastHeard(from, id, c.s));
    if (!f || !known) continue;
    const as = retold(from, f, known.as, known.how, c.s);
    for (const who of to) {
      if (who === from || (c.mine.people[who]?.dead !== null && who !== c.mine.leader)) continue;
      const line = learn(c, who, f, known.how === 'guessed' || gains(from, f, who, c.s) ? 'guessed' : how ?? 'told', from, as, n.keepHeard);
      if (line) told.push(line);
    }
  }
  return { mine: c.mine, facts: [], dues: [], acts: [], told };
}
/** What comes to the leader's house for the leader is told to whoever keeps the door, and Tempo decides what comes of it. */
export function earOf(c: C, who: PersonId): PersonId {
  if (who !== leaderOf(c.s)) return who;
  return c.mine.doorkeeper ?? who;
}
/** Those in a room who hear a thing that is told there aloud. At home the leader hears it from the door. */
export const ears = (c: C, there: readonly PersonId[], at: string): PersonId[] =>
  there.map((p) => (p === c.mine.leader && at === seatOf(p, c.s) && placeOf(p, c.s) === at ? earOf(c, p) : p)).filter((p, i, all) => all.indexOf(p) === i);
