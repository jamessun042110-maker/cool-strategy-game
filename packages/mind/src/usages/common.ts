/**
 * What every custom of a people has in common: for whom it holds, what somebody says about it the first time, and what it leaves behind when it is
 * broken. The rows stand in content/world/customs.md. Nothing is remembered here: everything is read from the facts, so a replay finds the same.
 */
import type { Act, Because, Decision, Dice, Due, Fact, FactId, FactOf, Int, Kit, NewFact, PersonId, PlaceId, Reason, Silence, Stance } from '@holds/contracts';
import { between, codeOf, DAY, leaderOf, placeIn, type S, stanceOf, whereIs } from '../who.ts';

export type Sign = NewFact<'sign'>;
/** What a custom brings about. `heals` names who, their injury, and the fact that has mended it, `debts` who, to whom, and for what. */
export interface Does {
  facts: Sign[]; acts: Act[]; dues: Due[]; heals: [who: PersonId, injury: FactId, by: FactId][]; debts: [who: PersonId, whom: PersonId, debt: Stance['owes'][number]][];
  silences: [who: PersonId, all: Silence[]][];
}
export const nothing = (): Does => ({ facts: [], acts: [], dues: [], heals: [], debts: [], silences: [] });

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
export function tells(id: string, first: PersonId | null, cause: FactId[], s: S, now: boolean = came(id, 'told', s) === null): Sign[] {
  const you = leaderOf(s), here = whereIs(you, s);
  if (!here || !now) return [];
  const who = first && wouldSay(first, s) ? first : inPlace(here, s).find((x) => keeps(x, id, s) && wouldSay(x, s));
  return who ? [{ kind: 'sign', at: s.slices.time.now, where: here, by: null, who: [who, you], act: null, data: { line: line(id, 'told') }, charges: [], cause, seenBy: [who, you] }] : [];
}
/**
 * Somebody has gone against it, and it hurt. It is a fact like any other: whoever was wronged reads it with their own nature, and the kind of the harm is
 * always that of a rule. `aloud`: whoever broke it hears it said, if they are there. An answer that says it already needs no second voice.
 */
export function breach(id: string, who: PersonId, by: PersonId, size: 1 | 2, cause: FactId, s: S, aloud: boolean = true, others: PersonId[] = []): Sign {
  return {
    kind: 'sign', at: s.slices.time.now, where: whereIs(who, s), by, who: [who], act: null, data: { line: line(id, 'broken') }, cause: [cause], because: [broken(id, -size, cause)],
    charges: [{ fn: 'L', size, sign: -1, mode: 'pressed', on: [who, ...others], harm: true }], seenBy: [...new Set([who, ...others, ...(aloud && together(who, by, s) ? [by] : [])])],
  };
}
export const broken = (id: string, weight: Int, fact: FactId | null): Reason => ({ kind: 'injury', weight, fact, fn: null, line: line(id, 'broken') });
/** They have been wronged over this very thing already. */
export const hurtBy = (id: string, who: PersonId, cause: FactId, s: S): boolean => (s.about[who] ?? []).some((x) => { const f = s.facts[x]; return f?.kind === 'sign' && f.data.line === line(id, 'broken') && f.cause.includes(cause); });

// ------------------------------------------------------------------ asking

/** A plain question about something. */
export const isQuestion = (a: Act): boolean => a.verb === 'ask' && a.say === null && a.want.length === 0 && a.about !== null;
/** Nobody else hears it, and it is not written. */
export const alone = (a: Act, who: PersonId): boolean => a.venue !== 'letter' && a.to.length === 1 && a.before.every((x) => x === a.by || x === who);
export const knows = (who: PersonId, fact: FactId, s: S): boolean => !!s.facts[fact]?.seenBy.includes(who) || !!s.slices.court.heard[who]?.some((h) => h.fact === fact);

const YES = new Set<Decision['does']>(['as-you-would', 'own-way', 'usual']);
export const saysYes = (does: Decision['does']): boolean => YES.has(does);
export const NO = new Set<Decision['does']>(['refuses', 'leaves']);
/** An offer or a request. A plain question is none, and an order or a call is answered at once. */
export const isRequest = (a: Act): boolean => a.verb === 'offer' || a.verb === 'appoint' || (a.verb === 'ask' && (a.say !== null || a.want.length > 0));
/** What it is about: the aim and its object, or else the first thing that is wanted, or offered. The price may change from one time to the next. */
export function thingOf(a: Act): string {
  if (a.say) return [a.say.aim, a.say.about].join(' ');
  const [g] = a.want.length > 0 ? a.want : a.about ? [] : a.give;
  return g ? [g.that, g.who, g.what].join(' ') : a.about ?? a.verb;
}
/** What they have answered to this since they last agreed to it, within 90 days, the oldest first. What is asked now is not among it. */
export function answersTo(who: PersonId, asked: Act, s: S): FactOf<'answered'>[] {
  const out: FactOf<'answered'>[] = [], thing = thingOf(asked), now = s.slices.time.now;
  for (const f of between(who, asked.by, s)) {
    if (now - f.at > SEASON) break;
    if (f.kind !== 'answered' || f.by !== who || !f.act || f.act.by !== asked.by || !isRequest(f.act) || thingOf(f.act) !== thing) continue;
    if (saysYes(f.data.does)) break;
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
