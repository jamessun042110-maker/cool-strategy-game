/**
 * What every custom of a people has in common: for whom it holds, what somebody says about it the first time, and what it leaves behind when it is
 * broken. The rows stand in content/world/customs.md. Nothing is remembered here: everything is read from the facts, so a replay finds the same.
 */
import type { Act, Because, Decision, Dice, Due, Fact, FactId, FactOf, Goal, Int, Kit, NewFact, PersonId, PlaceId, Reason, Silence, Stance } from '@holds/contracts';
import { between, codeOf, DAY, leaderOf, placeIn, type S, stanceOf, whereIs, YEAR } from '../who.ts';

export type Sign = NewFact<'sign'>;
/** What a custom brings about. `heals` names who, their injury, and the fact that has mended it, `debts` who, to whom, and for what. */
export interface Does {
  facts: Sign[]; acts: Act[]; dues: Due[]; heals: [who: PersonId, injury: FactId, by: FactId][]; debts: [who: PersonId, whom: PersonId, debt: Stance['owes'][number]][];
  silences: [who: PersonId, all: Silence[]][];
  /** They have paid it back. */
  paid: [who: PersonId, whom: PersonId, debt: FactId][];
}
export const nothing = (): Does => ({ facts: [], acts: [], dues: [], heals: [], debts: [], silences: [], paid: [] });

/** One custom. Whatever it leaves out, it does not touch. Everything but `dates` is asked only for somebody of a people that has it. */
export interface Custom {
  /** The whole answer, before anything is weighed. */
  instead?(k: Kit, who: PersonId, asked: Act, s: S): Decision | null;
  /** The fact this asking goes against. It counts as one reason less, and it hurts. */
  breaks?(k: Kit, who: PersonId, asked: Act, s: S): FactId | null;
  /** An older breach that still counts when they are asked for something. */
  counts?(who: PersonId, asked: Act, s: S): FactId | null;
  /** The answer they had come to, changed. */
  turns?(k: Kit, who: PersonId, asked: Act, d: Decision, s: S): Decision;
  /** How it was asked no longer weighs on them. */
  slept?(who: PersonId, asked: Act, s: S): boolean;
  /** Whether somebody still owes this. */
  owed?(who: PersonId, whom: PersonId, debt: FactId, s: S): boolean;
  /** The fact as they take it, if they take it otherwise than it was meant. */
  takes?(k: Kit, who: PersonId, f: Fact, s: S): Fact | null;
  /** Where a silence of theirs begins. */
  begins?(who: PersonId, x: Silence, s: S): Silence;
  /** They were about to bring somebody news. What happens in its place, if the custom has it otherwise. */
  brings?(act: Act, s: S): Does | null;
  /** Something has reached them. */
  news?(k: Kit, who: PersonId, f: Fact, s: S, dice: Dice): Does | null;
  /** They have answered. */
  answers?(k: Kit, who: PersonId, f: Fact, s: S): Does | null;
  /** The days of the coming week on which something of it happens. */
  dates?(s: S, until: Int): Due[];
  due?(k: Kit, d: Day, s: S, dice: Dice): Does | null;
}
/** What stands in a due of this folder. */
export interface Day { id: string; what: string; who: PersonId | null; fact: FactId | null; at: PlaceId | null }
export const dueAt = (at: Int, day: Partial<Day> & Pick<Day, 'id' | 'what'>, act?: Act): Due =>
  ({ at, to: 'mind', what: 'usage', data: { who: null, fact: null, at: null, ...day }, ...(act ? { act } : {}) });

export const keeps = (who: PersonId, id: string, s: S): boolean => {
  const people = s.slices.court.people[who]?.people;
  return !!people && s.slices.land.usages.some((u) => u.id === id && (u.people === null || u.people === people));
};
export const alive = (who: PersonId | null | undefined, s: S): who is PersonId => !!who && s.slices.court.people[who]?.dead === null;
export const together = (a: PersonId, b: PersonId, s: S): boolean => { const x = whereIs(a, s), y = whereIs(b, s); return !!x && !!y && placeIn(x) === placeIn(y); };
/** Everybody alive who is in a place now, in the order of their names. */
export const inPlace = (at: PlaceId, s: S): PersonId[] =>
  (Object.keys(s.slices.court.people) as PersonId[]).filter((x) => { const here = alive(x, s) ? whereIs(x, s) : null; return here !== null && placeIn(here) === placeIn(at); }).sort();

export const line = (id: string, how: 'told' | 'broken'): string => `custom.${id}.${how}`;
/** The words of a custom have come up before in this campaign. */
export function came(id: string, how: 'told' | 'broken', s: S, since: Int = 0): Fact | null {
  const list = s.about[leaderOf(s)] ?? [], key = line(id, how);
  for (let i = list.length - 1; i >= 0; i--) {
    const f = s.facts[list[i]!];
    if (f && f.at < since) return null;
    if (f && ((f.kind === 'sign' && f.data.line === key) || (f.kind === 'answered' && f.because?.some((r) => r.line === key)))) return f;
  }
  return null;
}
/** Whether somebody would say such a thing to the leader: they are in one place, and keep nothing from them. */
const wouldSay = (who: PersonId, s: S): boolean =>
  who !== leaderOf(s) && alive(who, s) && codeOf(who, s) !== null && together(who, leaderOf(s), s) && !(s.slices.mind.silences[who] ?? []).some((x) => x.about === leaderOf(s) && x.rung > 2);
