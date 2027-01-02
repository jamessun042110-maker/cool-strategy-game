/** The campaign begins in the middle (time-and-trouble.md, section 6, "The deal starts in the middle"). */
import type { Affair, Fact, PersonId, Setup, State } from '@holds/contracts';
import { toAct } from './act.ts';
import { birth } from './birth.ts';
import { touches } from './demand.ts';
import { keeper } from './door.ts';
import { byId, type C, DAY, headed, type Look, powerOf, whereIs, YEAR } from './look.ts';
import { type Out, seatOfLeader } from './out.ts';
import { bind, putGoal } from './roles.ts';
import { isKnot } from './shape.ts';
import { set } from './step.ts';

/** Forty-five people are already at something. Then the days are dealt until the first weeks are neither empty nor impossible. */
export function deal(setup: Setup, c: C, o: Out): void {
  const first = letter(setup, c);
  const own = headed(c.s.slices.court.leader, c.s), l = { s: c.s, ask: c.ask };
  const all = (Object.keys(c.s.slices.mind.cards) as PersonId[]).filter((x) => x !== c.s.slices.court.leader);
  const rank = new Map(all.map((x) => [x, c.dice.int(0, 999, 'deal-order', x) + (own !== null && powerOf(x, l) === own ? 0 : 400)]));
  all.sort((a, b) => (rank.get(a) as number) - (rank.get(b) as number) || byId(a, b));
  for (const who of all) { if (Object.keys(c.mine.open).length >= c.tune('affairs.start')) break; birth(who, c, o, { dealt: 0 }); }
  if (first) set(first, c, o);
  const begun = Object.values(c.mine.open).filter((a) => a.next && a.id !== first?.id);
  const near = begun.filter((a) => a.next && touches(a.next, c));
  for (let n = 0; n < 300; n++) {
    for (const a of begun) a.notBefore = day(a, n, c);
    if (fair(near)) break;
  }
  for (const a of begun) set(a, c, o);
}

const LETTERS = ['chief-counts', 'test-you'];
/**
 * Somebody outside writes, and it comes between the fourth and the twentieth day. In the very first reign it is dealt again, up to forty times, until
 * whoever keeps the door would keep it back by rules of their own, for six to twelve days. So everybody meets that once, and early.
 */
function letter(setup: Setup, c: C): Affair | null {
  const leader = c.s.slices.court.leader, seat = seatOfLeader(c), lamp = keeper(c), look: Look = { s: c.s, ask: c.ask, since: -YEAR, memo: new Map() };
  const { powers } = c.s.slices.rivals, own = headed(leader, c.s), over = own ? powers[own]?.under : null;
  // Rulers write. The one above asks how many men there are, and the others want to know who you are.
  const writes = Object.values(powers).sort((x, y) => byId(x.id, y.id)).flatMap((w) => {
    const me = w.head, kind = c.content.affairs.find((k) => k.id === (w.id === over ? 'chief-counts' : 'test-you')), here = me ? whereIs(me, c.s) : null;
    if (!me || !here || me === leader || here === seat || !c.s.slices.mind.cards[me] || !kind?.wish) return [];
    const roles = bind({ ...kind, who: [] }, me, { 'w:$mine': w.id, 'p:$under': leader, 'p:$ruler': leader, 'l:$near': seat }, look, c.dice), way = kind.ways.findIndex((x) => x.verb === 'ask');
    const wish = roles && putGoal(kind.wish, roles), by = c.ask.land.travel(here, seat, 'rider', 4 * DAY, c.s);
    if (!wish || way < 0 || !by || by.minutes > 12 * DAY) return [];
    const a: Affair = { id: `a:0.${kind.id}.${me.slice(2)}`, kind: kind.id, of: me, inCharge: null, wish, next: null, notBefore: 0, needs: [], signs: [kind.ways[way]!.sign], since: null, moved: 0, tried: [], roles, way };
    const act = toAct(a, kind.ways[way]!, me, c);
    return act?.venue === 'letter' && act.to.includes(leader) ? [{ a, act, ride: by.minutes }] : [];
  });
  for (let n = 0; n < 40 && writes.length > 0; n++) {
    const { a, act, ride } = c.dice.pick(writes, 'letter', String(n)), at = c.dice.int(4, 19, 'letter-day', String(n)) * DAY + c.dice.int(8, 17, 'letter-hour', String(n)) * 60;
    if (at - ride < 2 * DAY || (setup.first && n < 39 && !(lamp && keeps(lamp, act, at, c)))) continue;
    a.next = act; a.notBefore = at - ride;
    return (c.mine.open[a.id] = a);
  }
  return null;
}
/** What whoever keeps the door would do with it on that day. */
function keeps(lamp: PersonId, a: NonNullable<Affair['next']>, at: number, c: C): boolean {
  const id = 'f:0', f = { id, kind: 'asked', at, where: a.at, by: a.by, who: a.to, act: a, data: null, charges: c.ask.mind.charge(a, c.s), cause: [], seenBy: [lamp] } as unknown as Fact;
  const then: State = { ...c.s, facts: { ...c.s.facts, [id]: f }, slices: { ...c.s.slices, time: { ...c.s.slices.time, now: at } } };
  const { wake, tellBy } = c.ask.mind.wake(lamp, { fact: id, as: null, from: a.by, at, how: 'told' }, [], then);
  return !wake && tellBy - at >= 6 * DAY && tellBy - at <= 12 * DAY;
}

const day = (a: Affair, n: number, c: C): number => c.dice.int(3, 75, 'deal', a.id, String(n)) * DAY + c.dice.int(7, 17, 'deal-hour', a.id) * 60;
function fair(near: readonly Affair[]): boolean {
  const by = (d: number) => near.filter((a) => a.notBefore < d * DAY).length;
  if (by(11) < 1 || by(26) < 2 || by(61) < 4 || by(61) > 6) return false;
  const past = near.map((a) => ({ opens: a.notBefore, closes: a.notBefore + 3 * DAY, hurts: 'place' as const }));
  for (let d = 45; d <= 80; d++) if (isKnot(past, d)) return true;
  return false;
}
