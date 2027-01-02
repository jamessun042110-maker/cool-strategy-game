/** Small questions about the world that several files here ask. Nothing in it decides anything. */
import type { Act, Aim, Ctx, Fact, FactId, FactKind, Goal, Minute, PersonId, PlaceId, PowerId, Ref, Sentence, Services, State } from '@holds/contracts';

export const DAY = 1440, WATCH = 240, YEAR = 360 * DAY;
export type C = Ctx<'affairs'>;
/** `since`: only what happened from then on counts as having happened. */
export interface Look { s: Readonly<State>; ask: Services; since: Minute; /** What was worked out about the roads within one call. It lives no longer, so nothing depends on it. */ memo?: Map<string, PlaceId[]> }

export const sort = (ref: string): string => ref.slice(0, 1);
export const isPerson = (r: Ref | null | undefined): r is PersonId => !!r && sort(r) === 'p';
export const isPlace = (r: Ref | null | undefined): r is PlaceId => !!r && sort(r) === 'l';
export const isFact = (r: Ref | null | undefined): r is FactId => !!r && sort(r) === 'f';
/** "l:two-ovens/gate" lies in "l:two-ovens". */
export const base = (l: PlaceId): PlaceId => (l.includes('/') ? (l.slice(0, l.indexOf('/')) as PlaceId) : l);
export const spotOf = (l: PlaceId): string => (l.includes('/') ? l.slice(l.indexOf('/') + 1) : '');
export const day = (m: Minute): number => Math.floor(m / DAY);
export const clockOf = (m: Minute): number => ((m % DAY) + DAY) % DAY;
export const monthOf = (m: Minute): number => (((Math.floor(m / (30 * DAY)) % 12) + 12) % 12) + 1;
export const byId = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export const alive = (p: PersonId, s: Readonly<State>): boolean => { const who = s.slices.court.people[p]; return !!who && who.dead === null; };
export const ageOf = (p: PersonId, s: Readonly<State>): number => Math.floor((s.slices.time.now - (s.slices.court.people[p]?.born ?? 0)) / YEAR);
export const grown = (p: PersonId, s: Readonly<State>): boolean => alive(p, s) && ageOf(p, s) >= 18;

/** The place somebody is in, or the next one on their way. */
export function whereIs(p: PersonId, s: Readonly<State>): PlaceId | null {
  const at = s.slices.time.bodies[p]?.at;
  if (!at) return s.slices.court.people[p]?.home ?? null;
  return base(typeof at === 'string' ? at : at.road[1]);
}
export const onRoad = (p: PersonId, s: Readonly<State>): boolean => typeof s.slices.time.bodies[p]?.at === 'object';

export const headed = (p: PersonId, s: Readonly<State>): PowerId | null => {
  for (const w of Object.values(s.slices.rivals.powers)) if (w.head === p) return w.id;
  return null;
};
/** Whom somebody belongs to: what they head, whose post or band they have, or whoever their home answers to. */
export function powerOf(p: PersonId, l: Pick<Look, 's' | 'ask'>): PowerId | null {
  const own = headed(p, l.s);
  if (own) return own;
  const post = l.ask.court.post(p, l.s)[0];
  if (post) return post.of;
  for (const w of Object.values(l.s.slices.rivals.powers)) if (w.council.includes(p)) return w.id;
  for (const b of Object.values(l.s.slices.war.bands)) if (b.captain === p) return b.of;
  const home = l.s.slices.court.people[p]?.home;
  return (home && l.s.slices.land.places[base(home)]?.answersTo) ?? null;
}
/** Whoever leads them. For the head of a power, the one above, if there is one. */
export function leaderOf(p: PersonId, l: Pick<Look, 's' | 'ask'>): PersonId | null {
  const { powers } = l.s.slices.rivals, w = powerOf(p, l);
  if (!w) return null;
  const head = powers[w]?.head ?? null;
  if (head !== p) return head;
  const over = powers[w]?.under;
  return over ? (powers[over]?.head ?? null) : null;
}
export const overPlace = (at: PlaceId, s: Readonly<State>): PersonId | null => {
  const w = s.slices.land.places[base(at)]?.answersTo;
  return w ? (s.slices.rivals.powers[w]?.head ?? null) : (s.slices.land.places[base(at)]?.holder ?? null);
};
export const seatOf = (p: PersonId, s: Readonly<State>): PlaceId | null => { const w = headed(p, s); return w ? (s.slices.rivals.powers[w]?.seat ?? null) : null; };