/** The first time it comes up in a campaign, somebody who has it says so in passing. `first`: whom it is about, if they are there. */
export function tells(id: string, first: PersonId | null, cause: FactId[], s: S, again: boolean = false): Sign[] {
  const you = leaderOf(s), here = alive(you, s) ? whereIs(you, s) : null;
  if (!here) return [];
  const who = first && wouldSay(first, s) ? first : inPlace(here, s).find((x) => keeps(x, id, s) && wouldSay(x, s));
  if (!who || (!again && came(id, 'told', s))) return [];
  return [{ kind: 'sign', at: s.slices.time.now, where: here, by: null, who: [who, you], act: null, data: { line: line(id, 'told') }, charges: [], cause, seenBy: [who, you] }];
}
/**
 * Somebody has gone against it, and it hurt. It is a fact like any other: whoever was wronged reads it with their own nature, and the kind of the harm is
 * always that of a rule. `aloud`: whoever broke it hears it said, if they are there. An answer that says it already needs no second voice.
 */
export function breach(id: string, who: PersonId, by: PersonId, size: 1 | 2, cause: FactId, s: S, aloud: boolean = true, others: PersonId[] = [], more: FactId[] = []): Sign {
  return {
    kind: 'sign', at: s.slices.time.now, where: whereIs(who, s), by, who: [who], act: null, data: { line: line(id, 'broken') }, cause: [cause, ...more.filter((x) => x !== cause)], because: [broken(id, -size, cause)],
    charges: [{ fn: 'L', size, sign: -1, mode: 'pressed', on: [who, ...others], harm: true }], seenBy: [...new Set([who, ...others, ...(aloud && together(who, by, s) ? [by] : [])])],
  };
}
/** Nobody is blamed for what nobody has told them. Until somebody has said how it is done here, the leader goes against it freely, and is told. `cause`: that very deed. */
export function free(id: string, by: PersonId, cause: FactId, s: S): boolean {
  const said = by === leaderOf(s) ? came(id, 'told', s) : null;
  return by === leaderOf(s) && (!said || said.cause.includes(cause));
}
/** Somebody has gone against it. The first time they are told, and after that it hurts. */
export const wrongs = (id: string, who: PersonId, by: PersonId, size: 1 | 2, cause: FactId, s: S, others: PersonId[] = [], more: FactId[] = []): Sign[] =>
  (free(id, by, cause, s) ? tells(id, who, [cause], s) : hurtBy(id, who, cause, s) ? [] : [breach(id, who, by, size, cause, s, true, others, more)]);
/** The same fact, and something more in it for them. */
export const withCharge = (f: Fact, who: PersonId, more: Omit<Fact['charges'][number], 'on'>): Fact => ({ ...f, charges: [...f.charges, { ...more, on: [who] }] });
/** Somebody is dead, and not from age, hunger, illness or a battle: somebody did it, and no judge had said so. */
export const isKilling = (f: Fact | undefined, s: S): f is FactOf<'person.died'> & { by: PersonId } =>
  f?.kind === 'person.died' && f.data.of === 'violence' && !!f.by && !f.cause.some((x) => s.facts[x]?.kind === 'judged');
export const broken = (id: string, weight: Int, fact: FactId | null): Reason => ({ kind: 'injury', weight, fact, fn: null, line: line(id, 'broken') });
/** What this custom has done to somebody, the last of it first, back to `since`. */
export function* hurts(id: string, who: PersonId, s: S, since: Int = -YEAR): Generator<Fact> {
  const list = s.about[who] ?? [], key = line(id, 'broken');
  for (let i = list.length - 1; i >= 0; i--) { const f = s.facts[list[i]!]; if (f && f.at < since) return; if (f?.kind === 'sign' && f.who[0] === who && f.data.line === key) yield f; }
}
/** They have been wronged over this very thing already. */
export function hurtBy(id: string, who: PersonId, cause: FactId, s: S): boolean {
  for (const f of hurts(id, who, s, s.facts[cause]?.at)) if (f.cause.includes(cause)) return true;
  return false;
}
/** They were wronged by this custom today. */
export const hurtSince = (id: string, who: PersonId, since: Int, s: S): boolean => !hurts(id, who, s, since).next().done;

// ------------------------------------------------------------------ asking

/** A plain question about something. */
export const isQuestion = (a: Act): boolean => a.verb === 'ask' && a.say === null && a.want.length === 0 && a.about !== null;
/** Nobody else hears it or reads it. */
export const forOnly = (a: Act, who: PersonId): boolean => a.to.length === 1 && a.to[0] === who && a.before.every((x) => x === a.by || x === who);
/** The two of them are by themselves. */
export const alone = (a: Act, who: PersonId): boolean => a.venue !== 'letter' && forOnly(a, who);
export const knows = (who: PersonId, fact: FactId, s: S): boolean => !!s.facts[fact]?.seenBy.includes(who) || !!s.slices.court.heard[who]?.some((h) => h.fact === fact);

