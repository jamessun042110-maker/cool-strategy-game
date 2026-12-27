/** A state to test with: the country of a seed, its people and powers, and nothing else. No kernel is needed. */
import type { Casting, Ctx, Fact, FactId, Int, Json, Kin, Kit, NewFact, Outcome, Person, PersonId, Place, PlaceId, Ref, Services, State, View } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { people, region } from '../src/region/make.ts';
import { diceOf } from './dice.ts';

const YEAR = 518400;
const knobs = new Map(content.knobs.map((k) => [k.id, k.value]));
/** The numbers of tuning/, with some of them changed for an experiment. */
export const tuneWith = (changed: Record<string, Int> = {}): Kit['tune'] => (id) => {
  const value = changed[id] ?? knobs.get(id);
  if (value === undefined) throw new Error(`There is no knob "${id}" in tuning/.`);
  return value;
};

export function emptyState(seed: Int): State {
  return {
    v: 1, seed, facts: {}, about: {}, ext: {},
    slices: {
      time: { now: 0, seq: 0, gear: 'watch', nightsAwake: 0, evening: 0, bodies: {}, queue: [] },
      court: { leader: 'p:you', people: {}, posts: {}, seats: [null, null, null, null, null, null, null], doorkeeper: null, heard: {}, vows: {}, riders: {} },
      mind: { cards: {}, stances: {}, silences: {}, inner: {}, landed: {}, pairs: {} },
      land: { places: {}, roads: [], usages: [], rounds: {}, kept: {}, sky: [] },
      rivals: { powers: {}, beliefs: {}, plans: {} },
      war: { bands: {}, field: null, sieges: [], calls: [], captives: [], taken: {} },
      affairs: { open: {}, pegs: [], demands: [], held: [], standing: [], meeting: null, waiting: [], spots: {} },
      chronicle: { pictures: [], byNames: [], sewer: 'p:sewer', child: 'p:child', end: null },
      voice: { said: [] },
    },
  };
}

/** What A is to B, if this is what B is to A. An entry of `kin` says what the other one is to this person. */
const other = (as: Kin): Kin => (as === 'child' ? 'parent' : as === 'parent' ? 'child' : as);
export const personOf = (c: Casting, i: Int): Person => ({
  id: c.id, name: `name.${c.id.slice(2)}`, sex: i % 2 === 0 ? 'f' : 'm', people: c.people, born: -(25 + ((i * 13) % 35)) * YEAR, dead: null, home: c.at,
  kin: c.kinOf ? [{ who: c.kinOf.who, as: other(c.kinOf.as) }] : [], code: null, skill: {}, honesty: 3, courage: 3,
});

/** The country of this seed with everybody in it, before anything has happened. */
export function countryState(seed: Int): State {
  const s = emptyState(seed), dice = diceOf(seed), c = region(dice, { placeNames: [], peoples: [] }), cast = people(c, c.roll);
  Object.assign(s.slices.land, { places: c.places, roads: c.roads, rounds: Object.fromEntries(c.moving.map((m) => [m.people, m.stops])) });
  cast.forEach((x, i) => { s.slices.court.people[x.id] = personOf(x, i); });
  for (const x of cast) if (x.kinOf) s.slices.court.people[x.kinOf.who]!.kin.push({ who: x.id, as: x.kinOf.as });
  for (const r of c.realms) {
    s.slices.rivals.powers[r.id] = { id: r.id, name: `power.${r.id.slice(2)}`, head: c.places[r.seat]!.holder, seat: r.seat, council: [], heir: null, under: r.under, custom: 'custom.eldest' };
  }
  return s;
}

/** Stores a fact the way the kernel does, and lists it under every place, person and power it names. */
export function store(s: State, f: NewFact): FactId {
  const id: FactId = `f:${s.slices.time.seq++}`;
  s.facts[id] = { ...f, id, cause: f.cause.filter((c): c is FactId => typeof c === 'string') } as Fact;
  const named = new Set<Ref>([...f.who, ...(f.by ? [f.by] : []), ...(f.where ? [f.where] : [])]);
  for (const v of Object.values((f.data ?? {}) as Record<string, Json>)) if (typeof v === 'string' && /^[lpw]:/.test(v)) named.add(v as Ref);
  for (const ref of named) (s.about[ref] ??= []).push(id);
  return id;
}
/** Somebody hears of a fact. */
export function tell(s: State, who: PersonId, fact: FactId, how: 'saw' | 'told' | 'guessed' = 'told'): void {
  (s.slices.court.heard[who] ??= []).push({ fact, as: s.facts[fact]!.data, from: null, at: s.slices.time.now, how });
}

/** One of the other systems, which answers only what a test gives it. */
const only = <T extends object>(name: string, own: Partial<T> = {}): T =>
  new Proxy(own, { get: (has, key) => has[key as keyof T] ?? (() => { throw new Error(`Nobody answers for ${name}.${String(key)} in this test.`); }) }) as T;
/** Court as it is meant: it knows what somebody has heard. Everything else throws until a test brings its own. */
export function kitWith(own: Partial<Services> = {}, changed: Record<string, Int> = {}): Kit {
  const court = only<Services['court']>('court', {
    knows: (who, fact, s) => [...(s.slices.court.heard[who] ?? [])].reverse().find((h) => h.fact === fact) ?? null,
    under: (roof, s) => Object.values(s.slices.court.people).filter((p) => p.home === roof).map((p) => p.id),
    post: (who, s) => Object.values(s.slices.court.posts).filter((p) => p.who === who),
  });
  const ask: Services = { court, mind: only('mind'), war: only('war'), voice: only('voice'), land: only('land'), ...own };
  return { ask, content, tune: tuneWith(changed) };
}
export const ctxOf = (s: State, kit: Kit): Ctx<'land'> =>
  ({ s, mine: s.slices.land, ask: kit.ask, dice: diceOf(s.seed), content: kit.content, tune: kit.tune, view: () => { throw new Error('No view in this test.'); } });

export const placeOf = (s: State, id: PlaceId): Place => s.slices.land.places[id]!;
export type { Outcome, View };
