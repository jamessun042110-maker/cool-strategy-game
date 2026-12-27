/** Six customs of who follows a ruler. Each people has one, and each splits in a way of its own. */
import type { FactId, Int, LineKey, PersonId, Power } from '@holds/contracts';
import { captains, children, chosen, council, house, isFree, isGrown, nephews, partner, realm, siblings } from './house.ts';
import { alive, days } from './words.ts';
import type { C } from '../half.ts';

export interface Follows {
  heir: PersonId | null;
  /** Whoever custom would have, but who is still a child. The heir keeps the seat for them. */
  child: PersonId | null;
  /** Those custom could have named instead, the likeliest first. */
  also: PersonId[];
  /** Those among whom the realm is divided, beside the heir. */
  parts: PersonId[];
  /** The naming it rests on, where the ruler had one. */
  rests: FactId | null;
}
type Rule = (c: C, w: Power, ruler: PersonId, may: (who: PersonId) => boolean) => Partial<Follows>;
const none: Follows = { heir: null, child: null, also: [], parts: [], rests: null };

/** The eldest of them who is grown. If all are children, somebody keeps the seat for the first. */
export function eldest(c: C, w: Power, ruler: PersonId, line: PersonId[], may: (who: PersonId) => boolean): Partial<Follows> {
  // A child who is a prisoner cannot close a gate. Somebody keeps the seat for them too.
  const grown = line.find((x) => isGrown(c, x) && alive(c, x));
  if (grown) return { heir: grown };
  const child = line[0] ?? null, mate = partner(c, ruler);
  if (!child) return {};
  const guards = [...(mate ? [mate] : []), ...siblings(c, ruler), ...council(c, w)].filter((x) => x !== child && may(x) && isGrown(c, x));
  return { heir: guards[0] ?? null, child, also: siblings(c, ruler) };
}
/** Whoever gets the most. Nobody is named on a sum below 1. */
const most = (list: readonly PersonId[], of: (x: PersonId) => Int): PersonId[] => list.map((x, i) => ({ x, i, n: of(x) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n || a.i - b.i).map((x) => x.x);

const RULES = {
  /** The eldest child, or a guardian for a minor. It splits between the guardian and an uncle or aunt. */
  eldest: (c, w, ruler, may) => eldest(c, w, ruler, children(c, ruler).filter(may), may),
  /** The eldest child of a sister. It splits against the ruler's own children. */
  sister: (c, w, ruler, may) => ({ ...eldest(c, w, ruler, nephews(c, ruler).filter(may), may), also: children(c, ruler) }),
  /** Every grown child has a share, the places nearest to them. It splits everywhere. */
  division: (c, w, ruler, may) => {
    const line = children(c, ruler).filter(may), grown = line.filter((x) => isGrown(c, x));
    return { ...eldest(c, w, ruler, line, may), parts: grown.slice(1, 4) };
  },
  /** Every captain answers for their men. It splits between two of them. */
  muster: (c, w, ruler, may) => {
    const lead = captains(c, w), list = most([...new Set([...children(c, ruler), ...siblings(c, ruler), ...lead.map((x) => x.who)])].filter((x) => may(x) && isGrown(c, x)),
      (x) => lead.reduce((n, b) => n + b.men * (b.who === x ? 4 : c.ask.mind.contact(b.who, x, c.s)), 0));
    return { heir: list[0] ?? null, also: list.slice(1, 3) };
  },
  /** Whoever keeps the nearest shrine names whom they like, and thinks of what they owe. It splits when the priest has been bought. */
  shrine: (c, w, ruler, may) => {
    const at = Object.values(c.s.slices.land.places).filter((p) => p.kind === 'shrine' && p.holder).map((p) => ({ p, n: days(c, w.seat, p.id) })).sort((a, b) => a.n - b.n || (a.p.id < b.p.id ? -1 : 1))[0]?.p;
    const priest = at?.holder;
    if (!priest) return {};
    const owes = (x: PersonId): Int => (c.s.slices.mind.stances[priest] ?? []).find((s) => s.about === x)?.owes.reduce((n, d) => Math.max(n, d.size), 0) ?? 0;
    const line = [...children(c, ruler), ...siblings(c, ruler), ...nephews(c, ruler)].filter((x) => x !== priest && isGrown(c, x)), list = most(line.filter(may), (x) => 9 + c.ask.mind.contact(priest, x, c.s) + 4 * owes(x));
    return { heir: list[0] ?? null, also: line.filter((x) => x !== list[0]) };
  },
  /** Whom the ruler named, if two who heard it live. It splits when nobody was named. */
  word: (c, w, ruler, may) => {
    const said = chosen(c, w, ruler);
    return said && may(said.who) ? { ...eldest(c, w, ruler, [said.who], may), also: children(c, ruler).slice(0, 1), rests: said.fact } : {};
  },
} as const satisfies Record<string, Rule>;
export type Custom = keyof typeof RULES;
export const CUSTOMS = Object.keys(RULES) as Custom[];
export const keyOf = (x: Custom): LineKey => `custom.follows-${x}.plain`;
/** A power nobody dealt a custom goes by the eldest child. */
export const customOf = (w: Pick<Power, 'custom'>): Custom => CUSTOMS.find((x) => keyOf(x) === w.custom) ?? 'eldest';

/** Whom a seat falls to when custom is silent. */
export const anybody = (c: C, w: Power, ruler: PersonId): PersonId[] => [...house(c, ruler), ...council(c, w), ...captains(c, w).map((x) => x.who), ...realm(c, w).flatMap((p) => p.holder ?? [])];
/** Who follows this ruler today. Where custom finds nobody, it is the nearest of the house, then the council, then whoever leads the most men, then any holder. `may` leaves out who cannot be named. */
export function follows(c: C, w: Power, ruler: PersonId, may: (who: PersonId) => boolean = () => true): Follows {
  const can = (x: PersonId): boolean => x !== ruler && isFree(c, x) && may(x), found: Follows = { ...none, ...RULES[customOf(w)](c, w, ruler, can) };
  const near = house(c, ruler), heir = found.heir ?? anybody(c, w, ruler).find((x) => x !== found.child && can(x) && isGrown(c, x)) ?? null, said = chosen(c, w, ruler)?.who;
  // Whoever was named without custom giving the ruler the right to it has a claim and nothing more.
  const also = [...new Set([...found.also, ...(said ? [said] : []), ...near])].filter((x) => x !== heir && x !== ruler && x !== found.child && alive(c, x) && isGrown(c, x));
  return { ...found, heir, also, parts: found.parts.filter((x) => x !== heir) };
}
/** Everybody who could have been named after this ruler. */
export const could = (c: C, w: Power, ruler: PersonId): PersonId[] => { const f = follows(c, w, ruler); return [...new Set([f.heir, f.child, ...f.parts, ...f.also].flatMap((x) => (x && isGrown(c, x) ? [x] : [])))]; };
