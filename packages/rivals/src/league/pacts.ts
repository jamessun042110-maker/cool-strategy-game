/**
 * Treaties, read from the vows. A league is nothing but one treaty for each member, by the same convener and about the same enemy, so whoever
 * offers one has begun a league, and whoever is offered something better can leave it. Nothing about a league is kept anywhere else.
 */
import type { Act, Fact, FactId, Goal, Int, Minute, PersonId, PlaceId, Power, PowerId, VowId } from '@holds/contracts';
import { DAY, headed, YEAR, type C } from '../half.ts';
import { alive, asKnown, knows, lately, NUMBERS, powerOf, row } from './words.ts';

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
  const found = new Map<string, League & { named: PersonId | undefined }>();
  for (const p of pacts(c)) {
    if (isPeace(c, p)) continue;
    const key = `${p.by} ${p.about}`, old = found.get(key);
    if (old) { old.members.push(p); if (p.due !== null) old.until = Math.max(old.until, p.due); continue; }
    const say = p.act.say, at = (say?.about?.startsWith('l:') ? say.about : say?.at ?? null) as PlaceId | null, since = madeBy(c, p)?.at ?? c.s.slices.time.now;
    found.set(key, {
      against: p.about, convener: p.by, members: [p], named: say?.means.people[0], leads: p.by, aim: say?.aim === 'take' && at ? 'take' : 'guard', place: at,
      until: p.due ?? since + NUMBERS.lastsDays * DAY, since, made: leagueFact(c, p.by, p.about),
    });
  }
  // Whoever was offered the command has it if they came. Otherwise whoever called leads.
  return [...found.values()].map(({ named, ...l }) => ({ ...l, leads: named && l.members.some((m) => m.with === named) && alive(c, named) ? named : l.convener }));
}
/** The fact in which the vow was made. */
export function madeBy(c: S, p: Pick<Pact, 'vow' | 'by'>): Fact | null {
  for (const f of lately(c, p.by, 0)) if (f.kind === 'vow.made' && f.data.vow === p.vow) return f;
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

/** Who sits in a league as somebody has heard: those named when it was made, without those they know to have left, and with those they know to have come later. Null if they never heard of it, or heard that it is over. */
export function sitting(c: C, who: PersonId, league: Fact): PersonId[] | null {
  const f = asKnown(c, who, league), data = row(f ?? undefined, 'league.made'), { vows } = c.s.slices.court;
  if (!f?.by || !data) return null;
  for (const x of lately(c, f.by, f.at)) if (row(x, 'league.ended')?.league === league.id && knows(c, who, x)) return null;
  const left = (x: PersonId, v: VowId): boolean => [...lately(c, x, f.at)].some((e) => (e.kind === 'person.died' ? e.who.includes(x) : (e.kind === 'vow.broken' || e.kind === 'vow.released') && e.data.vow === v) && knows(c, who, e));
  const there = data.vows.flatMap((v) => { const x = vows[v]?.to[0]; return x && !left(x, v) ? [x] : []; });
  const later = pacts(c).filter((p) => p.by === f.by && p.about === data.against && !data.vows.includes(p.vow)).filter((p) => { const m = madeBy(c, p); return m && knows(c, who, m); }).map((p) => p.with);
  return [f.by, ...there, ...later];
}
/** Those somebody has given their word to, as far as they know that it was taken. */
export function sworn(c: C, who: PersonId): PersonId[] {
  const with_ = new Set<PersonId>();
  for (const p of pacts(c)) {
    if (p.by !== who && p.with !== who) continue;
    const made = madeBy(c, p), league = isPeace(c, p) ? null : leagueFact(c, p.by, p.about);
    if (p.by === who && made && !knows(c, who, made)) continue;
    with_.add(p.by === who ? p.with : p.by);
    for (const x of (league && sitting(c, who, c.s.facts[league]!)) ?? []) with_.add(x);
  }
  with_.delete(who);
  return [...with_].sort();
}
/** The powers somebody has sworn not to touch: those they have peace with, and everybody they know in their leagues. */
export const allies = (c: C, me: Power): PowerId[] => (me.head ? sworn(c, me.head).flatMap((who) => headed(c.s.slices.rivals.powers, who)?.id ?? []).sort() : []);
/** Every league somebody has heard of in which this person sits, and who else does. */
export function heardOf(c: C, who: PersonId, sits: PersonId): { fact: FactId; all: PersonId[] }[] {
  const out: { fact: FactId; all: PersonId[] }[] = [];
  for (const f of lately(c, sits, c.s.slices.time.now - 3 * YEAR)) {
    const all = f.kind === 'league.made' ? sitting(c, who, f) : null;
    if (all?.includes(sits)) out.push({ fact: f.id, all });
  }
  return out;
}
/** What a member was promised out of the prize. */
export const shareOf = (p: Pact): PlaceId | null => (p.act.give.find((g) => g.that === 'gets' && g.who === p.with && g.what?.startsWith('l:'))?.what ?? null) as PlaceId | null;
/** The goods a member was promised for coming and has not had yet. */
export function price(c: S, p: Pact): Goal[] {
  const from = madeBy(c, p)?.at ?? c.s.slices.time.now;
  return p.act.give.filter((g) => g.that === 'gets' && g.what?.startsWith('s:') && came(c, p, g, from) < (g.n ?? 1));
}
const came = (c: S, p: Pact, g: Goal, from: Minute): Int =>
  [...lately(c, p.by, from)].reduce((n, f) => n + (f.kind === 'shared' && f.act?.by === p.by && f.act.to.includes(p.with) ? f.act.give.reduce((m, x) => m + (x.what === g.what && x.who === g.who ? x.n ?? 0 : 0), 0) : 0), 0);
/** Everything somebody still has to send to those they called. */
export const unpaid = (c: S, who: PersonId): Goal[] => pacts(c).filter((p) => p.by === who && !isPeace(c, p)).flatMap((p) => price(c, p));
/** What somebody has bound themselves to take, with whom, and by when. Once the prize is won, it is what the others were promised and the enemy still has. */
export function bound(c: S, me: Power): { foe: PowerId; at: PlaceId; by: Minute; leads: PersonId }[] {
  const { places } = c.s.slices.land;
  return leagues(c).filter((l) => l.made && l.aim === 'take' && me.head && everybody(l).includes(me.head)).flatMap((l) => {
    const has = (at: PlaceId | null): at is PlaceId => at !== null && places[at]?.answersTo === l.against;
    return (has(l.place) ? [l.place] : l.members.map(shareOf).filter(has)).map((at) => ({ foe: l.against, at, by: l.until, leads: l.leads }));
  });
}
