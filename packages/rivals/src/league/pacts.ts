/**
 * Treaties, read from the vows. A league is nothing but one treaty for each member, by the same convener and about the same enemy, so whoever
 * offers one has begun a league, and whoever is offered something better can leave it. Nothing about a league is kept anywhere else.
 */
import type { Act, FactId, Minute, PersonId, PlaceId, Power, PowerId, VowId } from '@holds/contracts';
import { DAY, headed, type C } from '../half.ts';
import { NUMBERS, powerOf, row } from './words.ts';

type S = Pick<C, 's'>;
export interface Pact { vow: VowId; by: PersonId; with: PersonId; about: PowerId; act: Act; due: Minute | null }
export interface League {
  against: PowerId;
  convener: PersonId;
  members: Pact[];
  leads: PersonId;
  aim: 'take' | 'guard';
  place: PlaceId | null;
  until: Minute;
  /** When it was made, by the first answer. */
  since: Minute;
  /** The fact that made it. Null while the convener still waits for answers. */
  made: FactId | null;
}
const isPower = (x: string | null | undefined): x is PowerId => x?.startsWith('w:') ?? false;

export function pacts(c: S): Pact[] {
  const found: Pact[] = [], { vows } = c.s.slices.court;
  for (const id in vows) {
    const v = vows[id as VowId]!, other = v.to[0];
    if (v.kind === 'treaty' && v.state === 'open' && other && isPower(v.words.about)) found.push({ vow: v.id, by: v.by, with: other, about: v.words.about, act: v.words, due: v.due });
  }
  return found;
}
/** A treaty about one of the two is a peace, and one about somebody else is a league. */
export const isPeace = (c: S, p: Pact): boolean => [p.by, p.with].some((x) => powerOf(c, x)?.id === p.about);

export function leagues(c: S): League[] {
  const found = new Map<string, League>();
  for (const p of pacts(c)) {
    if (isPeace(c, p)) continue;
    const key = `${p.by} ${p.about}`, old = found.get(key), since = c.s.slices.time.now;
    if (old) { old.members.push(p); if (p.due !== null) old.until = Math.max(old.until, p.due); continue; }
    const say = p.act.say, at = (say?.about?.startsWith('l:') ? say.about : say?.at ?? null) as PlaceId | null, fact = madeBy(c, p), league = leagueFact(c, p.by, p.about);
    found.set(key, {
      against: p.about, convener: p.by, members: [p], leads: say?.means.people[0] ?? p.by, aim: say?.aim === 'take' && at ? 'take' : 'guard', place: at,
      until: p.due ?? (fact ?? since) + NUMBERS.lastsDays * DAY, since: fact ?? since, made: league,
    });
  }
  return [...found.values()];
}
/** When the vow was made. */
function madeBy(c: S, p: Pact): Minute | null {
  for (const id of c.s.about[p.by] ?? []) { const f = c.s.facts[id]; if (f?.kind === 'vow.made' && f.data.vow === p.vow) return f.at; }
  return null;
}
/** The newest league this convener has made against that power, unless it has ended. */
export function leagueFact(c: S, by: PersonId, against: PowerId): FactId | null {
  const list = c.s.about[by] ?? [], over = new Set<FactId>();
  for (let i = list.length - 1; i >= 0; i--) {
    const f = c.s.facts[list[i]!], ended = row(f, 'league.ended');
    if (ended) over.add(ended.league);
    if (f && f.by === by && row(f, 'league.made')?.against === against) return over.has(f.id) ? null : f.id;
  }
  return null;
}
export const everybody = (l: League): PersonId[] => [l.convener, ...l.members.map((m) => m.with)];

/** The powers somebody has sworn not to touch: those they have peace with, and everybody in their leagues. */
export function allies(c: S, me: Power): PowerId[] {
  const mine = new Set<PersonId>();
  for (const p of pacts(c)) if (p.by === me.head || p.with === me.head) mine.add(p.by === me.head ? p.with : p.by);
  for (const l of leagues(c)) if (me.head && everybody(l).includes(me.head)) for (const who of everybody(l)) mine.add(who);
  if (me.head) mine.delete(me.head);
  return [...mine].flatMap((who) => headed(c.s.slices.rivals.powers, who)?.id ?? []).sort();
}
/** What somebody has bound themselves to take, with whom, and by when. */
export function bound(c: S, me: Power): { foe: PowerId; at: PlaceId | null; by: Minute; leads: PersonId }[] {
  return leagues(c).filter((l) => l.made && l.aim === 'take' && me.head && everybody(l).includes(me.head)).map((l) => ({ foe: l.against, at: l.place, by: l.until, leads: l.leads }));
}
