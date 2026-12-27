import type { FactOf, Int, PersonId, Place, PlaceId, Power, PowerId, Road, State, Vow } from '@holds/contracts';
import { YEAR } from '../calendar.ts';
import { keeps, peopleOf } from '../../usages/common.ts';
import { owingShuts, saltPasses } from '../../usages/door.ts';
import { daysBetween, FAR, ways } from '../ways.ts';
import { recent, stormed, years, type Asking } from './asking.ts';
import { stands } from './force.ts';

const six = new WeakMap<readonly Road[], Map<PlaceId, { id: PlaceId; days: Int }[]>>();
/** The nearest six, which only change when the roads do. */
function nearest(s: Readonly<State>, at: PlaceId): { id: PlaceId; days: Int }[] {
  const { roads } = s.slices.land;
  let known = six.get(roads);
  if (!known) six.set(roads, (known = new Map()));
  let near = known.get(at);
  if (!near) {
    const w = ways(s.slices.land), row = w.days[w.at[at]!]!;
    near = w.ids.map((id, i) => ({ id, days: row[i]! })).filter((p) => p.id !== at && p.days < FAR).sort((a, b) => a.days - b.days || (a.id < b.id ? -1 : 1)).slice(0, 6);
    known.set(at, near);
  }
  return near;
}
/** A place looks at the nearest two within some days, and at the largest of the nearest six, whichever that is now. */
export function watches(s: Readonly<State>, at: PlaceId, within: Int): PlaceId[] {
  const { places } = s.slices.land, near = nearest(s, at), got = near.slice(0, 2).filter((p) => p.days <= within).map((p) => p.id);
  const largest = near.reduce<PlaceId | null>((best, p) => (best && places[best]!.households >= places[p.id]!.households ? best : p.id), null);
  if (largest && !got.includes(largest)) got.push(largest);
  return got;
}

/** Whoever has taken in a place that left its ruler of itself, as far as the knower has heard. */
function hasTakenIn(x: Asking, power: PowerId): boolean {
  const since = years(x, x.n.doorYears), { kept } = x.s.slices.land;
  const won = (f: FactOf<'place.left' | 'place.joined'>): boolean => f.data.to === power && f.data.from !== null && f.data.from !== power && !stormed(x.s, f) && x.knows(f);
  if (recent(x.s, power, since, 'place.left', 'place.joined').some(won)) return true;
  for (const id in kept) for (const k of kept[id as PlaceId]!) {
    const f = x.s.facts[k];
    if (f && f.at >= since && (f.kind === 'place.left' || f.kind === 'place.joined') && won(f)) return true;
  }
  return false;
}
/** Whoever has let it be known that they would: by an offer or a promise to this person or to somebody they watch, or by a cause that covers them. */
function wouldTake(x: Asking, head: PersonId, eyes: PersonId[]): boolean {
  const about = (ref: string | null | undefined): boolean => ref === x.at.id || ref === x.person?.people, since = years(x, 2);
  // An offer may be carried by somebody else. Then it goes back to the head's order.
  const theirs = (f: FactOf<'asked' | 'vow.made'>): boolean => f.act?.by === head || f.cause.some((c) => { const o = x.s.facts[c]; return o?.kind === 'order.given' && o.by === head; });
  for (const p of new Set([x.who, ...eyes])) if (recent(x.s, p, since, 'asked', 'vow.made').some((f) =>
    (f.act?.verb === 'offer' || f.act?.verb === 'promise' || f.act?.verb === 'swear') && f.act.to.includes(p) && theirs(f) && x.knows(f))) return true;
  return recent(x.s, head, since, 'war.called', 'named').some((f) => f.by === head && (about(f.act?.about) || about(f.act?.say?.about)) && x.knows(f));
}

