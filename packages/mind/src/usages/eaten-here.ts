/** Whoever has had an evening at your table cannot lie to you afterwards, if you ask them alone. They will still do it. */
import type { Act, Fact, Goal, PersonId, Silence } from '@holds/contracts';
import { concerns } from '../person/decide.ts';
import { outcome } from '../person/goals.ts';
import { between, DAY, eveningOf, isPlace, leaderOf, placeAt, powerOf, type S, whereIs, YEAR } from '../who.ts';
import { alive, alone, breach, type Custom, type Does, dueAt, HOUR, hurtBy, isQuestion, knows, nothing, tells, together } from './common.ts';

const ID = 'eaten-here', LOSSES = new Set<Goal['that']>(['loses', 'dies', 'is-shamed']);
function eaten(who: PersonId, s: S): Fact | null {
  for (const f of between(who, leaderOf(s), s)) { if (s.slices.time.now - f.at > YEAR) return null; if (eveningOf(who, leaderOf(s), f, s)) return f; }
  return null;
}
/** A deed of their own that is aimed at the leader, or anything they keep quiet about because it serves them. */
export function isPlan(who: PersonId, x: Silence, s: S): boolean {
  const f = s.facts[x.fact], you = leaderOf(s);
  if (!f || x.about !== you) return false;
  return x.because === 'purpose' || (f.by === who && (f.charges.some((c) => c.harm && c.on.includes(you)) || outcome(f, s).some((g) => LOSSES.has(g.that) && g.who === you) || (f.kind === 'league.made' && f.data.against === powerOf(you, s))));
}
/** What they are after, if it can only be had from the leader. */
const hostile = (g: Goal, who: PersonId, s: S): boolean => {
  const you = leaderOf(s);
  return (LOSSES.has(g.that) && g.who === you) || (g.that === 'gets' && g.who === who && isPlace(g.what) && placeAt(g.what, s)?.holder === you);
};
function wishes(who: PersonId, act: Act, s: S): Act[] {
  const at = whereIs(who, s), a = Object.values(s.slices.affairs.open).find((x) => x.of === who && hostile(x.wish, who, s) && (act.about === who || act.about === x.wish.what));
  return a && at ? [{ by: who, verb: 'tell', to: [act.by], venue: act.venue, at, before: [], about: a.wish.what, claims: a.wish, say: null, give: [], want: [], until: null, ...(a.since ? { cause: [a.since] } : {}) }] : [];
}

/** You have eaten with them, and you ask them alone. */
const mayAsk = (who: PersonId, act: Act | null, s: S): act is Act => !!act && act.by === leaderOf(s) && act.to.includes(who) && isQuestion(act) && eaten(who, s) !== null;

export const eatenHere: Custom = {
  /** From somebody they have eaten with, a question is no trap. */
  takes: (_k, who, f, s) => (f.kind === 'asked' && mayAsk(who, f.act, s) && alone(f.act, who) ? { ...f, charges: [] } : null),
  news(_k, who, f, s): Does | null {
    const you = leaderOf(s), act = f.act, all = s.slices.mind.silences[who] ?? [];
    if (f.kind === 'met' && f.by === you && eveningOf(who, you, f, s)) return { ...nothing(), facts: tells(ID, who, [f.id], s) };
    if (f.kind !== 'asked' || !mayAsk(who, act, s)) return null;
    const plans = all.filter((x) => x.rung > 1 && isPlan(who, x, s) && (act.about === who || concerns(s.facts[x.fact], act.about!)));
    if (alone(act, who)) return { ...nothing(), silences: plans.length > 0 ? [[who, all.map((x) => (plans.includes(x) && x.rung > 2 ? { ...x, rung: 2 } : x))]] : [], acts: wishes(who, act, s) };
    // They deny it, because somebody listens. What they think of that they say the next morning.
    return plans.length > 0 ? { ...nothing(), dues: [dueAt((Math.floor(f.at / DAY) + 1) * DAY + 8 * HOUR, { id: ID, what: 'lied', who, fact: f.id })] } : null;
  },
  due: (_k, d, s) => (alive(d.who, s) && d.fact && together(d.who, leaderOf(s), s) && !hurtBy(ID, d.who, d.fact, s) && (s.slices.mind.silences[d.who] ?? []).some((x) => isPlan(d.who!, x, s) && !knows(leaderOf(s), x.fact, s))
    ? { ...nothing(), facts: [breach(ID, d.who, leaderOf(s), 1, d.fact, s)] } : null),
};
