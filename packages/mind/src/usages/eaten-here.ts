/** Whoever has had an evening at your table cannot lie to you afterwards, if you ask them alone. They will still do it. */
import type { Act, Aim, Fact, Goal, PersonId, Ref, Silence } from '@holds/contracts';
import { concerns } from '../person/decide.ts';
import { outcome } from '../person/goals.ts';
import { between, DAY, eveningOf, isPlace, leaderOf, placeAt, powerOf, type S, whereIs, YEAR } from '../who.ts';
import { alive, alone, breach, type Custom, type Does, dueAt, forOnly, HOUR, hurtBy, hurtSince, isQuestion, nothing, tells } from './common.ts';

const ID = 'eaten-here', LOSSES = new Set<Goal['that']>(['loses', 'dies', 'is-shamed']), ATTACKS = new Set<Aim>(['take', 'raid', 'burn', 'win-over', 'open']);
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
/** A place of the leader's, or their whole power. */
const theirs = (x: Ref | null, s: S): boolean => {
  const you = leaderOf(s), own = powerOf(you, s), p = isPlace(x) ? placeAt(x, s) : null;
  return (!!x && x === own) || (!!p && (p.holder === you || (own !== null && p.answersTo === own)));
};
/** What they are after, if it can only be had from the leader: a place, the whole power, or somebody else's help against it. */
const hostile = (g: Goal, who: PersonId, s: S): boolean =>
  (LOSSES.has(g.that) && g.who === leaderOf(s)) || (g.that === 'gets' && g.who === who && theirs(g.what, s)) || (g.that === 'is-asked' && g.who !== who && g.what === powerOf(leaderOf(s), s));
/** What they have in mind and have not begun. A ruler has it from their own council. */
function wishes(who: PersonId, act: Act, s: S): { wish: Goal; since: Fact['id'] | null }[] {
  const own = Object.values(s.slices.rivals.powers).find((p) => p.head === who)?.id, mine = (g: Goal): boolean => hostile(g, who, s) && (act.about === who || act.about === g.what || (!!own && act.about === own));
  const plans = own ? (s.slices.rivals.plans[own] ?? []).filter((x) => !x.doNot && ATTACKS.has(x.aim) && x.about !== null).map((x) => ({ wish: { that: 'gets' as const, who, what: x.about }, since: null })) : [];
  return [...Object.values(s.slices.affairs.open).filter((x) => x.of === who).map((x) => ({ wish: x.wish, since: x.since })), ...plans].filter((x) => mine(x.wish));
}
function owns(who: PersonId, act: Act, s: S): Act[] {
  const at = whereIs(who, s), [one] = wishes(who, act, s);
  return one && at ? [{ by: who, verb: 'tell', to: [act.by], venue: act.venue, at, before: [], about: one.wish.what, claims: one.wish, say: null, give: [], want: [], until: null, ...(one.since ? { cause: [one.since] } : {}) }] : [];
}

/** You have eaten with them, and you ask them something. */
const mayAsk = (who: PersonId, act: Act | null, s: S): act is Act => !!act && act.by === leaderOf(s) && act.to.includes(who) && isQuestion(act) && eaten(who, s) !== null;

export const eatenHere: Custom = {
  /** From somebody they have eaten with, a question is no trap. */
  takes: (_k, who, f, s) => (f.kind === 'asked' && mayAsk(who, f.act, s) && alone(f.act, who) ? { ...f, charges: [] } : null),
  news(_k, who, f, s): Does | null {
    const you = leaderOf(s), act = f.act, all = s.slices.mind.silences[who] ?? [];
    if (f.kind === 'met' && f.by === you && eveningOf(who, you, f, s)) return { ...nothing(), facts: tells(ID, who, [f.id], s) };
    if (f.kind !== 'asked' || !mayAsk(who, act, s)) return null;
    const plans = all.filter((x) => x.rung > 1 && isPlan(who, x, s) && concerns(s.facts[x.fact], act.about!));
    if (alone(act, who)) return { ...nothing(), silences: plans.length > 0 ? [[who, all.map((x) => (plans.includes(x) && x.rung > 2 ? { ...x, rung: 2 } : x))]] : [], acts: owns(who, act, s) };
    // They deny it, because somebody listens. What they think of that they say the next morning. On paper nobody has to look at anybody.
    return !forOnly(act, who) && (plans.length > 0 || wishes(who, act, s).length > 0) ? { ...nothing(), dues: [dueAt((Math.floor(f.at / DAY) + 1) * DAY + 8 * HOUR, { id: ID, what: 'lied', who, fact: f.id })] } : null;
  },
  due: (_k, d, s) => (alive(d.who, s) && d.fact && !hurtBy(ID, d.who, d.fact, s) && !hurtSince(ID, d.who, Math.floor(s.slices.time.now / DAY) * DAY, s) ? { ...nothing(), facts: [breach(ID, d.who, leaderOf(s), 1, d.fact, s)] } : null),
};
