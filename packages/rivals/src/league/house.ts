/** Whom a ruler leaves behind: the house by age, the council, the captains, and who of them holds whose word. */
import type { Fact, FactId, Int, Kin, PersonId, Place, PlaceId, Power, PowerId } from '@holds/contracts';
import { DAYS as BOUNDS, walksBounds } from '../../usages/walks-bounds.ts';
import { byId, DAY, YEAR, type C } from '../half.ts';
import { alive, days, lately, powerOf } from './words.ts';

/** From this age on somebody can rule without a guardian. */
export const GROWN = 16;
const people = (c: C) => c.s.slices.court.people;
export const age = (c: C, who: PersonId): Int => Math.floor((c.s.slices.time.now - (people(c)[who]?.born ?? 0)) / YEAR);
export const isGrown = (c: C, who: PersonId): boolean => age(c, who) >= GROWN;
/** Each one once, those who live and are free, the eldest first. */
export const byAge = (c: C, list: readonly PersonId[]): PersonId[] =>
  [...new Set(list)].filter((x) => alive(c, x)).sort((a, b) => people(c)[a]!.born - people(c)[b]!.born || (a < b ? -1 : 1));
/** The dead count here: through them somebody is still a grandchild or a sister's child. */
const kin = (c: C, who: PersonId, as: Kin): PersonId[] => (people(c)[who]?.kin ?? []).filter((k) => k.as === as).map((k) => k.who);
export const children = (c: C, who: PersonId): PersonId[] => byAge(c, kin(c, who, 'child'));
/** Also those who only share a parent. */
const siblingsOf = (c: C, who: PersonId): PersonId[] => [...kin(c, who, 'sibling'), ...kin(c, who, 'parent').flatMap((x) => kin(c, x, 'child'))].filter((x) => x !== who);
export const siblings = (c: C, who: PersonId): PersonId[] => byAge(c, siblingsOf(c, who));
export const partner = (c: C, who: PersonId): PersonId | null => byAge(c, kin(c, who, 'spouse'))[0] ?? null;
/** The children of sisters, or, where there are none, of brothers. */
export function nephews(c: C, who: PersonId): PersonId[] {
  const of = (sex: 'f' | 'm'): PersonId[] => byAge(c, siblingsOf(c, who).filter((x) => people(c)[x]?.sex === sex).flatMap((x) => kin(c, x, 'child')));
  const hers = of('f');
  return hers.length > 0 ? hers : of('m');
}
/** Everybody of the blood, the nearest first, and the partner last. */
export const house = (c: C, who: PersonId): PersonId[] => {
  const mate = partner(c, who);
  return [...new Set([...children(c, who), ...byAge(c, kin(c, who, 'child').flatMap((x) => kin(c, x, 'child'))), ...byAge(c, kin(c, who, 'foster').filter((x) => people(c)[x]!.born > people(c)[who]!.born)), ...siblings(c, who), ...nephews(c, who), ...(mate ? [mate] : [])])];
};

/** The player's council are those who sit at the table. */
export const council = (c: C, w: Power): PersonId[] => byAge(c, w.head === c.s.slices.court.leader || w.council.length === 0 && w.id === 'w:you' ? c.s.slices.court.seats.flatMap((x) => x ?? []) : w.council);
/** Whoever leads men for this power, and how many, the most first. */
export function captains(c: C, w: Power): { who: PersonId; men: Int }[] {
  const men = new Map<PersonId, Int>();
  for (const b of Object.values(c.s.slices.war.bands)) if (b.of === w.id && alive(c, b.captain)) men.set(b.captain, (men.get(b.captain) ?? 0) + b.men);
  return [...men].map(([who, n]) => ({ who, men: n })).sort((a, b) => b.men - a.men || (a.who < b.who ? -1 : 1));
}
export const realm = (c: C, w: Pick<Power, 'id'>): Place[] => Object.values(c.s.slices.land.places).filter((p) => p.answersTo === w.id).sort(byId);

