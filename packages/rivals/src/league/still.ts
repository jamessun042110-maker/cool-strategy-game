/**
 * What a neighbour wants for keeping still until the season is over. Everybody names goods when they are asked by letter. What they really want stands
 * on their card, and whoever finds it out gets the peace for it. Each payment teaches the price, to whoever got it and to whoever heard of it.
 */
import type { Act, Fact, Goal, Int, PersonId, Power, PowerId, Reason } from '@holds/contracts';
import { base, headed, nothing, YEAR, type C, type Out } from '../half.ts';
import { reason, riders, withTheirs, type K } from './bows.ts';
import { ends } from './course.ts';
import { goods, isPeace, madeBy, pacts } from './pacts.ts';
import { knows, lately, NUMBERS, powerOf } from './words.ts';

export interface Price {
  /** What they name when somebody asks. */
  says: Goal;
  /** What they would take before any silver, if the other one has it to give. */
  truly: Goal | null;
  /** They want a land that is the other one's. Then nothing else keeps them still for long. */
  land: Goal | null;
}
/** An offer in which two rulers keep the peace with each other. */
function peaceIn(c: Pick<K, 's'>, a: Act): { from: Power; to: Power } | null {
  const from = powerOf(c, a.by), to = a.to[0] ? powerOf(c, a.to[0]) : null;
  const stays = (who: Power, by: Power): boolean => [...a.give, ...a.want].some((g) => g.that === 'stays' && !g.not && (g.who === who.head || g.who === who.id) && g.what === by.id);
  return a.verb === 'offer' && from && to && from !== to && (!a.about?.startsWith('w:') || a.about === from.id || a.about === to.id) && stays(from, to) && stays(to, from) ? { from, to } : null;
}

export function priceOf(c: K, me: Power, from: Power): Price {
  const card = me.head ? c.s.slices.mind.cards[me.head] : undefined, { places } = c.s.slices.land, { powers } = c.s.slices.rivals, { people } = c.s.slices.court;
  const wishes = [card?.want, card?.settlesFor].filter((g): g is Goal => !!g && !g.not);
  const land = wishes.find((g) => (g.that === 'gets' || g.that === 'holds') && g.what?.startsWith('l:') && (g.who === me.head || g.who === me.id) && places[base(g.what as `l:${string}`)]?.answersTo === from.id) ?? null;
  const theirs = (who: Goal['who'] | null): boolean => { const p = who?.startsWith('p:') ? people[who as PersonId] : undefined; return !!p && p.dead === null && places[base(p.home)]?.answersTo === from.id; };
  let truly = wishes.find((g) => (g.that === 'marries' && (theirs(g.who) || theirs(g.what))) || ((g.that === 'returns' || g.that === 'comes') && theirs(g.who)) || (g.that === 'gets' && g.what === 's:grain')) ?? null;
  if (!truly && card?.fear) for (const r of [card.fear.who, card.fear.what]) {
    const foe = r?.startsWith('w:') ? powers[r as PowerId] : r?.startsWith('p:') ? headed(powers, r as PersonId) : null;
    // Whoever is afraid of somebody wants to hear that the other one will not stand with them.
    if (foe?.head && foe.id !== me.id && foe.id !== from.id && foe.id !== from.under && foe.under !== from.id) { truly = { that: 'stays', who: from.head!, what: foe.id, not: true }; break; }
  }
  return { says: { that: 'gets', who: me.head!, what: 's:silver', n: silver(c, me, from) }, truly, land };
}
/** A tenth of the riders they could send, and a half more for every time they were paid in two years, and a quarter for every time they heard that somebody else was. */
function silver(c: K, me: Power, from: Power): Int {
  const { now } = c.s.slices.time, men = riders(c, withTheirs(c, me.id), me.seat, NUMBERS.reachDays);
  let quarters = 4;
  for (const f of from.head ? lately(c, from.head, now - 2 * YEAR) : []) {
    const v = f.kind === 'vow.made' ? c.s.slices.court.vows[f.data.vow] : undefined;
    if (v?.by !== from.head || v.kind !== 'treaty' || goods(v.words).length === 0) continue;
    if (v.to[0] === me.head) quarters += 2; else if (knows(c, me.head!, f)) quarters += 1;
  }
  return Math.max(NUMBERS.leastPaid, 5 * Math.floor((men * Math.min(quarters, 16) + 199) / 200));
}
const same = (a: Goal, b: Goal): boolean => a.that === b.that && a.who === b.who && (a.what === b.what || b.what === null) && !a.not === !b.not;
const gives = (a: Act, me: Power, g: Goal): boolean => a.give.some((x) => (x.that === 'marries' && g.that === 'marries' ? [x.who, x.what].every((y) => y === g.who || y === g.what || g.what === null) : same(x, g) || (x.that === g.that && x.what === g.what && (x.who === me.seat || x.who === me.head))) && (x.n ?? 1) >= (g.n ?? 1));

/** What speaks for and against keeping still, for a ruler who is offered a peace. Empty if the act is none. */
export function still(c: K, who: PersonId, asked: Act): Reason[] {
  const x = peaceIn(c, asked);
  if (!x || x.to.head !== who) return [];
  const p = priceOf(c, x.to, x.from), out: Reason[] = [], paid = goods(asked).length > 0;
  if (p.truly && gives(asked, x.to, p.truly)) out.push(reason('want', 'truly', 2));
  else if (gives(asked, x.to, p.says)) out.push(reason('want', 'price', 1));
  else if (paid) out.push(reason('want', 'too-little', -1));
  if (p.land && !gives(asked, x.to, p.land)) out.push(reason('want', 'land', -2));
  return out;
}
/** The price they name, if the act has nothing of it. */
export function names(c: K, who: PersonId, asked: Act): Goal | null {
  const x = peaceIn(c, asked);
  if (!x || x.to.head !== who) return null;
  const p = priceOf(c, x.to, x.from);
  return gives(asked, x.to, p.says) || (p.truly && gives(asked, x.to, p.truly)) ? null : p.says;
}
/**
 * Somebody has lost a battle. Whoever had let themselves be paid by them for keeping still did it because they looked strong, and it is over now.
 * Nobody has broken anything. A marriage between the two houses holds, and so does whoever answers to the other one.
 */
export function lostFor(who: PersonId, f: Fact, c: C): Out {
  const loser = f.kind === 'field.lost' ? f.data.of : f.kind === 'field.won' ? f.data.over : null, w = loser ? c.s.slices.rivals.powers[loser] : undefined, me = powerOf(c, who), out = nothing(c);
  if (!w?.head || !me || me.id === w.id || me.under === w.id || w.under === me.id || who === c.s.slices.court.leader || wedTo(c, who, w.head)) return out;
  for (const p of pacts(c)) if (p.by === w.head && p.with === who && isPeace(c, p) && goods(p.act).length > 0 && (madeBy(c, p)?.at ?? f.at) < f.at) out.dues.push(ends(c, p.vow, 'released', [f.id], who));
  return out;
}
const wedTo = (c: C, a: PersonId, b: PersonId): boolean => {
  const { people } = c.s.slices.court, house = (x: PersonId): PersonId[] => [x, ...(people[x]?.kin ?? []).filter((k) => k.as !== 'spouse' && people[k.who]?.dead === null).map((k) => k.who)], theirs = new Set(house(b));
  return house(a).some((x) => (people[x]?.kin ?? []).some((k) => k.as === 'spouse' && theirs.has(k.who) && people[k.who]?.dead === null));
};
