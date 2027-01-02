/** What somebody knows of the men under arms: those beside them, others by eye, and their own elsewhere as word of them last came. */
import type { Claim, FactOf, KnownBand, PersonId, PlaceId } from '@holds/contracts';
import { byEye } from './muster.ts';
import { bandsOf, base, type C, leaderOf, placeOf, seatOf, standsAt, under } from './world.ts';

export function bandsFor(who: PersonId, c: C): KnownBand[] {
  const mine = under(who, c.s), at = placeOf(who, c.s), { now } = c.s.slices.time, road = c.s.slices.time.bodies[who]?.at;
  const beside = (b: C['mine']['bands'][`b:${string}`]): boolean => (at !== null ? standsAt(b) === at : typeof b.at !== 'string' && road !== undefined && typeof road !== 'string' && base(b.at.road[1]) === base(road.road[1]));
  const me = who === leaderOf(c.s);
  // Nobody knows who has been called out in a place far away before word of it has come.
  return bandsOf(c, (b) => (b.of === mine && (!me || beside(b) || b.from === null || lastWord(b.id, who, c) !== null)) || (at !== null && standsAt(b) === at)).map((b): KnownBand => {
    const word = me && !beside(b) ? lastWord(b.id, who, c) : null, unseen = me && !word && !beside(b), goes = word?.kind === 'band.left' ? goal(word, c) : null;
    const claim = <T>(value: T, how: Claim<T>['how'], asOf = word?.at ?? now): Claim<T> => ({ value, saidBy: null, asOf, how });
    return {
      id: b.id, whose: b.of,
      men: unseen ? claim(byEye(b.men).value, 'guessed') : b.of === mine ? claim(word?.data.men ?? b.men, word ? 'told' : 'counted') : claim(byEye(b.men).value, byEye(b.men).how),
      at: unseen ? claim(seatOf(b.of, c.s) ?? base('l:'), 'guessed') : word?.where ? (goes ? claim(goes, 'guessed') : claim(base(word.where), 'told')) : claim(typeof b.at === 'string' ? base(b.at) : base(b.at.road[1]), 'told', now),
    };
  });
}
type Word = FactOf<'band.left'> | FactOf<'band.arrived'>;
/** The last thing somebody heard of a band: that it came, or that it went. */
const lastWord = (id: KnownBand['id'], who: PersonId, c: C): Word | null => (c.s.slices.court.heard[who] ?? []).map((h) => c.s.facts[h.fact]).filter((f): f is Word => (f?.kind === 'band.left' || f?.kind === 'band.arrived') && f.data.band === id)
  .reduce<Word | null>((last, f) => (!last || f.at >= last.at ? f : last), null);
/** Where those who left were going. */
const goal = (f: FactOf<'band.left'>, c: C): PlaceId | null => { for (const id of f.cause) { const x = c.s.facts[id]; if (x?.kind === 'set-out') return base(x.data.to); } return null; };