const YES = new Set<Decision['does']>(['as-you-would', 'own-way', 'usual']);
export const saysYes = (does: Decision['does']): boolean => YES.has(does);
export const NO = new Set<Decision['does']>(['refuses', 'leaves']);
/** An offer or a request. A plain question is none, and an order or a call is answered at once. */
export const isRequest = (a: Act): boolean => a.verb === 'offer' || a.verb === 'appoint' || (a.verb === 'ask' && (a.say !== null || a.want.length > 0));
const ASKED = new Set<Fact['kind']>(['asked', 'order.given']);
/** It has been asked this very minute. Rulers also wonder by themselves what somebody would still say, and no custom answers that. */
export const isAsked = (a: Act, s: S): boolean => !!a.cause?.some((id) => { const f = s.facts[id]; return !!f && f.at === s.slices.time.now && f.by === a.by && ASKED.has(f.kind); });
/** What it is about: the aim with its object and its place, or else whatever is wanted, or offered. The price may change from one time to the next. */
export function thingsOf(a: Act): string[] {
  const say = a.say, gets = (g: Goal): string => [g.that, g.who, g.what, ...(a.about?.startsWith('w:') ? [a.about] : [])].join(' ');
  // To have something brought and to want it is the same request in other words.
  if (say) return [say.aim === 'bring' && say.about && !say.about.startsWith('s:') ? ['gets', a.by, say.about].join(' ') : [say.aim, say.about, say.at].join(' ')];
  const goals = a.want.length > 0 ? a.want : a.about ? [] : a.give;
  return goals.length > 0 ? goals.map(gets) : [a.about ?? a.verb];
}
/** Whether what was asked before is asked again, perhaps with something small beside it. */
export const sameThing = (before: Act, now: Act): boolean => { const all = thingsOf(now); return thingsOf(before).every((x) => all.includes(x)); };
/** What they have answered to this since they last said yes, within 90 days, the oldest first. What is asked now is not among it. `whole`: a yes does not end it. */
export function answersTo(who: PersonId, asked: Act, s: S, whole: boolean = false): FactOf<'answered'>[] {
  const out: FactOf<'answered'>[] = [], now = s.slices.time.now;
  for (const f of between(who, asked.by, s)) {
    if (now - f.at > SEASON) break;
    if (f.kind !== 'answered' || f.by !== who || !f.act || f.act.by !== asked.by || !isRequest(f.act) || !sameThing(f.act, asked)) continue;
    // A yes that means little sounds like any other.
    if (!whole && (saysYes(f.data.does) || f.data.does === 'says-yes-does-little')) break;
    out.unshift(f);
  }
  return out;
}
export const said = (f: Fact, id: string, how: 'told' | 'broken'): boolean => f.because?.[0].line === line(id, how);
/** An answer that a custom gives in place of theirs. */
export const answer = (who: PersonId, asked: Act, does: Decision['does'], why: Because): Decision => ({ by: who, about: asked, does, asksFor: null, hides: null, because: why });
export const custom = (id: string, fact: FactId | null = null): Reason => ({ kind: 'habit', weight: 0, fact, fn: null, line: line(id, 'told') });
/** The debts that still stand, the largest first. */
export const debts = (who: PersonId, whom: PersonId, s: S, stands: (debt: FactId) => boolean): Stance['owes'] => stanceOf(who, whom, s).owes.filter((o) => stands(o.fact));
/** The same fact, as if nothing in it had been for them. */
export function without(who: PersonId, f: Fact, s: S): Fact {
  const theirs = (g: Goal): boolean => g.who === who || (g.who.startsWith('l:') && s.slices.land.places[g.who as PlaceId]?.holder === who);
  return { ...f, act: f.act && { ...f.act, give: f.act.give.filter((g) => !theirs(g)) }, charges: f.charges.filter((c) => c.mode !== 'gave' || !c.on.includes(who)) };
}
/** At most three reasons, and this one first. */
export const firstly = (r: Reason, rest: readonly Reason[]): Because => { const [a, b] = rest.filter((x) => x.line !== r.line); return [r, ...(a ? [a] : []), ...(b ? [b] : [])]; };

// ------------------------------------------------------------------ days

export const SEASON = 90 * DAY, HOUR = 60;
/** A day begins at first light. What is said at night belongs to the evening before. */
export const dayOf = (t: Int): Int => Math.floor((t - 6 * HOUR) / DAY);
/** The watches change at two, six, ten, and so on. */
export const watchOf = (t: Int): Int => Math.floor((t - 2 * HOUR) / (4 * HOUR));
/** That day of the year, counted from 0, in the week that begins now. Null if it is not in it. */
export function dayInWeek(day: Int, s: S, until: Int): Int | null {
  const now = s.slices.time.now, year = Math.floor(now / (360 * DAY));
  for (const y of [year, year + 1]) { const t = (y * 360 + day) * DAY; if (t > now && t <= until) return t; }
  return null;
}
