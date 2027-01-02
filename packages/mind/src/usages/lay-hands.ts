/** Nobody hands over their own lord, whatever is offered. Whoever does it is despised, and so is whoever rewards it. */
import type { Act, Aim, Fact, FactId, Goal, PersonId, Ref } from '@holds/contracts';
import { between, holds, homeOf, isPerson, leaderOf, placeAt, powerOf, type S, serves } from '../who.ts';
import { alive, answer, answersTo, broken, custom, type Custom, type Does, free, isKilling, keeps, knows, nothing, said, tells, withCharge, wrongs } from './common.ts';

const ID = 'lay-hands', HANDS = new Set<Aim>(['take', 'chase', 'raid', 'burn', 'bring']), HARM = new Set<Goal['that']>(['dies', 'loses', 'is-away']);
/** Whose they are: whoever heads their power or has the oath of a place of theirs, holds their home, or has given them a post or an order. */
function isLord(whom: PersonId, who: PersonId, s: S): boolean {
  if (who === whom) return false;
  const own = [powerOf(who, s), ...holds(who, s).map((p) => p.answersTo)];
  if (own.some((x) => x && s.slices.rivals.powers[x]?.head === whom) || placeAt(homeOf(who, s), s)?.holder === whom || serves(who, whom, s)) return true;
  for (const f of between(who, whom, s)) if (f.by === whom && (f.kind === 'order.given' || f.kind === 'post.given' || f.kind === 'war.called') && f.act?.to.includes(who)) return true;
  return false;
}
/** Their own lord, if that is whom they are asked to lay hands on. To leave a lord, or to open a gate, is something else. */
function against(who: PersonId, a: Act, s: S): PersonId | null {
  const say = a.say, whom = (x: Ref | null | undefined): PersonId | null => (isPerson(x) && x !== a.by && isLord(x, who, s) ? x : null);
  return (say && HANDS.has(say.aim) ? whom(say.about) : null) ?? a.want.filter((g) => HARM.has(g.that) && (g.that !== 'loses' || g.what === 't:freedom' || g.what === null)).map((g) => whom(g.who)).find((x) => x !== null) ?? null;
}
/** Somebody has done it. */
export const isBetrayal = (f: Fact | undefined, s: S): f is Fact & { by: PersonId } =>
  !!f?.by && (f.kind === 'person.taken' || isKilling(f, s)) && f.who.some((x) => isLord(x, f.by!, s) && !isLord(f.by!, x, s));
/** What somebody knows about what this one has done to their lord. */
function betrayed(by: PersonId, who: PersonId, s: S): FactId | null {
  const list = s.about[by] ?? [];
  for (let i = list.length - 1; i >= 0; i--) { const f = s.facts[list[i]!]; if (f?.by === by && isBetrayal(f, s) && knows(who, f.id, s)) return f.id; }
  return null;
}
const REWARDS = new Set<Fact['kind']>(['post.given', 'shared', 'named', 'seat.moved']);
/** Whom it raised, if they had sold their lord and `who` knows it. */
const rewarded = (who: PersonId, f: Fact, s: S): { whom: PersonId; for: FactId } | null => {
  if (!f.by || !REWARDS.has(f.kind) || (f.kind === 'seat.moved' && f.charges.some((c) => c.harm))) return null;
  for (const whom of f.kind === 'shared' ? f.act?.to ?? [] : f.who) { const fact = whom !== who && whom !== f.by ? betrayed(whom, who, s) : null; if (fact) return { whom, for: fact }; }
  return null;
};
const again = (who: PersonId, asked: Act, s: S): FactId | null => answersTo(who, asked, s, true).find((f) => said(f, ID, 'told') || said(f, ID, 'broken'))?.id ?? null;

export const layHands: Custom = {
  instead(_k, who, asked, s) {
    if (asked.by === who || !asked.to.includes(who) || !against(who, asked, s)) return null;
    const before = again(who, asked, s);
    return answer(who, asked, 'refuses', [before ? broken(ID, -1, before) : custom(ID)]);
  },
  breaks: (_k, who, asked, s) => (against(who, asked, s) ? again(who, asked, s) : null),
  takes(_k, who, f, s) {
    if (f.by === who) return null;
    if (isBetrayal(f, s)) return withCharge(f, who, { fn: 'L', size: f.who.some((x) => isLord(x, who, s)) ? 3 : 2, sign: -1, mode: 'pressed', harm: true });
    // Whoever stood by says so by its name, below.
    if (rewarded(who, f, s) && !free(ID, f.by!, f.id, s) && !(f.by === leaderOf(s) && f.seenBy.includes(who))) return withCharge(f, who, { fn: 'L', size: 1, sign: -1, mode: 'pressed', harm: true });
    // Whoever punishes it has done right by those whose lord it was.
    const deed = f.kind === 'judged' && f.act && f.act.want.length > 0 ? f.act.to.map((x) => betrayed(x, who, s)).find((x) => x !== null) : null;
    return deed && s.facts[deed]!.who.some((x) => isLord(x, who, s)) ? withCharge(f, who, { fn: 'L', size: 2, sign: 1, mode: 'gave', good: true }) : null;
  },
  news(_k, who, f, s): Does | null {
    const you = leaderOf(s), offers = (f.kind === 'asked' || f.kind === 'said') && f.by !== you && f.act?.to.includes(you) && f.act.give.some((g) => HARM.has(g.that) && isPerson(g.who) && isLord(g.who, f.by!, s));
    if (offers) return { ...nothing(), facts: tells(ID, null, [f.id], s) };
    const paid = f.by === you && f.seenBy.includes(who) ? rewarded(who, f, s) : null;
    if (!paid) return null;
    // One of them says it for all who stand there and know, and whoever has lost that lord goes first.
    const all = f.seenBy.filter((x) => x !== you && x !== paid.whom && alive(x, s) && keeps(x, ID, s) && rewarded(x, f, s)), lost = (x: PersonId): boolean => s.facts[paid.for]!.who.some((y) => isLord(y, x, s));
    const speaker = all.find(lost) ?? all[0];
    return speaker === who ? { ...nothing(), facts: wrongs(ID, who, you, 1, f.id, s, all.filter((x) => x !== who), [paid.for]) } : null;
  },
};