/** Two heads are bound by an open treaty between them, or if both stand in open treaties with one person about one power, as the members of a league do. */
function bound(vows: Readonly<Record<string, Vow>>, a: PersonId, b: PersonId): boolean {
  const with_ = new Map<PersonId, Set<string>>([[a, new Set()], [b, new Set()]]);
  for (const id in vows) {
    const v = vows[id]!;
    if (v.kind !== 'treaty' || v.state !== 'open') continue;
    if ((v.by === a && v.to.includes(b)) || (v.by === b && v.to.includes(a))) return true;
    if (v.words.about?.startsWith('w:')) for (const [who, of] of with_) if (v.to.includes(who)) of.add(`${v.by} ${v.words.about}`);
  }
  return [...with_.get(a)!].some((x) => with_.get(b)!.has(x));
}
/** The places custom gives to a claimant, where a realm is divided. Null if the claim is for all of them, or if there is none. */
export function givenTo(s: Readonly<State>, claimant: Power): readonly PlaceId[] | null {
  const f = claimant.claims && claimant.head ? recent(s, claimant.head, s.slices.time.now - YEAR, 'claim.made').findLast((x) => x.data.as === claimant.id) : undefined;
  return (f?.data as { places?: PlaceId[] } | undefined)?.places ?? null;
}
/** Somebody claims this power for themselves. Then its places are open to them: those that custom gives them, or all. */
export const claims = (s: Readonly<State>, p: Power, of: PowerId | null, at: PlaceId): boolean => of !== null && p.claims === of && (givenTo(s, p)?.includes(at) ?? true);

/** Who would take this place in if it turned, the nearest first. `x.to` is the ruler it has now. */
export function doors(x: Asking): PowerId[] {
  const { places } = x.s.slices.land, { powers } = x.s.slices.rivals, { vows, people } = x.s.slices.court, w = ways(x.s.slices.land);
  const closest = new Map<PowerId, Int>(), alone: Place[] = [];
  for (const id in places) {
    const p = places[id as PlaceId]!, days = daysBetween(w, x.at.id, p.id);
    if (days > x.n.doorDays || p.id === x.at.id) continue;
    if (p.answersTo && p.answersTo !== x.to) closest.set(p.answersTo, Math.min(days, closest.get(p.answersTo) ?? FAR));
    if (p.answersTo === null && recent(x.s, p.id, x.now - YEAR, 'place.left').some((f) => f.data.from === x.to && x.knows(f))) alone.push(p);
  }
  const eyes = watches(x.s, x.at.id, x.n.doorDays).flatMap((p) => [places[p]!.holder, places[p]!.voice]).filter((p): p is PersonId => p !== null);
  const got: { id: PowerId; days: Int }[] = [];
  const mine = x.head, ours = x.person?.people;
  // The guest was the holder, and the holder's people say what that means.
  const salt = keeps(x.s, peopleOf(x.s, x.at.holder), 'salt-passes'), owing = keeps(x.s, ours, 'owing-shuts');
  for (const id in powers) {
    const power = powers[id as PowerId]!, head = power.head;
    if (power.id === x.to || !head || people[head]?.dead !== null) continue;
    if (owing && owingShuts(x.s, x.at, head)) continue;
    const claimant = claims(x.s, power, x.to, x.at.id) || (salt && saltPasses(x.s, x.at, head));
    let days = closest.get(power.id) ?? (claimant ? daysBetween(w, power.seat, x.at.id) : undefined);
    if (days === undefined) {
      const band = stands({ ...x, to: power.id }).reduce((least, b) => Math.min(least, daysBetween(w, b.at, x.at.id)), FAR);
      if (band > x.n.doorDays) continue;
      days = band;
    }
    if (!claimant && !hasTakenIn(x, power.id) && !wouldTake(x, head, eyes)) continue;
    if (mine !== null && bound(vows, mine, head)) continue;
    const hurt = (x.s.slices.mind.stances[x.who] ?? []).some((o) => o.about === head && o.injuries.some((i) => !i.repairedBy));
    if (!hurt) got.push({ id: power.id, days });
  }
  got.sort((a, b) => a.days - b.days || (a.id < b.id ? -1 : 1));
  const households = alone.reduce((sum, p) => sum + p.households, 0);
  // Enough neighbours who stand alone can stand together.
  if (alone.length >= x.n.neighboursGone && households >= x.n.neighboursHouseholds) got.push({ id: `w:own:${x.at.id}`, days: FAR });
  return got.map((d) => d.id);
}
