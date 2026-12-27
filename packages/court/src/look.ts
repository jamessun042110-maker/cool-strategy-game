/** Small questions about who is where, whose they are, and who is alive. Nothing in here changes anything. */
import type {
  Ctx, Emits, Fact, FactId, Goal, Int, Json, Minute, NewFact, Outcome, Person, PersonId, PlaceId, Post, Power, PowerId, Ref, State,
} from '@holds/contracts';

export type S = Readonly<State>;
export type C = Ctx<'court'>;
export type Made = NewFact<Emits['court']>;
export type Out = Outcome<'court'>;
export const WATCH = 240, DAY = 1440, MONTH = 30 * DAY, YEAR = 360 * DAY;

export const nothing = (c: C): Out => ({ mine: c.mine, facts: [], dues: [], acts: [] });
/** Lays one answer on top of another. The causes that are numbers must already be whole. */
export function add(out: Out, more: Out): Out {
  out.facts.push(...more.facts);
  out.dues.push(...more.dues);
  out.acts.push(...more.acts);
  if (more.told) (out.told ??= []).push(...more.told);
  if (more.carried) (out.carried ??= []).push(...more.carried);
  return out;
}
export const due = (what: string, at: Minute, data: Json = null, act?: Out['acts'][number]): Out['dues'][number] => ({ to: 'court', what, at, data, ...(act ? { act } : {}) });
export const goal = (that: Goal['that'], who: Ref, what: Ref | null = null, n?: Int): Goal => ({ that, who, what, ...(n === undefined ? {} : { n }) });
export const isPerson = (x: unknown): x is PersonId => typeof x === 'string' && x.startsWith('p:');
export const isPlace = (x: unknown): x is PlaceId => typeof x === 'string' && x.startsWith('l:');
export const isFact = (x: unknown): x is FactId => typeof x === 'string' && x.startsWith('f:');
export const some = <T>(x: T | null | undefined): x is T => x !== null && x !== undefined;
/** Never by the language of whoever plays. */
export const byId = (a: { id: string }, b: { id: string }): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
export const within = (at: Minute, length: Int): Int => ((at % length) + length) % length;

/** "l:two-ovens/gate" lies in "l:two-ovens". */
export const base = (at: PlaceId): PlaceId => {
  const cut = at.indexOf('/');
  return cut < 0 ? at : (at.slice(0, cut) as PlaceId);
};
export const now = (s: S): Minute => s.slices.time.now;
export const personOf = (who: PersonId | null | undefined, s: S): Person | undefined => (who ? s.slices.court.people[who] : undefined);
export const alive = (who: PersonId, s: S): boolean => s.slices.court.people[who]?.dead === null;
export const ageOf = (p: Person, at: Minute): Int => Math.floor(((p.dead ?? at) - p.born) / YEAR);
/** The place somebody is in. Null on the road. Whoever has no body yet is at home. */
export const placeOf = (who: PersonId, s: S): PlaceId | null => {
  const at = s.slices.time.bodies[who]?.at ?? s.slices.court.people[who]?.home;
  return typeof at === 'string' ? base(at) : null;
};
/** Somebody who has just passed through and is walking on in this very minute can still be handed something. */
export const passes = (who: PersonId, at: PlaceId, s: S): boolean => {
  const body = s.slices.time.bodies[who]?.at;
  return !!body && typeof body !== 'string' && body.left === now(s) && base(body.road[0]) === base(at);
};
/** Whoever is on the same road and left in the same minute walks beside them. */
export function beside(who: PersonId, s: S): PersonId[] {
  const { bodies } = s.slices.time, at = bodies[who]?.at, found: PersonId[] = [];
  if (at && typeof at !== 'string') for (const x in bodies) {
    const there = bodies[x as PersonId]!.at;
    if (x !== who && typeof there !== 'string' && there.left === at.left && there.road[0] === at.road[0] && there.road[1] === at.road[1]) found.push(x as PersonId);
  }
  return found;
}
/** Nothing gets through a ring of tents, neither in nor out. */
export const shut = (at: PlaceId, s: S): boolean => s.slices.war.sieges.some((x) => base(x.at) === base(at));
/** Where a rider would find them in the end. */
export const boundFor = (who: PersonId, s: S): PlaceId | null => {
  const at = s.slices.time.bodies[who]?.at;
  return at && typeof at !== 'string' ? at.road[1] : placeOf(who, s);
};
/** Everybody with a name who is there. */
export function present(at: PlaceId, s: S): PersonId[] {
  const here = base(at), { bodies } = s.slices.time, { people } = s.slices.court, found: PersonId[] = [];
  for (const who in bodies) {
    const there = bodies[who as PersonId]!.at;
    if (typeof there === 'string' && (there === here || base(there) === here) && people[who as PersonId]?.dead === null) found.push(who as PersonId);
  }
  return found;
}

// ------------------------------------------------------------------ whose they are

