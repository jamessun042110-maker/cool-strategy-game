/** Customs about what is held against a ruler. Each gives the facts that weigh for somebody who keeps it, for a year if nothing else is said. */
import type { Fact, FactId, Int, PeopleId, PersonId, Place, PlaceId, PowerId, State } from '@holds/contracts';
import { recent } from '../src/ties/asking.ts';
import { DAY, YEAR } from './common.ts';

type S = Readonly<State>;
type Knows = (f: Fact) => boolean;
const base = (at: PlaceId): PlaceId => at.split('/')[0] as PlaceId;
const theirPlaces = (s: S, people: PeopleId): Place[] => Object.values(s.slices.land.places).filter((p) => p.people === people);

/** A town that opened its gate within three years: whoever quarters strangers there weighs twice. */
export const openGate = (s: S, at: Place): boolean => recent(s, at.id, s.slices.time.now - 3 * YEAR, 'gate.opened', 'yielded').some((f) => f.where !== null && base(f.where) === at.id);

/** Did this ruler, or somebody for them, write five days before that it would come? */
function announced(s: S, head: PersonId | null, holder: PersonId | null, at: PlaceId, when: Int): boolean {
  if (!head || !holder) return false;
  return recent(s, holder, when - 60 * DAY, 'said', 'asked', 'shown').some((f) => f.at <= when - 5 * DAY && (f.by === head || f.act?.by === head) && f.act?.to.includes(holder)
    && (f.act.about === at || f.act.about === 's:grain' || f.act.about === 's:silver' || f.act.about === 's:hands' || f.act.say?.at === at || f.act.claims?.who === at || f.act.claims?.what === at));
}
/** A raid, a levy or a collection without notice weighs in every place of this people. */
export function notice(s: S, people: PeopleId, of: PowerId, head: PersonId | null, knows: Knows): FactId[] {
  const year = s.slices.time.now - YEAR + 1;
  for (const p of theirPlaces(s, people)) for (const f of recent(s, p.id, year, 'raid.done', 'tenth.paid')) {
    if (f.where === null || base(f.where) !== p.id || !knows(f)) continue;
    const theirs = f.kind === 'raid.done' ? f.data.of === of : f.data.to === of && f.act?.say?.aim === 'collect';
    if (theirs && !announced(s, head, p.holder, p.id, f.at)) return [f.id];
  }
  // A levy: men called from one of these places, and nobody had been told.
  if (head) for (const f of recent(s, head, year, 'war.called')) {
    if (f.by !== head || !knows(f)) continue;
    const p = theirPlaces(s, people).find((x) => x.answersTo === of && x.holder !== null && x.holder !== head && f.who.includes(x.holder));
    if (p && !announced(s, head, p.holder, p.id, f.at)) return [f.id];
  }
  return [];
}

/** Heads were counted, and the voice does not forget it. */
export const countSmokes = (s: S, at: Place, of: PowerId): FactId[] => recent(s, at.id, s.slices.time.now - YEAR + 1, 'order.done', 'asked')
  .filter((f) => f.where !== null && base(f.where) === at.id && (f.kind === 'order.done' ? f.data.aim === 'count' : f.act?.verb === 'ask') && (f.act?.say?.about ?? f.act?.about) === 's:hands' && serves(s, f.by, of)).slice(0, 1).map((f) => f.id);
/** Does this person head that power, or do they have a post or a band of it? */
const serves = (s: S, who: PersonId | null, of: PowerId): boolean => who !== null && (s.slices.rivals.powers[of]?.head === who
  || Object.values(s.slices.court.posts).some((j) => j.who === who && j.of === of) || Object.values(s.slices.war.bands).some((b) => b.captain === who && b.of === of));

/** Nobody touches a place in its forty days of mourning. Whoever does has hurt everybody who looks at that place. */
export const MOURNING = 40;
export function fortyDays(s: S, places: readonly PlaceId[], of: PowerId, knows: Knows): FactId[] {
  const now = s.slices.time.now, year = now - YEAR + 1;
  for (const at of places) {
    // Whoever died there and held it: the seat was empty from that day, or somebody else has it since.
    const deaths = recent(s, at, year - MOURNING * DAY, 'person.died').filter((f) => f.where !== null && base(f.where) === at && f.who.some((x) => (s.slices.land.kept[at] ?? []).includes(f.id) && x !== s.slices.land.places[at]!.voice));
    for (const d of deaths) for (const f of recent(s, at, d.at, 'siege.set', 'raid.done', 'gate.opened', 'tenth.paid', 'post.given', 'post.taken')) {
      if (f.at > d.at + MOURNING * DAY || f.where === null || base(f.where) !== at || !knows(f)) continue;
      const by = f.kind === 'tenth.paid' ? f.act?.say?.aim === 'collect' && f.data.to === of
        : f.kind === 'raid.done' || f.kind === 'siege.set' ? f.data?.of === of : serves(s, f.by, of);
      if (by && f.at >= year) return [f.id];
    }
  }
  return [];
}

/** A band at one of their camps, and nobody had asked. It weighs at all their camps. */
export function askedWater(s: S, people: PeopleId, of: PowerId, knows: Knows): FactId[] {
  const year = s.slices.time.now - YEAR + 1;
  for (const p of theirPlaces(s, people)) if (p.kind === 'camp') for (const f of recent(s, p.id, year, 'band.arrived')) {
    if (f.data.of !== of || f.where === null || base(f.where) !== p.id || !knows(f)) continue;
    const asked = p.holder !== null && recent(s, p.holder, f.at - 60 * DAY, 'asked').some((a) => a.at <= f.at && a.act?.verb === 'ask' && a.act.to.includes(p.holder!) && serves(s, a.act.by, of));
    if (!asked) return [f.id];
  }
  return [];
}

/** Was a band of theirs in the place when they came? */
export const withIron = (s: S, at: PlaceId, of: PowerId, when: Int): boolean => {
  const inside = new Set<string>();
  for (const f of recent(s, at, when - 3 * YEAR, 'band.arrived', 'band.left').reverse()) {
    if (f.at > when || f.data.of !== of || f.where === null || base(f.where) !== at) continue;
    if (f.kind === 'band.arrived') inside.add(f.data.band); else inside.delete(f.data.band);
  }
  return inside.size > 0;
};
/** Iron stays outside: whoever comes in while their own men stand in the place is held to it for a season. */
export function ironOutside(s: S, at: Place, of: PowerId, head: PersonId | null): FactId[] {
  if (!head) return [];
  return recent(s, at.id, s.slices.time.now - 90 * DAY, 'came', 'waited').filter((f) => f.by === head && f.where !== null && base(f.where) === at.id && withIron(s, at.id, of, f.at)).slice(0, 1).map((f) => f.id);
}