/** Whom the ruler has named before others, as long as two who heard it live. The newest naming counts. */
export function chosen(c: C, w: Power, ruler: PersonId): { who: PersonId; fact: FactId } | null {
  for (const f of lately(c, w.id, 0)) {
    if (f.kind !== 'named' || f.by !== ruler || f.act?.about !== w.id) continue;
    const who = f.who.find((x) => x !== ruler);
    return who && alive(c, who) && f.seenBy.filter((x) => x !== ruler && x !== who && alive(c, x)).length >= 2 ? { who, fact: f.id } : null;
  }
  return null;
}
/** Those outside the house to whom two holders of this power have sworn or been sworn something that still stands. */
export function trusted(c: C, w: Power): PersonId[] {
  const holders = new Set(realm(c, w).flatMap((p) => p.holder ?? [])), with_ = new Map<PersonId, Set<PersonId>>();
  for (const v of Object.values(c.s.slices.court.vows)) {
    if (v.state !== 'open' || (v.kind !== 'oath' && v.kind !== 'promise')) continue;
    for (const [a, others] of [[v.by, v.to], ...v.to.map((x) => [x, [v.by]] as const)] as const) if (holders.has(a)) for (const x of others) if (x !== a) with_.set(x, (with_.get(x) ?? new Set()).add(a));
  }
  return byAge(c, [...with_].filter(([, by]) => by.size >= 2).map(([x]) => x));
}
/** Shares of a realm: whoever follows keeps the seat, each of the others takes the place furthest from every seat so far, and every place goes with the nearest. */
export function shares(c: C, w: Power, others: readonly PersonId[]): { who: PersonId; places: PlaceId[] }[] {
  const all = realm(c, w).map((p) => p.id), seats: PlaceId[] = [w.seat], out: { who: PersonId; places: PlaceId[] }[] = [];
  const near = (p: PlaceId): Int => seats.reduce((n, s) => Math.min(n, days(c, s, p)), 999);
  for (const who of others) {
    const home = people(c)[who]!.home, free = all.filter((p) => !seats.includes(p));
    const seat = free.includes(home) ? home : free.map((p) => ({ p, n: near(p) })).sort((a, b) => b.n - a.n || (a.p < b.p ? -1 : 1))[0]?.p;
    if (!seat) break;
    seats.push(seat);
    out.push({ who, places: [seat] });
  }
  for (const p of all) {
    if (seats.includes(p)) continue;
    const at = seats.map((s, i) => ({ i, n: days(c, s, p) })).sort((a, b) => a.n - b.n || a.i - b.i)[0]!.i;
    if (at > 0) out[at - 1]!.places.push(p);
  }
  return out;
}
/** A custom of the people at the seat, or of the whole country. */
export function has(c: C, w: Pick<Power, 'seat'>, id: string): boolean {
  const { places, usages } = c.s.slices.land, own = places[w.seat]?.people;
  return usages.some((u) => u.id === id && (u.people === null || u.people === own));
}
/** When the one who rules now was named, as long as anybody remembers. */
export function lastNamed(c: C, w: Pick<Power, 'id'>): Extract<Fact, { kind: 'ruler.named' }> | null {
  for (const f of lately(c, w.id, 0)) if (f.kind === 'ruler.named' && f.data.of === w.id) return f;
  return null;
}
/** Among some peoples a place is free if the new ruler has not come to it within a year. */
export function unwalked(c: C, w: Power): PlaceId[] {
  const last = lastNamed(c, w);
  // After some years nobody remembers any more where they have been.
  if (!last || !w.head || last.at > c.s.slices.time.now - BOUNDS * DAY || last.at < c.s.slices.time.now - 2 * YEAR || !has(c, w, 'walks-bounds')) return [];
  return unseen(c, w, last);
}
/** The places of the ruler's own people to which they have not come since they were named. */
export const unseen = (c: C, w: Power, last: Fact): PlaceId[] =>
  walksBounds(realm(c, w).filter((p) => p.people === c.s.slices.land.places[w.seat]?.people), w.head!, last.at, last.where ?? w.seat, lately(c, w.head!, last.at));
/** Nobody rules two powers. Whoever has land of their own can only claim another, and whoever has none leaves an empty title behind. */
export const isFree = (c: C, who: PersonId): boolean => { const own = powerOf(c, who); return alive(c, who) && (own === null || (who !== c.s.slices.court.leader && realm(c, own).length === 0)); };

/** A seat that somebody keeps for a child: for whom, whose child, who keeps it, and the fact in which that was said. It stands on the calendar until they are grown. */
export interface Ward { of: PowerId; child: PersonId; after: PersonId; guard: PersonId; fact: FactId }
export const wardOf = (c: C, w: Power, guard: PersonId | null = w.head): Ward | null => waits<Ward>(c, 'heir.grown').find((x) => x.of === w.id && x.guard === guard && people(c)[x.child]?.dead === null) ?? null;
/** What this half has put on the calendar under a name. */
export const waits = <T>(c: C, what: string): T[] => c.s.slices.time.queue.flatMap((q) => ('due' in q.what && q.what.due.what === what ? [q.what.due.data as unknown as T] : []));
/** A people on the move: it had no place when the game began, and nobody has taken one from it. */
export const wanders = (c: C, w: Pick<Power, 'id'>): boolean => waits<{ of: PowerId; wanders?: boolean }>(c, 'heir.year').some((x) => x.of === w.id && x.wanders === true);