export const leaderOf = (s: S): PersonId => s.slices.court.leader;
export function headOf(who: PersonId, s: S): Power | null {
  const { powers } = s.slices.rivals;
  for (const id in powers) if (powers[id as PowerId]!.head === who) return powers[id as PowerId]!;
  return null;
}
export function bandOf(who: PersonId, s: S): S['slices']['war']['bands'][`b:${string}`] | null {
  const { bands } = s.slices.war;
  for (const id in bands) if (bands[id as `b:${string}`]!.captain === who) return bands[id as `b:${string}`]!;
  return null;
}
export function holdsPlace(who: PersonId, s: S): PlaceId | null {
  const { places } = s.slices.land;
  for (const id in places) if (places[id as PlaceId]!.holder === who) return id as PlaceId;
  return null;
}
export function speaksFor(who: PersonId, s: S): PlaceId | null {
  const { places } = s.slices.land;
  for (const id in places) if (places[id as PlaceId]!.voice === who) return id as PlaceId;
  return null;
}
export function postsOf(who: PersonId, s: S): Post[] {
  const { posts } = s.slices.court, found: Post[] = [];
  for (const id in posts) if (posts[id as Post['id']]!.who === who) found.push(posts[id as Post['id']]!);
  return found;
}
/** The power somebody heads, else the one whose men they lead or whose post they hold, else the one their home answers to. */
export const powerOf = (who: PersonId, s: S): PowerId | null =>
  headOf(who, s)?.id ?? bandOf(who, s)?.of ?? postsOf(who, s)[0]?.of ?? s.slices.land.places[holdsPlace(who, s) ?? base(personOf(who, s)?.home ?? 'l:nowhere')]?.answersTo ?? null;
export const seatOf = (who: PersonId, s: S): PlaceId => headOf(who, s)?.seat ?? base(personOf(who, s)?.home ?? 'l:nowhere');
export const ownPower = (s: S): Power | null => headOf(leaderOf(s), s);
/** Whoever holds, speaks, leads, heads, advises, serves at the seat or keeps a post. They talk and are talked to. The others have others speak for them. */
export function ofWeight(who: PersonId, s: S): boolean {
  const { court, rivals } = s.slices;
  if (who === court.leader || who === court.doorkeeper || court.seats.includes(who) || postsOf(who, s).length > 0) return true;
  if (holdsPlace(who, s) || speaksFor(who, s) || bandOf(who, s)) return true;
  for (const id in rivals.powers) { const w = rivals.powers[id as PowerId]!; if (w.head === who || w.heir === who || w.council.includes(who)) return true; }
  return false;
}
/** Everybody of weight at once, for whoever asks about many. */
export function weighty(s: S): Set<PersonId> {
  const { court, rivals, land, war } = s.slices, all: (PersonId | null)[] = [court.leader, court.doorkeeper, ...court.seats];
  for (const id in court.posts) all.push(court.posts[id as Post['id']]!.who);
  for (const id in land.places) { const p = land.places[id as PlaceId]!; all.push(p.holder, p.voice); }
  for (const id in war.bands) all.push(war.bands[id as `b:${string}`]!.captain);
  for (const id in rivals.powers) { const w = rivals.powers[id as PowerId]!; all.push(w.head, w.heir, ...w.council); }
  return new Set(all.filter(some));
}
/** Whoever serves somebody says what that person would like to hear said. */
export function serves(who: PersonId, whom: PersonId, s: S): boolean {
  if (who === whom) return true;
  const own = headOf(whom, s)?.id;
  return (!!own && powerOf(who, s) === own) || postsOf(who, s).some((p) => p.givenBy === whom);
}
export const isKin = (a: PersonId, b: PersonId, s: S): boolean => !!personOf(a, s)?.kin.some((k) => k.who === b) || !!personOf(b, s)?.kin.some((k) => k.who === a);

// ------------------------------------------------------------------ facts

/** The facts that name something, the newest first. */
export function* about(ref: Ref | null | undefined, s: S): Generator<Fact> {
  const list = ref ? s.about[ref] ?? [] : [];
  for (let i = list.length - 1; i >= 0; i--) { const f = s.facts[list[i]!]; if (f) yield f; }
}
/** The facts of one minute that name something. A list of facts goes by their minutes, so nobody has to walk all of it. */
export function* aboutAt(ref: Ref, at: Minute, s: S): Generator<Fact> {
  const list = s.about[ref] ?? [];
  let low = 0, high = list.length;
  while (low < high) { const mid = Math.floor((low + high) / 2); if ((s.facts[list[mid]!]?.at ?? 0) < at) low = mid + 1; else high = mid; }
  for (let i = low; i < list.length; i++) { const f = s.facts[list[i]!]; if (f && f.at > at) return; if (f) yield f; }
}
/** What every fact of Court begins with. */
export const plain = (c: C, where: PlaceId | null, cause: (FactId | Int)[] = []) => ({
  at: now(c.s), where: where && base(where), by: null as PersonId | null, who: [] as PersonId[], act: null as Fact['act'], charges: [] as Fact['charges'], cause, seenBy: [] as PersonId[],
});
export const once = <T>(list: readonly T[]): T[] => [...new Set(list)];
