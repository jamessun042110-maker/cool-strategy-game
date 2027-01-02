/** A yes binds like an oath. Before others nobody says it and means no, and everybody who heard the leader's yes is wronged if it is not kept, or kept too late. */
import type { Act, Fact, PersonId } from '@holds/contracts';
import { DAY, leaderOf } from '../who.ts';
import { custom, type Custom, type Does, firstly, isRequest, nothing, tells, wrongs } from './common.ts';

const ID = 'yes-is-oath', BINDS = new Set(['promise', 'oath', 'treaty']);
/** They are asked to do something, and somebody besides the two of them hears the answer. To nod at a plan that is shown to everybody is no yes. */
export const heard = (asked: Act, who: PersonId): boolean =>
  (isRequest(asked) || asked.verb === 'order' || asked.verb === 'call') && asked.venue !== 'letter' && [...asked.to, ...asked.before].some((x) => x !== who && x !== asked.by);

export const yesIsOath: Custom = {
  /** Whoever is glad to do it and will do it badly does not know that, and lies to nobody. */
  turns: (_k, who, asked, d) =>
    (d.does === 'says-yes-does-little' && d.because[0].kind !== 'habit' && heard(asked, who) ? { ...d, does: 'refuses', asksFor: null, hides: null, because: firstly(custom(ID), d.because) } : d),
  news(_k, who, f: Fact, s): Does | null {
    const you = leaderOf(s);
    // Before the leader answers somebody, they say what an answer is here.
    if (f.kind === 'asked' && f.by === who && f.act?.to.includes(you) && isRequest(f.act)) return { ...nothing(), facts: tells(ID, who, [f.id], s) };
    if ((f.kind !== 'vow.broken' && f.kind !== 'vow.kept') || f.by !== you) return null;
    const vow = s.slices.court.vows[f.data.vow];
    if (!vow || !BINDS.has(vow.kind)) return null;
    // To whom it was given reads the broken word itself. Whoever stood by had relied on it too.
    if (f.kind === 'vow.broken') return !vow.to.includes(who) && vow.heard.includes(who) ? { ...nothing(), facts: wrongs(ID, who, you, 1, f.id, s) } : null;
    return vow.to.includes(who) && vow.due !== null && f.at >= vow.due + DAY ? { ...nothing(), facts: wrongs(ID, who, you, 1, f.id, s) } : null;
  },
};
