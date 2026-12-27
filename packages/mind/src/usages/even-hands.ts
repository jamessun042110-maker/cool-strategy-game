/** A gift is owed, and it is paid back within the season. Until then nobody wants another. */
import type { Act, Decision, Fact, FactId, Kit, PersonId, Reason } from '@holds/contracts';
import { read } from '../person/read.ts';
import { reason } from '../person/reasons.ts';
import { holds, leaderOf, type S, whereIs } from '../who.ts';
import { breach, type Custom, debts, firstly, isRequest, nothing, saysYes, SEASON, tells, together } from './common.ts';

const ID = 'even-hands';
const stands = (debt: FactId, s: S): boolean => { const f = s.facts[debt]; return !!f && s.slices.time.now - f.at <= SEASON; };
/** The debt that is open now. `but`: what has only just been given. */
const open = (who: PersonId, whom: PersonId, s: S, but?: FactId): FactId | null => debts(who, whom, s, (d) => d !== but && stands(d, s))[0]?.fact ?? null;
/** How large a gift this is for them, 0 if it is none. What they had asked for is a price, what comes back was theirs, and bread for a day is only bread. */
function gift(who: PersonId, f: Fact, s: S): 0 | 2 | 3 {
  if (!f.by || f.by === who || !f.act || f.act.want.length > 0 || f.act.cause?.some((id) => s.facts[id]?.by === who)) return 0;
  const size = Math.max(0, ...f.charges.filter((c) => c.good && c.mode === 'gave' && c.on.includes(who)).map((c) => c.size));
  return size >= 3 ? 3 : size === 2 ? 2 : 0;
}
const isDebt = (k: Kit, who: PersonId, f: Fact, s: S): boolean => { const { as } = read(k, who, f, s); return as === 'kindness' || as === 'debt'; };
/** They send it back, if they have a store to send it from. */
function back(who: PersonId, f: Fact, s: S): Act[] {
  const at = whereIs(who, s), give = (f.act?.give ?? []).filter((g) => g.what?.startsWith('s:') && g.n).map((g) => ({ ...g, who: f.by! }));
  if (!at || give.length === 0 || holds(who, s).length === 0) return [];
  return [{ by: who, verb: 'share', to: [f.by!], venue: together(who, f.by!, s) ? 'hall' : 'letter', at, before: [], about: null, say: null, give, want: [], until: null, cause: [f.id] }];
}

export const evenHands: Custom = {
  owed: (_who, _whom, debt, s) => stands(debt, s),
  /** Whatever the creditor asks for is granted, if only in their own way, and then they are even. */
  turns(_k, who, asked, d, s): Decision {
    const debt = isRequest(asked) || asked.verb === 'call' || asked.verb === 'order' ? open(who, asked.by, s) : null;
    if (!debt) return d;
    const why: Reason = d.because.find((r) => r.kind === 'owed') ?? reason(who, 'owed', 1, debt, s), [first, second] = d.because;
    if (!saysYes(d.does)) return { ...d, does: 'own-way', asksFor: null, hides: null, because: firstly(why, d.because) };
    return asked.verb === 'order' || d.because.includes(why) ? d : { ...d, because: [first, ...(second ? [second] : []), why] };
  },
  takes: (_k, who, f, s) => (f.by && gift(who, f, s) > 0 && open(who, f.by, s, f.id) ? { ...f, charges: f.charges.filter((c) => c.mode !== 'gave' || !c.on.includes(who)) } : null),
  news(k, who, f, s) {
    const size = gift(who, f, s), by = f.by;
    if (!by || size === 0) return null;
    if (open(who, by, s, f.id)) return { ...nothing(), facts: [breach(ID, who, by, 1, f.id, s)], acts: back(who, f, s) };
    // Among them every gift is owed, also one that did not please them.
    return { ...nothing(), facts: by === leaderOf(s) && together(who, by, s) ? tells(ID, who, [f.id], s) : [], debts: isDebt(k, who, f, s) ? [] : [[who, by, { fact: f.id, size }]] };
  },
};
