/** One question: what ties `who` to a power, as `knower` has heard it. Everything here looks facts up by the place, person or power they name. */
import type { Fact, FactId, FactKind, FactOf, Int, Kit, Minute, Person, PersonId, Place, Power, PowerId, Ref, State } from '@holds/contracts';
import { DAY, YEAR } from '../calendar.ts';
import { ground, numbers } from '../numbers.ts';
import { homeOf } from '../travel.ts';

const NAMES = [
  'forceFirmDays', 'forceThinDays', 'housesPerMan', 'endingDays', 'safeFirmMonths', 'safeThinMonths', 'raidersDays', 'cameWithinDays',
  'wayFirmDays', 'wayThinDays', 'marketHouseholds', 'payHands', 'housesPerSilver', 'sacksPerSilver', 'spoilsFirmMonths', 'oathYears', 'owedYears',
  'fosterEveningDays', 'officeFirmYears', 'officeThinYears', 'deedYears', 'deedSilver', 'deedOdds', 'doorDays', 'doorYears', 'oldLordYears',
  'neighboursGone', 'neighboursHouseholds', 'commonNewsDays', 'injuriesMost', 'quarteredDays', 'joinedDays', 'wrongYears',
] as const;
export type TieNumbers = Readonly<Record<(typeof NAMES)[number], Int>>;
export const tieNumbers = (kit: Kit): TieNumbers => numbers(NAMES, ground(kit));

export interface Asking {
  s: Readonly<State>;
  n: TieNumbers;
  now: Minute;
  who: PersonId;
  person: Person | undefined;
  /** Where they run things or speak, otherwise their home. */
  at: Place;
  to: PowerId;
  power: Power | undefined;
  head: PersonId | null;
  knows(f: { id: FactId; kind: FactKind; at: Minute; by: PersonId | null; who: PersonId[]; seenBy: PersonId[] }): boolean;
}

/** What everybody has heard after a while, even if it has dropped out of their list of the newest sixty. */
const COMMON: ReadonlySet<FactKind> = new Set<FactKind>([
  'place.left', 'place.joined', 'place.burned', 'person.died', 'person.taken', 'person.married', 'field.won', 'field.lost', 'raid.done', 'band.left',
  'war.over', 'ruler.named', 'league.made', 'league.ended', 'vow.broken', 'post.taken',
]);

export function placeOf(s: Readonly<State>, who: PersonId): Place | null {
  const { places } = s.slices.land, home = places[homeOf(s, who) ?? 'l:nowhere'];
  if (home?.holder === who) return home;
  let speaks: Place | null = null;
  for (const id in places) {
    const p = places[id as Place['id']]!;
    if (p.holder === who) return p;
    if (p.voice === who) speaks = p;
  }
  return speaks ?? home ?? null;
}

export function asking(kit: Kit, n: TieNumbers, who: PersonId, to: PowerId, s: Readonly<State>, knower: PersonId): Asking | null {
  const at = placeOf(s, who);
  if (!at) return null;
  const now = s.slices.time.now, power = s.slices.rivals.powers[to];
  return {
    s, n, now, who, at, to, power, head: power?.head ?? null, person: s.slices.court.people[who],
    knows(f) {
      if (f.by === knower || f.who.includes(knower) || f.seenBy.includes(knower)) return true;
      if (f.at < now - n.commonNewsDays * DAY && COMMON.has(f.kind)) return true;
      const heard = kit.ask.court.knows(knower, f.id, s);
      return heard !== null && heard.how !== 'guessed';
    },
  };
}

/** The facts of some kinds that name something, the newest first, back to a minute. */
export function recent<K extends FactKind>(s: Readonly<State>, ref: Ref | null | undefined, since: Minute, ...kinds: K[]): FactOf<K>[] {
  const got: FactOf<K>[] = [], list = ref ? s.about[ref] ?? [] : [];
  for (let i = list.length - 1; i >= 0; i--) {
    const f = s.facts[list[i]!];
    if (!f) continue;
    if (f.at < since) break;
    if ((kinds as FactKind[]).includes(f.kind)) got.push(f as FactOf<K>);
  }
  return got;
}
export const years = (x: Asking, n: Int): Minute => x.now - n * YEAR;
export const months = (x: Asking, n: Int): Minute => x.now - n * 30 * DAY;
/** The gate was opened to armed men. Whoever has a place from that has won nobody over. */
export const stormed = (s: Readonly<State>, f: Fact): boolean => f.cause.some((c) => s.facts[c]?.kind === 'gate.opened');
/** Worth in silver: what one silver for every eight households buys is the least that counts. On the grassland it is a sheep for every ten tents. */
export const leastSilver = (x: Asking): Int => Math.ceil(x.at.households / x.n.housesPerSilver);
/** Given for their people or their shrine, and not into their hands. It is talked about, and nobody lives on it. */
export const forAll = (f: { act: { about: Ref | null } | null }): boolean => !!f.act?.about && (f.act.about.startsWith('n:') || f.act.about.includes('/'));
export const isHeadOfOther = (s: Readonly<State>, who: PersonId, not: PowerId | null): PowerId | null => {
  for (const id in s.slices.rivals.powers) if (id !== not && s.slices.rivals.powers[id as PowerId]!.head === who) return id as PowerId;
  return null;
};
/** Somebody is alive as far as this person knows. */
export function lives(x: Asking, who: PersonId): boolean {
  const p = x.s.slices.court.people[who];
  if (!p) return false;
  if (p.dead === null) return true;
  return !recent(x.s, who, p.dead - DAY, 'person.died').some((f) => x.knows(f)) && p.dead > x.now - x.n.commonNewsDays * DAY;
}