/** Places within so many days on foot in summer, the nearest first, without the place itself. */
export function near(from: PlaceId, days: number, s: Readonly<State>, memo?: Map<string, PlaceId[]>): PlaceId[] {
  const kept = memo?.get(`${from} ${days}`);
  if (kept) return kept;
  const far = new Map<PlaceId, number>([[base(from), 0]]);
  const { roads } = s.slices.land;
  const open: PlaceId[] = [base(from)];
  while (open.length > 0) {
    open.sort((a, b) => (far.get(a) as number) - (far.get(b) as number) || byId(a, b));
    const here = open.shift() as PlaceId, so = far.get(here) as number;
    for (const r of roads) {
      const next = r.a === here ? r.b : r.b === here ? r.a : null;
      if (!next) continue;
      const total = so + r.days.summer;
      if (total <= days && total < (far.get(next) ?? days + 1)) { if (!far.has(next)) open.push(next); far.set(next, total); }
    }
  }
  far.delete(base(from));
  const found = [...far.keys()].sort((a, b) => (far.get(a) as number) - (far.get(b) as number) || byId(a, b));
  memo?.set(`${from} ${days}`, found);
  return found;
}

/** The facts that name this, newest first, back to `since`. */
export function* lately(ref: Ref, l: Pick<Look, 's' | 'since'>): Generator<Fact> {
  const ids = l.s.about[ref] ?? [];
  for (let i = ids.length - 1; i >= 0; i--) {
    const f = l.s.facts[ids[i] as FactId];
    if (!f) continue;
    if (f.at < l.since) return;
    yield f;
  }
}
export function happened(ref: Ref, kinds: readonly FactKind[], l: Pick<Look, 's' | 'since'>, that: (f: Fact) => boolean = () => true): Fact | null {
  for (const f of lately(ref, l)) if (kinds.includes(f.kind) && that(f)) return f;
  return null;
}

export const sameGoal = (a: Goal, b: Goal): boolean => a.that === b.that && a.who === b.who && a.what === b.what && !!a.not === !!b.not;
export const sentence = (aim: Aim, about: Ref | null, at: PlaceId | null): Sentence =>
  ({ aim, about, at, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [] });
export const act = (a: Partial<Act> & Pick<Act, 'by' | 'verb' | 'at'>): Act =>
  ({ to: [], venue: 'hall', before: [], about: null, say: null, give: [], want: [], until: null, ...a });

/**
 * Three days a year on which people come to a seat from everywhere: in spring, after harvest, and at midwinter when the accounts are read. Each
 * realm has its own days, dealt once. Whoever has a way to go and something to ask keeps it for one of them.
 */
export const gatherings = (seat: PlaceId, year: number, dice: C['dice']): Minute[] =>
  [dice.int(12, 45, 'gathering', seat, 'spring'), dice.int(188, 222, 'gathering', seat, 'harvest'), 315].map((d) => (year * 360 + d) * DAY);
/** For two days the hall is open to everybody, and whoever sits in it can be nowhere else. The whole country knows the date. */
export function isGathering(seat: PlaceId, now: Minute, dice: C['dice']): boolean {
  return gatherings(seat, Math.floor(now / YEAR), dice).some((g) => now >= g && now < g + 2 * DAY);
}
export function nextGathering(seat: PlaceId, after: Minute, dice: C['dice']): Minute {
  const year = Math.floor(after / YEAR);
  return [...gatherings(seat, year, dice), ...gatherings(seat, year + 1, dice)].find((x) => x >= after - DAY) as Minute;
}
/** What a roll is keyed by. The number of a fact moves with every act more or less, and then a day would move for no reason. */
export const rollOf = (f: Pick<Fact, 'kind' | 'by' | 'where' | 'at' | 'who'>): string => [f.kind, f.by ?? '', f.where ?? '', f.at, f.who[0] ?? ''].join(' ');
