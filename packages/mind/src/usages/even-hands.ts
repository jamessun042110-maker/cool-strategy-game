/** A gift is owed, and it is paid back within the season. Until then nobody wants another. */
import type { Act, Decision, Fact, FactId, Goal, PersonId, PlaceId, Reason, Ref } from '@holds/contracts';
import { sizeOf } from '../person/charge.ts';
import { reason } from '../person/reasons.ts';
import { between, holds, isPlace, leaderOf, placeAt, placeIn, type S, whereIs } from '../who.ts';
import { answer, breach, custom, type Custom, debts, firstly, isRequest, keeps, nothing, saysYes, SEASON, tells, together, without } from './common.ts';
import { sevenNames } from './seven-names.ts';

const ID = 'even-hands', GOODS = new Set<Ref>(['s:grain', 's:silver', 's:hands']);
/** What of it is for them, or for a place they hold. */
const share = (who: PersonId, all: readonly Goal[] | undefined, s: S): Goal[] => (all ?? []).filter((g) => g.who === who || (isPlace(g.who) && placeAt(g.who, s)?.holder === who));
/** What they had asked for, or were promised, or a judge has given them, is a price and no present. Whatever was paid since has settled it. */
function isPrice(who: PersonId, f: Fact, s: S): boolean {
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
  const size = Math.max(0, ...f.charges.filter((c) => c.good && c.mode === 'gave' && c.on.includes(who)).map((c) => c.size));
  return size < 2 || isReturn(who, f, s) || isPrice(who, f, s) ? 0 : size === 2 ? 2 : 3;
}
/** They have been called to war by whom they owe, and that was it. */
function called(who: PersonId, whom: PersonId, since: number, s: S): boolean {
  for (const f of between(who, whom, s)) {
    if (f.at < since) return false;
    if (f.kind === 'war.called' && f.by === whom && s.slices.court.heard[who]?.some((h) => h.fact === f.id && h.at < s.slices.time.now)) return true;
  }
  return false;
}
function stands(who: PersonId, whom: PersonId, debt: FactId, s: S): boolean {
  const f = s.facts[debt];
  return !!f && s.slices.time.now - f.at <= SEASON && !isReturn(who, f, s) && !isPrice(who, f, s) && !called(who, whom, f.at, s) && (!keeps(who, 'seven-names', s) || sevenNames.owed!(who, whom, debt, s));
}
/** The debt that is open now. `but`: what has only just been given. */
const open = (who: PersonId, whom: PersonId, s: S, but?: FactId): FactId | null => debts(who, whom, s, (d) => d !== but && stands(who, whom, d, s))[0]?.fact ?? null;
/** They send it back out of their own store, if they have one. */
function back(who: PersonId, f: Fact, s: S): Act[] {
  const by = f.by!, own = holds(who, s).map((p) => p.id), mine = share(who, f.act?.give, s).filter((g) => g.what !== null && GOODS.has(g.what) && g.n), went = mine.map((g) => g.who).find((x): x is PlaceId => isPlace(x));
  const at = went ? placeIn(went) : own[0], here = whereIs(who, s);
  if (!at || mine.length === 0) return [];
  const near = here !== null && placeIn(here) === at && together(who, by, s);
  return [{ by: who, verb: 'share', to: [by], venue: near ? 'hall' : 'letter', at, before: [], about: null, say: null, give: mine.map((g) => ({ ...g, who: by })), want: [], until: null, cause: [f.id] }];
}

export const evenHands: Custom = {
  owed: (who, whom, debt, s) => stands(who, whom, debt, s),
  /** Whatever the creditor asks for is granted, if only in their own way, and then they are even. */
  turns(_k, who, asked, d, s): Decision {
    const debt = isRequest(asked) || asked.verb === 'call' || asked.verb === 'order' ? open(who, asked.by, s) : null;
    if (!debt) return d;
    // Whoever offers and wants nothing for it only gives again.
    if (asked.verb === 'offer' && asked.want.length === 0 && !asked.say) return share(who, asked.give, s).some((g) => sizeOf(g, s) >= 2) ? answer(who, asked, 'refuses', [custom(ID, debt)]) : d;
    const why: Reason = d.because.find((r) => r.kind === 'owed') ?? reason(who, 'owed', 1, debt, s), [first, second] = d.because;
    if (!saysYes(d.does)) return { ...d, does: 'own-way', asksFor: null, hides: null, because: firstly(why, d.because) };
    return asked.verb === 'order' || d.because.includes(why) ? d : { ...d, because: [first, ...(second ? [second] : []), why] };
  },
  /** Whatever they were asked for, however large or small, they are even once they have said yes to it. */
  answers(_k, who, f, s) {
    const debt = f.kind === 'answered' && f.act && saysYes(f.data.does) && f.because?.some((r) => r.kind === 'owed') ? open(who, f.act.by, s) : null;
    return debt ? { ...nothing(), paid: [[who, f.act!.by, debt]] } : null;
  },
  /** What they do not accept, or had given away themselves, has not been given to them. */
  takes: (_k, who, f, s) => (f.by && f.by !== who && (isReturn(who, f, s) || (gift(who, f, s) > 0 && open(who, f.by, s, f.id))) ? without(who, f, s) : null),
  news(_k, who, f, s) {
    const size = gift(who, f, s), by = f.by;
    if (!by || size === 0) return null;
    if (open(who, by, s, f.id)) return { ...nothing(), facts: [breach(ID, who, by, 1, f.id, s)], acts: back(who, f, s) };
    // Among them every gift is owed, also one that did not please them.
    return { ...nothing(), facts: by === leaderOf(s) && together(who, by, s) ? tells(ID, who, [f.id], s) : [], debts: [[who, by, { fact: f.id, size }]] };
  },
};
