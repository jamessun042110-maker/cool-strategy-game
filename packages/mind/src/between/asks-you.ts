/**
 * What people ask the leader, and want a yes or a no to: whether a word given in the leader's name was right, and that something stays between the two.
 * Court makes true what the yes says.
 */
import type { Act, Fact, FactId, Goal, Int, PersonId, Silence } from '@holds/contracts';
import { cardOf, DAY, holds, isFact, placeAt, placeIn, postsOf, QUARTER, type S, SITTING, some, whereIs } from '../who.ts';
import { unwelcome, without } from './silence.ts';

/** Whoever does not come home writes after so long. */
const WRITES: Int = 10 * DAY;
const together = (a: PersonId, b: PersonId, s: S): boolean => { const x = whereIs(a, s), y = whereIs(b, s); return !!x && !!y && placeIn(x) === placeIn(y); };
const facts = (ids: readonly FactId[], s: S): Fact[] => ids.map((id) => s.facts[id]).filter(some);
const lately = (who: PersonId, s: S): Fact[] => facts((s.about[who] ?? []).slice(-60), s);
/** The order of somebody else that an act belongs to. */
const order = (a: Act | null, who: PersonId, s: S): Fact | undefined => facts((a?.cause ?? []).filter(isFact), s).find((f) => f.kind === 'order.given' && f.by !== who && f.who.includes(who));
const goods = (a: Act | null): Goal[] => a?.give.filter((g) => g.that === 'gets' && !!g.what?.startsWith('s:')) ?? [];

/** What somebody has promised for an order of this person, as long as it stands. */
function words(who: PersonId, leader: PersonId, s: S): { made: Fact; order: Fact }[] {
  return lately(who, s).flatMap((made) => {
    const given = made.kind === 'vow.made' && made.by === who && goods(made.act).length > 0 && s.slices.court.vows[made.data.vow]?.state === 'open' ? order(made.act, who, s) : undefined;
    return given?.by === leader ? [{ made, order: given }] : [];
  });
}
/** Whether the leader has heard that the work is done, and nothing was left out about what it took. */
const reported = (given: Fact, leader: PersonId, s: S): boolean =>
  (s.slices.court.heard[leader] ?? []).some((h) => { const f = s.facts[h.fact]; return !!f && (f.kind === 'order.done' || f.kind === 'order.bent') && f.cause.includes(given.id) && h.how !== 'guessed' && !without(h, 'means'); });
/** With the report comes the question, face to face, or by letter from somebody who stays where they were sent. Yes makes the word the leader's own. */
export function wasItRight(who: PersonId, leader: PersonId, s: S): Act | null {
  const here = whereIs(who, s), near = together(who, leader, s), now = s.slices.time.now;
  if (!here || who === leader) return null;
  const mine = lately(who, s), word = words(who, leader, s).find((x) => reported(x.order, leader, s) && (near || now - x.made.at >= WRITES) && !mine.some((f) => f.kind === 'asked' && f.by === who && f.act?.about === x.made.id));
  return word ? { by: who, verb: 'ask', to: [leader], venue: near ? 'hall' : 'letter', at: here, before: [], about: word.made.id, say: null, give: [], want: goods(word.made.act), until: null, cause: [word.order.id] } : null;
}
/** The day by which something lent for an order has to be back. Null: it is no such word. */
export const backBy = (made: Fact, s: S): Int | null => (made.kind === 'vow.made' && made.by && goods(made.act).length > 0 && order(made.act, made.by, s) ? s.slices.court.vows[made.data.vow]?.due ?? null : null);
/** The day comes near, and the word is still theirs: whoever looks after a store gives back what was lent for the order. */
export function repays(made: Fact, s: S): Act | null {
  const who = made.by, vow = made.kind === 'vow.made' ? s.slices.court.vows[made.data.vow] : undefined, here = who && whereIs(who, s), given = who && order(made.act, who, s);
  if (!who || !here || !given || vow?.state !== 'open' || s.slices.court.people[who]?.dead !== null) return null;
  const at = placeIn(here), store = placeAt(at, s), give = goods(made.act), keeps = holds(who, s).some((p) => p.id === at) || (store?.holder === given.by && postsOf(who, s).some((p) => p.at.some((x) => placeIn(x) === at)));
  const enough = give.every((g) => { const kind = g.what!.slice(2); return (kind === 'grain' || kind === 'silver') && !!store && store.stock[kind] >= (g.n ?? 1); });
  return keeps && enough ? { by: who, verb: 'share', to: vow.to, venue: 'hall', at: here, before: [], about: give[0]!.what, say: null, give, want: [], until: null, cause: [made.id] } : null;
}

/** Something bad that was hard to say is out. Whoever said it asks that one person in the house shall not learn it: once in a season, and only face to face. */
export function keepIt(who: PersonId, x: Silence, leader: PersonId, s: S): Act | null {
  const f = s.facts[x.fact], card = cardOf(who, s), here = whereIs(who, s), hurt = f?.charges.filter((y) => y.harm).flatMap((y) => y.on) ?? [], now = s.slices.time.now;
  const whom = x.because === 'protecting' ? hurt : x.because === 'self' ? [...card.caresFor, ...card.watches] : x.because === 'fear' ? [...card.watches, ...hurt] : [];
  if (!f || !here || !unwelcome(f) || !together(who, leader, s) || lately(who, s).some((y) => y.kind === 'asked' && y.by === who && y.at > now - QUARTER && y.act?.want[0]?.that === 'learns')) return null;
  // Of several things said in one sitting only the first brings it up.
  const heard = s.slices.court.heard[leader] ?? [], said = heard.findIndex((h) => h.fact === f.id);
  if (heard.slice(0, Math.max(0, said)).some((h) => h.from === who && h.at > now - SITTING && !!s.facts[h.fact] && unwelcome(s.facts[h.fact]!))) return null;
  const from = whom.find((y) => y !== who && y !== leader && y !== f.by && s.slices.court.people[y]?.dead === null && together(y, leader, s) && !f.seenBy.includes(y) && !s.slices.court.heard[y]?.some((h) => h.fact === f.id));
  return from ? { by: who, verb: 'ask', to: [leader], venue: 'table', at: here, before: [], about: f.id, say: null, give: [], want: [{ that: 'learns', who: from, what: f.id, not: true }], until: null, cause: [f.id] } : null;
}
