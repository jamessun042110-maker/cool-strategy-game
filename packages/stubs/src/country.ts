import type { Casting, Make, PersonId, PlaceId, PowerId } from '@holds/contracts';
import { landOf, type Country } from './land.ts';

/** Made up from syllables, so that a country of any size has names nobody confuses. */
const FIRST = ['ash', 'bar', 'cor', 'dun', 'elm', 'fen', 'gar', 'hol'], LAST = ['wick', 'ford', 'stead', 'mere', 'gate', 'low'];

/**
 * A big country of stand-ins, to measure the clock: places on a grid, each with roads to its neighbours, a power for every five of them, and as many
 * people as asked for. The leader holds the first place, as in the small one. Nothing in it is meant to be played.
 */
export function countryOf(places: number, people: number): Country {
  const wide = Math.ceil(Math.sqrt(places)), heads: Record<PlaceId, PersonId> = {}, others: Casting[] = [];
  const name = (i: number): string => (i === 0 ? 'two-ovens' : `${FIRST[i % FIRST.length]}-${LAST[Math.floor(i / FIRST.length) % LAST.length]}${i >= 48 ? `-${Math.floor(i / 48)}` : ''}`);
  const power = (i: number): PowerId => (i < 5 ? 'w:you' : `w:${name(i - (i % 5))}`), roads: Country['roads'] = [];
  const list = Array.from({ length: places }, (_, i): Country['places'][number] => {
    const x = i % wide, y = Math.floor(i / wide);
    if (x + 1 < wide && i + 1 < places) roads.push([i, i + 1, 'road', 1]);
    if (i + wide < places) roads.push([i, i + wide, 'track', 2]);
    if (i % 5 === 0) heads[`l:${name(i)}`] = i === 0 ? 'p:you' : `p:head-${name(i)}`;
    return [name(i), 60 + x * 120, 60 + y * 120, i % 5 === 1 ? 'fort' : 'town', 120 + ((i * 97) % 400), i % 5 === 4 ? null : power(i)];
  });
  for (let n = 0; others.length + places < people; n++) {
    const i = n % places, at: PlaceId = `l:${name(i)}`, seat = i % 5 === 0;
    const as = seat && n < places ? 'captain' : seat && n < places * 3 ? 'council' : 'household';
    others.push({ id: `p:${as}-${n}-${name(i)}`, as, at, people: 'n:river', ...(as === 'household' ? {} : { of: power(i) }) });
  }
  return { places: list, roads, heads, others };
}
export const bigLand = (places: number, people: number): Make<'land'> => landOf(countryOf(places, people));
