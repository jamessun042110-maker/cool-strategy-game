/** Customs that change what ties somebody: what an oath is worth by where it was sworn, and how long a post outlives whoever had it. */
import type { FactOf, Int, PersonId, Place, PlaceId, PostId, PowerId, State, Vow } from '@holds/contracts';
import { recent } from '../src/ties/asking.ts';
import { homeOf, townOf } from '../src/travel.ts';
import { DAY, keeps, YEAR } from './common.ts';

const WATER = /\/(bridge|ford|ferry|boat|bank|quay|landing)/;
/**
 * Oaths bind over running water and writing does not. How firmly an oath can hold them at most: as it would, thinly, or not at all. What was sworn before
 * the game began was sworn as it should be.
 */
export function runningWater(s: Readonly<State>, v: Vow, made: FactOf<'vow.made'>): 0 | 1 | 2 {
  if (made.at < 0) return 2;
  if (v.words.venue === 'letter') return 0;
  const at = v.words.at, town = s.slices.land.places[at.split('/')[0] as PlaceId];
  return WATER.test(at) || (v.words.venue === 'road' && town?.gift === 'crossing') ? 2 : 1;
}

export interface Held { who: PersonId; long: Int }
/** A widow keeps the post for a year: posts whose holder has died within 360 days, if somebody grown up of the house is left and nobody else has the post. The years of the dead count. */
export function widowsYear(s: Readonly<State>, at: Place, of: PowerId, given: readonly FactOf<'post.given'>[]): Held[] {
  const { people, posts } = s.slices.court, now = s.slices.time.now, got: Held[] = [], seen = new Set<PostId>();
  // The newest first, so whoever had it last stands for the post.
  for (const f of given) {
    const who = f.who[0], dead = who ? people[who]?.dead : null, post = f.data.post;
    if (seen.has(post)) continue;
    seen.add(post);
    if (!who || dead === null || dead === undefined || dead < now - YEAR || !f.data.faceToFace || homeOf(s, who) !== at.id) continue;
    if (posts[post] && (posts[post].of !== of || (posts[post].who !== null && posts[post].who !== who))) continue;
    if (Object.values(people).some((p) => p.dead === null && townOf(p.home) === at.id && p.born <= now - 16 * YEAR && p.id !== who && people[who]!.kin.some((k) => k.who === p.id))) got.push({ who, long: now - f.at });
  }
  return got;
}

/** A garrison that was there from month 10 to month 12 is no stranger any more, and only half of it is the ruler's. `since` is the minute it came. */
export function winteredMen(s: Readonly<State>, at: Place, since: Int): boolean {
  if (!keeps(s, at.people, 'wintered-men')) return false;
  const now = s.slices.time.now, first = Math.floor(since / YEAR) * YEAR + 9 * 30 * DAY, start = since <= first ? first : first + YEAR;
  return start + 90 * DAY <= now;
}

/** Whose hands last worked on the bridge of a place where a work belongs to whoever mended it: the ruler that person serves. Null where that is no custom, or nobody is known. */
export function mender(s: Readonly<State>, p: Place): PowerId | null {
  if (!p.works.some((w) => w.what === 'bridge' && w.left === 0) || !keeps(s, p.people, 'menders-toll')) return null;
  const last = recent(s, p.id, 0, 'work.done').filter((f) => f.data.what === 'bridge').sort((a, b) => b.at - a.at)[0]?.by, { powers } = s.slices.rivals, { people, posts } = s.slices.court;
  if (!last) return null;
  const served = Object.values(powers).find((w) => w.head === last)?.id ?? Object.values(posts).find((j) => j.who === last)?.of, home = homeOf(s, last);
  return served ?? (home ? s.slices.land.places[home]?.answersTo ?? null : null);
}
/** A finished work that is three years old can be mended by anybody, for a quarter of its hands and no silver. */
export const mendable = (s: Readonly<State>, p: Place, what: string): boolean =>
  keeps(s, p.people, 'menders-toll') && p.works.every((w) => w.what !== what || (w.left === 0 && w.since <= s.slices.time.now - 3 * YEAR));
