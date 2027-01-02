/**
 * A large gift is answered with a gift or with help, and for three years nobody forgets it. The first time whoever owes one would say no, they say yes, if
 * only in their own way, and that makes them even. Everything is read from the facts: who gave what, and what has come back.
 */
import type { Act, Aim, Decision, Fact, FactId, FactOf, Goal, Int, Kit, PersonId, Reason, Ref } from '@holds/contracts';
import { holds, isFact, isPlace, leaderOf, placeAt, type S, stanceOf, YEAR } from '../who.ts';
import { answersTo, custom, type Custom, type Does, firstly, hurtBy, isRequest, isTold, nothing, saysYes, SEASON, SILVER, tells, wrongs } from './common.ts';

const ID = 'gift-returned', HOLDS = 3 * YEAR, MANY = 1_000_000;
/** What nobody does for a gift: what they never do, what they cannot do, and what more than they themselves hangs on. */
const NEVER = new Set<Reason['kind']>(['line', 'cannot', 'load']), TOO_MUCH = new Set<Aim>(['burn', 'take', 'raid', 'leave', 'open', 'marry']);
const tooMuch = (a: Act): boolean => (!!a.say && TOO_MUCH.has(a.say.aim)) || a.want.some((g) => g.that === 'dies' || g.that === 'loses' || g.that === 'marries' || g.that === 'crosses' || (g.that === 'gets' && !!g.what && /^(?:[bj]:|l:[^/]*$)/.test(g.what)));

/** Who gave it. What somebody has taken there on the leader's order comes from the leader. */
const giver = (f: Fact, s: S): PersonId | null => f.cause.map((id) => s.facts[id]).find((x) => x?.kind === 'order.given' && x.by === leaderOf(s))?.by ?? f.by;
/** What of it is for them, or for a place they hold. */
const theirs = (who: PersonId, all: readonly Goal[], s: S): Goal[] => all.filter((g) => g.who === who || (isPlace(g.who) && placeAt(g.who, s)?.holder === who));
/** What changed hands. Whoever was sent with something has it in the order and not in a list of gifts. */
function goods(f: Fact): Goal[] {
  const { act } = f, say = act?.say, to = isPlace(say?.about) ? say.about : f.where;
  return !act ? [] : act.give.length > 0 || !say || !to ? act.give : Object.entries(say.means.stock).map(([what, n]): Goal => ({ that: 'gets', who: to, what: what as Ref, n: n ?? 0 }));
}
/** In tenths of a silver, against what one household uses in a month, or for whoever leads a camp a tenth of it: from a season's worth it is a large gift, and from a year's a very large one. */
function sizeFor(who: PersonId, all: readonly Goal[], s: S): 0 | 2 | 3 {
  const tents = holds(who, s).reduce((n, p) => n + p.households, 0), month = 13 * Math.max(1, Math.floor(tents / 10));
  let tenths = 0;
  for (const g of all) tenths += g.what === 's:grain' ? Math.floor(((g.n ?? 0) * 10) / 4) : g.what?.startsWith('s:') ? (g.n ?? 1) * 10 * (SILVER[g.what] ?? 1) : 12 * month;
  return tenths < 3 * month ? 0 : tenths < 12 * month ? 2 : 3;
}
/** What they had asked for, were promised, or got back from a judge is a price and no present, up to twice as much of it. Whatever was paid since has settled it. */
export function isPrice(who: PersonId, f: Fact, s: S): boolean {
  const by = giver(f, s), list = by ? s.about[by] ?? [] : [], due = new Map<Ref | null, Int>();
  const expects = (all: readonly Goal[]): void => { for (const g of theirs(who, all, s)) due.set(g.what, g.n ?? MANY); }, settles = (all: readonly Goal[]): void => { for (const g of theirs(who, all, s)) due.delete(g.what); };
  let end = list.lastIndexOf(f.id), i = end < 0 ? (end = list.length) : end;
  while (i > 0 && f.at - (s.facts[list[i - 1]!]?.at ?? f.at) <= SEASON) i--;
  for (; i < end; i++) {
    const x = s.facts[list[i]!], a = x?.act;
    if (!x || !a) continue;
    if (x.kind === 'asked' && x.by === who) expects(a.want);
    else if (x.kind === 'judged' && by && a.to.includes(by)) expects(a.want);
    else if (x.kind === 'answered' && x.by === who && x.data.asksFor) expects([x.data.asksFor]);
    else if (x.kind === 'answered' && x.by === who && a.by === by && saysYes(x.data.does) && (a.want.length > 0 || a.say)) expects(a.give);
    else if (x.kind === 'vow.made' && x.by === by) expects(a.give);
    else if (x.kind === 'shared' && giver(x, s) === by) settles(goods(x));
    else if (a.verb === 'refuse' && x.by === by && isFact(a.about) && s.facts[a.about]?.by === who) settles(s.facts[a.about]!.act?.want ?? []);
  }
  return theirs(who, goods(f), s).some((g) => (g.n ?? 0) <= 2 * (due.get(g.what) ?? -1));
}
/** What makes good what was taken from them, or done to them, is no gift on top of it. */
const mends = (who: PersonId, by: PersonId, f: Fact, s: S): boolean => stanceOf(who, by, s).injuries.some((i) => i.repairedBy === f.id || (!i.repairedBy && i.fact !== f.id && (s.facts[i.fact]?.at ?? f.at) < f.at));
/** How large a gift this is for them, 0 if it is none. */
function gift(who: PersonId, f: Fact, s: S): 0 | 2 | 3 {
  const by = f.kind === 'shared' ? giver(f, s) : null;
  if (!by || by === who || !f.act || f.act.want.length > 0) return 0;
  const size = sizeFor(who, theirs(who, goods(f), s), s);
  return size === 0 || mends(who, by, f, s) || isPrice(who, f, s) ? 0 : size;
}
/** They have given something back, or done for its sake what they would not have done, or come when they were called to war. The leader has also if they have given their word, and kept it so far. */
function answered(who: PersonId, whom: PersonId, f: Fact, s: S): boolean {
  const a = f.act;
  if (!a) return false;
  if (f.kind === 'shared' && giver(f, s) === who) return sizeFor(whom, theirs(whom, goods(f), s), s) > 0;
  if (f.kind === 'answered' && f.by === who && a.by === whom && saysYes(f.data.does)) return isTold(f, ID) || (a.verb === 'call' && f.at < s.slices.time.now);
  if (f.kind === 'post.given' && f.by === whom && f.who.includes(who)) return isTold(f, ID);
  return f.kind === 'vow.made' && f.by === who && who === leaderOf(s) && f.who.includes(whom) && s.slices.court.vows[f.data.vow]?.state !== 'broken';
}
interface Debt { fact: FactId; size: 2 | 3 }
/** What somebody owes somebody: the last large gift of theirs that nothing has answered. `before`: how it stood before this fact. */
function owing(who: PersonId, whom: PersonId, s: S, before: FactId | null = null): Debt | null {
  const list = s.about[who === leaderOf(s) ? whom : who] ?? [], end = before ? list.lastIndexOf(before) : list.length;
  for (let i = end - 1; i >= 0; i--) {
    const f = s.facts[list[i]!];
    if (!f) continue;
    if (s.slices.time.now - f.at > HOLDS || answered(who, whom, f, s)) return null;
    const size = giver(f, s) === whom ? gift(who, f, s) : 0;
    // What answers a gift of theirs is no new one.
    if (size > 0 && !owing(whom, who, s, f.id)) return { fact: f.id, size: size as 2 | 3 };
  }
  return null;
}
const asksHelp = (a: Act): boolean => a.verb === 'call' || a.verb === 'order' || (isRequest(a) && (a.say !== null || a.want.length > 0 || a.verb === 'appoint'));
/** What it costs them may not be more than what they got. */
const costs = (k: Kit, a: Act, s: S): Int => Math.max(1, ...k.ask.mind.charge(a, s).filter((c) => c.mode !== 'gave').map((c) => c.size));
/** They had said yes to these very words because of a gift, and somebody asks whether it still holds. */
const keptTo = (who: PersonId, asked: Act, s: S): FactOf<'answered'> | undefined => (asked.cause?.length ? answersTo(who, asked, s, true).findLast((f) => saysYes(f.data.does) && isTold(f, ID) && (f.act === asked || JSON.stringify(f.act) === JSON.stringify(asked))) : undefined);

