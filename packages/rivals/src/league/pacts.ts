/**
 * Treaties, read from the vows. A league is nothing but one treaty for each member, by the same convener and about the same enemy, so whoever
 * offers one has begun a league, and whoever is offered something better can leave it. Nothing about a league is kept anywhere else.
 */
import type { Act, Fact, FactId, Goal, Int, Minute, PersonId, PlaceId, Power, PowerId, VowId } from '@holds/contracts';
import { DAY, headed, YEAR, type C } from '../half.ts';
import { near } from './lesser.ts';
import { alive, asKnown, knows, lately, NUMBERS, powerOf, row, YES } from './words.ts';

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
    const key = `${p.by} ${p.about}`, old = found.get(key);
    if (old) { old.members.push(p); if (p.due !== null) old.until = Math.max(old.until, p.due); continue; }
    const say = p.act.say, at = (say?.about?.startsWith('l:') ? say.about : say?.at ?? null) as PlaceId | null, since = madeBy(c, p)?.at ?? c.s.slices.time.now;
    found.set(key, {
      against: p.about, convener: p.by, members: [p], leads: p.by, aim: say?.aim === 'take' && at ? 'take' : 'guard', place: at,
      until: p.due ?? since + NUMBERS.lastsDays * DAY, since, made: leagueFact(c, p.by, p.about),
    });
  }
  // Whoever was offered the command has it if they said yes to that letter. Otherwise whoever called leads.
  return [...found.values()].map((l) => ({ ...l, leads: l.members.find((m) => m.act.say?.means.people[0] === m.with && alive(c, m.with))?.with ?? l.convener }));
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
/** Whom the commander of a league sends for when it goes against this place: everybody who sits in it, wherever they live. */
export const under = (c: C, who: PersonId, at: PlaceId): PersonId[] => [...new Set(leagues(c).filter((l) => l.made && l.leads === who && l.aim === 'take' && c.s.slices.land.places[at]?.answersTo === l.against && [l.place, ...l.members.map(shareOf)].includes(at)).flatMap((l) => sitting(c, who, c.s.facts[l.made!]!) ?? []))].filter((x) => x !== who && alive(c, x)).sort();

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
/** The powers somebody has sworn not to touch. They are not asked for what they have promised. */
export const swornTo = (c: C, me: Power): PowerId[] => (me.head ? sworn(c, me.head).flatMap((who) => headed(c.s.slices.rivals.powers, who)?.id ?? []).sort() : []);
/** The powers somebody does not touch: those they have peace with, everybody they know in their leagues, and whoever they answer to or who answers to them. */
export const allies = (c: C, me: Power): PowerId[] => [...new Set([...swornTo(c, me), ...near(c, me)])].sort();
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
export const shareOf = (p: Pick<Pact, 'act' | 'with'>): PlaceId | null => (p.act.give.find((g) => g.that === 'gets' && g.who === p.with && g.what?.startsWith('l:'))?.what ?? null) as PlaceId | null;
/** Goods for coming, as far as somebody has offered them. */
export const goods = (a: Act): Goal[] => a.give.filter((g) => g.that === 'gets' && g.what?.startsWith('s:'));
/** The goods a member was promised for coming and has not had yet. What was sent goes to the oldest promise first, and it is the same whether it was sent to them or to their town. */
export function price(c: S, p: Pact): Goal[] {
  if (goods(p.act).length === 0) return [];
  const town = powerOf(c, p.with)?.seat, all = Object.values(c.s.slices.court.vows).filter((v) => v.kind === 'treaty' && v.by === p.by && v.to[0] === p.with)
    .flatMap((v) => { const at = madeBy(c, { vow: v.id, by: v.by })?.at; return at === undefined ? [] : [{ vow: v.id, at, left: goods(v.words).map((g) => ({ ...g, n: g.n ?? 1 })) }]; }).sort((a, b) => a.at - b.at || (a.vow < b.vow ? -1 : 1));
  for (const f of [...lately(c, p.by, all[0]?.at ?? c.s.slices.time.now)].reverse()) {
    if (f.kind !== 'shared' || f.act?.by !== p.by || !f.act.to.includes(p.with)) continue;
    for (const g of f.act.give) {
      let n = g.who === p.with || g.who === town ? g.n ?? 0 : 0;
      // It goes to the promise it was sent for, if it says so.
      const for_ = f.cause.flatMap((id) => { const y = c.s.facts[id]; return y?.kind === 'vow.made' ? [y.data.vow] : []; });
      for (const x of [...all].sort((a, b) => Number(for_.includes(b.vow)) - Number(for_.includes(a.vow)))) if (x.at <= f.at) for (const y of x.left) if (y.what === g.what) { const part = Math.min(n, y.n); y.n -= part; n -= part; }
    }
  }
  return (all.find((x) => x.vow === p.vow)?.left ?? []).filter((g) => g.n > 0);
}
/** Everything somebody still has to send to those they called, and what they have offered in letters nobody has answered yet. */
export const unpaid = (c: C, who: PersonId): Goal[] => [...pacts(c).filter((p) => p.by === who && !isPeace(c, p)).flatMap((p) => price(c, p)), ...offered(c, who).flatMap((x) => goods(x.act))];
/** The offers somebody has made in letters that are still open: on the road, or without an answer they know of. Of several to one person about one enemy only the last one counts. */
export function offered(c: C, who: PersonId): { to: PersonId; act: Act }[] {
  const { now, queue, bodies } = c.s.slices.time, last = new Map<string, { to: PersonId; act: Act } | null>();
  const add = (act: Act, of: readonly PersonId[], open: boolean): void => { for (const to of of) { const key = `${to} ${act.about}`; if (!last.has(key)) last.set(key, open ? { to, act } : null); } };
  // The newest first: what is being written, what is on the road, and then what has arrived.
  for (const act of [...(bodies[who]?.then ?? [])].reverse()) if (isOffer(act)) add(act, act.to, true);
  for (let i = queue.length - 1; i >= 0; i--) {
    const { what } = queue[i]!, act = 'ends' in what ? what.ends : what.due.what === 'arrive.answer' ? undefined : what.due.act;
    if (act?.by === who && isOffer(act)) add(act, act.to, true);
  }
  for (const f of lately(c, who, now - YEAR)) {
    if (f.act?.by !== who || !isOffer(f.act)) continue;
    if (f.kind === 'asked') add(f.act, f.act.to, true);
    // A yes has become a treaty.
    if (f.kind === 'answered' && f.by && f.data.does !== 'stalls' && (YES.includes(f.data.does) || knows(c, who, f))) add(f.act, [f.by], false);
  }
  return [...last.values()].flatMap((x) => x ?? []);
}
const isOffer = (a: Act): boolean => a.verb === 'offer' && isPower(a.about);
/** Against whom somebody has given others their word. */
export const against = (c: S, who: PersonId): PowerId[] => leagues(c).filter((l) => everybody(l).includes(who)).map((l) => l.against);
/** What somebody has bound themselves to take, with whom, and by when. Once the prize is won, it is what the others were promised and the enemy still has. */
export function bound(c: S, me: Power): { foe: PowerId; at: PlaceId; by: Minute; leads: PersonId }[] {
  const { places } = c.s.slices.land;
  return leagues(c).filter((l) => l.made && l.aim === 'take' && me.head && everybody(l).includes(me.head)).flatMap((l) => {
    const has = (at: PlaceId | null): at is PlaceId => at !== null && places[at]?.answersTo === l.against;
    return (has(l.place) ? [l.place] : l.members.map(shareOf).filter(has)).map((at) => ({ foe: l.against, at, by: l.until, leads: l.leads }));
  });
}
