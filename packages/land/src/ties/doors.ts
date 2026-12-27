import type { Int, PersonId, Place, PlaceId, PowerId, Road, State } from '@holds/contracts';
import { YEAR } from '../calendar.ts';
import { daysBetween, FAR, ways } from '../ways.ts';
import { recent, years, type Asking } from './asking.ts';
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

/** Whoever has taken in a place that left its ruler, as far as the knower has heard. */
function hasTakenIn(x: Asking, power: PowerId): boolean {
  const since = years(x, x.n.doorYears), { kept } = x.s.slices.land;
  for (const f of recent(x.s, power, since, 'place.left', 'place.joined')) if (f.data.to === power && f.data.from !== power && x.knows(f)) return true;
  for (const id in kept) for (const k of kept[id as PlaceId]!) {
    const f = x.s.facts[k];
    if (f && f.at >= since && (f.kind === 'place.left' || f.kind === 'place.joined') && f.data.to === power && x.knows(f)) return true;
  }
  return false;
}
/** Whoever has let it be known that they would: by an offer or a promise to this person or to somebody they watch, or by a cause that covers them. */
function wouldTake(x: Asking, head: PersonId, eyes: PersonId[]): boolean {
  const about = (ref: string | null | undefined): boolean => ref === x.at.id || ref === x.person?.people;
  if (recent(x.s, head, years(x, 2), 'asked', 'vow.made').some((f) => {
    const a = f.act;
    if (!a || a.by !== head || !(a.verb === 'offer' || a.verb === 'promise' || a.verb === 'swear')) return false;
    return a.to.some((p) => p === x.who || eyes.includes(p)) && x.knows(f);
  })) return true;
  return recent(x.s, head, years(x, 2), 'war.called', 'named').some((f) => f.by === head && (about(f.act?.about) || about(f.act?.say?.about)) && x.knows(f));
}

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
  const mine = x.head;
  for (const id in powers) {
    const power = powers[id as PowerId]!, head = power.head;
    if (power.id === x.to || !head || people[head]?.dead !== null) continue;
    let days = closest.get(power.id);
    if (days === undefined) {
      const band = stands({ ...x, to: power.id }).reduce((least, b) => Math.min(least, daysBetween(w, b.at, x.at.id)), FAR);
      if (band > x.n.doorDays) continue;
      days = band;
    }
    if (!hasTakenIn(x, power.id) && !wouldTake(x, head, eyes)) continue;
    const treaty = mine !== null && Object.values(vows).some((v) => v.kind === 'treaty' && v.state === 'open' && ((v.by === head && v.to.includes(mine)) || (v.by === mine && v.to.includes(head))));
    if (treaty) continue;
    const hurt = (x.s.slices.mind.stances[x.who] ?? []).some((o) => o.about === head && o.injuries.some((i) => !i.repairedBy));
    if (!hurt) got.push({ id: power.id, days });
  }
  got.sort((a, b) => a.days - b.days || (a.id < b.id ? -1 : 1));
  const households = alone.reduce((sum, p) => sum + p.households, 0);
  // Enough neighbours who stand alone can stand together.
  if (alone.length >= x.n.neighboursGone && households >= x.n.neighboursHouseholds) got.push({ id: `w:own:${x.at.id}`, days: FAR });
  return got.map((d) => d.id);
}
