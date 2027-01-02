/** A gift is answered with a gift or with help, and for three years nobody forgets it. Whoever owes one does what they are asked, once, if only in their own way. */
import type { Act, Decision, Fact, FactId, Goal, PersonId, Reason } from '@holds/contracts';
import { sizeOf } from '../person/charge.ts';
import { reason } from '../person/reasons.ts';
import { between, holds, isPlace, leaderOf, placeAt, type S, YEAR } from '../who.ts';
import { custom, type Custom, debts, type Does, firstly, hurtBy, isRequest, nothing, saysYes, SEASON, tells, wrongs } from './common.ts';

const ID = 'gift-returned', HOLDS = 3 * YEAR;
/** What nobody does for a gift. */
const NEVER = new Set<Reason['kind']>(['line', 'cannot']);
/** What of it is for them, or for a place they hold. */
const share = (who: PersonId, all: readonly Goal[] | undefined, s: S): Goal[] => (all ?? []).filter((g) => g.who === who || (isPlace(g.who) && placeAt(g.who, s)?.holder === who));
/** What they had asked for, were promised, or got back from a judge is a price and no present. Whatever was paid since has settled it. */
export function isPrice(who: PersonId, f: Fact, s: S): boolean {
  const what = new Set(share(who, f.act?.give, s).map((g) => g.what)), by = f.by, list = by ? s.about[by] ?? [] : [], past: Fact[] = [];
  const has = (all: readonly Goal[] | undefined): boolean => share(who, all, s).some((g) => what.has(g.what));
  if (!by || what.size === 0) return false;
  for (let i = list.length - 1; i >= 0; i--) {
    const x = s.facts[list[i]!];
    if (x && f.at - x.at > SEASON) break;
    if (x && x.at <= f.at && x.id !== f.id) past.unshift(x);
  }
  let wished = false, agreed = 0;
  for (const x of past) {
    if (x.kind === 'asked' && x.by === who && has(x.act?.want)) wished = true;
    else if (x.kind === 'judged' && x.act?.to.includes(by) && has(x.act.want)) wished = true;
    else if (x.kind === 'answered' && x.by === who && x.data.asksFor && what.has(x.data.asksFor.what)) wished = true;
    else if ((x.kind === 'answered' && x.by === who && x.act?.by === by && saysYes(x.data.does) && x.act.want.length + (x.act.say ? 1 : 0) > 0 && has(x.act.give)) || (x.kind === 'vow.made' && x.by === by && has(x.act?.give))) agreed++;
    else if (x.kind === 'shared' && x.by === by && has(x.act?.give)) { if (agreed > 0) agreed--; else wished = false; }
  }
  return wished || agreed > 0;
}
/** What comes back was theirs. */
const isReturn = (who: PersonId, f: Fact, s: S): boolean => !!f.act?.cause?.some((id) => s.facts[id]?.by === who && s.facts[id].kind === 'shared');
/** How large a gift this is for them, 0 if it is none. Bread for a day is only bread. */
function gift(who: PersonId, f: Fact, s: S): 0 | 2 | 3 {
  if (f.kind !== 'shared' || !f.by || f.by === who || !f.act || f.act.want.length > 0) return 0;
  const size = Math.max(0, ...share(who, f.act.give, s).map((g) => sizeOf(g, s)));
  return size < 2 || isReturn(who, f, s) || isPrice(who, f, s) ? 0 : size === 2 ? 2 : 3;
}
/** They have come when they were called to war by whom they owe, and that was it. */
function called(who: PersonId, whom: PersonId, since: number, s: S): boolean {
  for (const f of between(who, whom, s)) {
    if (f.at < since) return false;
    if (f.kind === 'answered' && f.by === who && f.act?.verb === 'call' && f.act.by === whom && saysYes(f.data.does) && f.at < s.slices.time.now) return true;
  }
  return false;
}
const stands = (who: PersonId, whom: PersonId, debt: FactId, s: S): boolean => {
  const f = s.facts[debt];
  return !!f && s.slices.time.now - f.at <= HOLDS && !isReturn(who, f, s) && !isPrice(who, f, s) && !called(who, whom, f.at, s);
};
/** The debt that is open now. */
const open = (who: PersonId, whom: PersonId, s: S): FactId | null => debts(who, whom, s, (d) => stands(who, whom, d, s))[0]?.fact ?? null;
const asksHelp = (a: Act): boolean => isRequest(a) || a.verb === 'call' || a.verb === 'order';

const RETURNS = new Set<Act['verb']>(['share', 'promise', 'swear', 'yield']);
/** What the leader has had from them and never answered. */
function unanswered(who: PersonId, s: S): { fact: FactId; size: 1 | 2 } | null {
  const you = leaderOf(s);
  for (const f of between(who, you, s)) {
    if (s.slices.time.now - f.at > HOLDS) return null;
    if (f.by === you && f.act && RETURNS.has(f.act.verb) && f.act.to.includes(who)) return null;
    const size = f.by === who ? gift(you, f, s) : 0;
    if (size > 0) return { fact: f.id, size: size === 3 ? 2 : 1 };
  }
  return null;
}

export const giftReturned: Custom = {
  owed: (who, whom, debt, s) => stands(who, whom, debt, s),
  turns(_k, who, asked, d, s): Decision {
    const debt = asksHelp(asked) && !d.because.some((r) => NEVER.has(r.kind)) ? open(who, asked.by, s) : null;
    if (!debt) return d;
    const why: Reason = d.because.find((r) => r.kind === 'owed') ?? reason(who, 'owed', 1, debt, s), [first, second] = d.because;
    if (!saysYes(d.does)) return { ...d, does: 'own-way', asksFor: null, hides: null, because: [custom(ID, debt), why, first] };
    return asked.verb === 'order' || d.because.includes(why) ? d : { ...d, because: [first, ...(second ? [second] : []), why] };
  },
  /** Once they have said yes because of it, they are even. */
  answers(_k, who, f, s): Does | null {
    const debt = f.kind === 'answered' && f.act && saysYes(f.data.does) && f.because?.some((r) => r.kind === 'owed') ? open(who, f.act.by, s) : null;
    return debt ? { ...nothing(), paid: [[who, f.act!.by, debt]] } : null;
  },
  news(_k, who, f, s): Does | null {
    const you = leaderOf(s), size = gift(who, f, s);
    // Every large gift is owed, also one that did not please them.
    if (size !== 0 && f.by) return { ...nothing(), debts: [[who, f.by, { fact: f.id, size }]] };
    // Whoever gives the leader something large says what it means.
    if (f.by === who && gift(you, f, s) > 0) return { ...nothing(), facts: tells(ID, who, [f.id], s) };
    const asked = f.by === you && f.act?.verb === 'refuse' ? s.facts[f.act.about as FactId] : undefined, had = asked?.by === who && asked.act && isRequest(asked.act) ? unanswered(who, s) : null;
    return had && !hurtBy(ID, who, had.fact, s) ? { ...nothing(), facts: wrongs(ID, who, you, had.size, f.id, s, [], [had.fact]) } : null;
  },
};