export const giftReturned: Custom = {
  /** A large gift is no small reason in everything that is asked. It counts once, and then it is paid. */
  owed: (who, whom, debt, s) => { const f = s.facts[debt]; return !f || f.kind !== 'shared' || sizeFor(who, theirs(who, goods(f), s), s) === 0; },
  turns(k, who, asked, d, s): Decision {
    if (!asksHelp(asked) || saysYes(d.does) || tooMuch(asked) || d.because.some((r) => NEVER.has(r.kind))) return d;
    const debt = owing(who, asked.by, s), fact = debt && debt.size >= costs(k, asked, s) ? debt.fact : keptTo(who, asked, s)?.because?.[0].fact;
    return fact ? { ...d, does: 'own-way', asksFor: null, hides: null, because: firstly(custom(ID, fact), d.because) } : d;
  },
  news(_k, who, f, s): Does | null {
    const you = leaderOf(s);
    // Whoever gives the leader something large says what it means.
    if (f.kind === 'shared' && f.by === who) return owing(you, who, s)?.fact === f.id ? { ...nothing(), facts: tells(ID, who, [f.id], s) } : null;
    const asked = f.by === you && f.act?.verb === 'refuse' && isFact(f.act.about) ? s.facts[f.act.about] : undefined;
    // To decline a present or a trade is not to refuse them help.
    const had = asked?.by === who && asked.act?.verb === 'ask' && asksHelp(asked.act) ? owing(you, who, s) : null;
    return had && !hurtBy(ID, who, had.fact, s) ? { ...nothing(), facts: wrongs(ID, who, you, had.size === 3 ? 2 : 1, f.id, s, [], [had.fact]) } : null;
  },
};
