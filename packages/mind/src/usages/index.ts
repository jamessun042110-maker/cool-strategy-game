/**
 * The customs of a people, as far as they change what somebody answers, keeps back or carries away: content/world/customs.md, the rows for Mind.
 * `rule` in content/world/customs names a function here. Both sides judge by the customs of their own people, so everything asks for `who`.
 */
import type { Act, Ctx, Decision, Due, Fact, Kit, Outcome, PersonId, Reason, Silence, Stance } from '@holds/contracts';
import { type S, stanceOf } from '../who.ts';
import { broken, breach, type Custom, type Day, type Does, firstly, hurtBy, keeps, saysYes } from './common.ts';
import { bearersBowl } from './bearers-bowl.ts';
import { dayInTheDoor } from './day-in-the-door.ts';
import { deadInCourt } from './dead-in-court.ts';
import { eatenHere } from './eaten-here.ts';
import { evenHands } from './even-hands.ts';
import { guestStool } from './guest-stool.ts';
import { nightBetween } from './night-between.ts';
import { sevenNames } from './seven-names.ts';
import { thirdNo } from './third-no.ts';
import { washStones } from './wash-stones.ts';

/** By the name in `Usage.rule`. */
export const CUSTOMS: Readonly<Record<string, Custom>> = {
  'third-no': thirdNo, 'night-between': nightBetween, 'even-hands': evenHands, 'seven-names': sevenNames, 'dead-in-court': deadInCourt, 'day-in-the-door': dayInTheDoor,
  'guest-stool': guestStool, 'eaten-here': eatenHere, 'wash-stones': washStones, 'bearers-bowl': bearersBowl,
};
type Own = readonly (readonly [id: string, custom: Custom])[];
const ALL: Own = Object.entries(CUSTOMS);
/** What holds for somebody. Most campaigns deal two or three of these, and to one people each. */
const of = (who: PersonId, s: S): Own => (s.slices.land.usages.length === 0 ? [] : ALL.filter(([id]) => keeps(who, id, s)));
function first<X>(own: Own, ask: (c: Custom) => X | null | undefined): X | null {
  for (const [, c] of own) { const x = ask(c); if (x !== null && x !== undefined) return x; }
  return null;
}

// ------------------------------------------------------------------ what decide asks

/** The whole answer, if a custom gives it before anything is weighed. */
export const instead = (k: Kit, who: PersonId, asked: Act, s: S): Decision | null => first(of(who, s), (c) => c.instead?.(k, who, asked, s));
/** What this asking goes against, and what it went against before. Nobody counts it double. */
export function against(k: Kit, who: PersonId, asked: Act, s: S): Reason[] {
  const out: Reason[] = [];
  for (const [id, c] of of(who, s)) { const fact = c.breaks?.(k, who, asked, s) ?? c.counts?.(who, asked, s) ?? null; if (fact) out.push(broken(id, -1, fact)); }
  return out;
}
/** It was asked yesterday, and they have slept over how. */
export const slept = (who: PersonId, asked: Act, s: S): boolean => of(who, s).some(([, c]) => c.slept?.(who, asked, s) ?? false);
/** The answer they had come to, changed. A no to what should not have been asked says so first. */
export function turned(k: Kit, who: PersonId, asked: Act, d: Decision, s: S): Decision {
  const own = of(who, s), crossed = own.find(([, c]) => c.breaks?.(k, who, asked, s));
  let out = d;
  for (const [, c] of own) out = c.turns?.(k, who, asked, out, s) ?? out;
  const why = crossed && !saysYes(out.does) ? broken(crossed[0], -1, crossed[1].breaks!(k, who, asked, s)) : null;
  return why ? { ...out, because: firstly(why, out.because) } : out;
}
/** What they still owe. A debt that has lapsed is nobody's reason any more. */
export function owes(who: PersonId, x: Stance, s: S): Stance['owes'] {
  const own = x.owes.length === 0 ? [] : of(who, s);
  return own.length === 0 ? x.owes : x.owes.filter((o) => own.every(([, c]) => c.owed?.(who, x.about, o.fact, s) ?? true));
}

// ------------------------------------------------------------------ what the calendar and the news bring

/** The fact as they take it, before they read it. */
export const takes = (k: Kit, who: PersonId, f: Fact, s: S): Fact => first(of(who, s), (c) => c.takes?.(k, who, f, s)) ?? f;

type C = Ctx<'mind'>;
type Out = Outcome<'mind'>;
/** Writes down what a custom has brought about. */
function put(d: Does | null | undefined, c: C, out: Out): void {
  if (!d) return;
  out.facts.push(...d.facts);
  out.acts.push(...d.acts);
  out.dues.push(...d.dues);
  for (const [who, injury, by] of d.heals) c.mine.stances[who] = (c.mine.stances[who] ?? []).map((x) => ({ ...x, injuries: x.injuries.map((i) => (i.fact === injury && !i.repairedBy ? { ...i, repairedBy: by } : i)) }));
  for (const [who, whom, debt] of d.debts) {
    const x = stanceOf(who, whom, c.s), all = c.mine.stances[who] ?? [], next = { ...x, owes: [...owes(who, x, c.s), debt].sort((a, b) => b.size - a.size).slice(0, 1) };
    c.mine.stances[who] = all.includes(x) ? all.map((y) => (y === x ? next : y)) : [...all, next];
  }
  for (const [who, all] of d.silences) if (all.length > 0) c.mine.silences[who] = all; else delete c.mine.silences[who];
}
const ASKS = new Set<Fact['kind']>(['asked', 'order.given', 'vow.made']);
/** A silence that has just begun, on the rung on which it begins among their people. */
export const begins = (who: PersonId, x: Silence, s: S): Silence => of(who, s).reduce((y, [, c]) => c.begins?.(who, y, s) ?? y, x);
/** Somebody is about to bring news. They go and tell it, unless a custom has them wait. */
export function brings(act: Act, c: C, out: Out): void {
  const other = first(of(act.by, c.s), (x) => x.brings?.(act, c.s));
  if (other) put(other, c, out); else out.acts.push(act);
}
/** Something has reached somebody, and they have not read it yet. */
export function heeds(k: Kit, who: PersonId, f: Fact, c: C, out: Out): void {
  for (const [id, x] of of(who, c.s)) {
    // What they were asked against the custom hurts, and their answer says so.
    const wrong = f.act && f.by && f.by !== who && ASKS.has(f.kind) && f.act.to.includes(who) ? x.breaks?.(k, who, f.act, c.s) : null;
    if (wrong && !hurtBy(id, who, wrong, c.s)) out.facts.push(breach(id, who, f.by!, 1, wrong, c.s, false));
    put(x.news?.(k, who, f, c.s, c.dice), c, out);
  }
}
/** Somebody has answered. */
export function answers(k: Kit, f: Fact, c: C, out: Out): void { if (f.kind === 'answered' && f.by) for (const [, x] of of(f.by, c.s)) put(x.answers?.(k, f.by, f, c.s), c, out); }
/** The week that begins now: what of it belongs to a custom, and which debts are gone. */
export function week(c: C, out: Out, until: number): void {
  const dealt = new Set(c.s.slices.land.usages.map((u) => u.id));
  for (const [id, x] of ALL) if (dealt.has(id)) out.dues.push(...(x.dates?.(c.s, until) ?? []));
  if (ALL.some(([id, x]) => x.owed && dealt.has(id))) for (const who of Object.keys(c.mine.stances) as PersonId[]) c.mine.stances[who] = c.mine.stances[who]!.map((x) => { const now = owes(who, x, c.s); return now.length === x.owes.length ? x : { ...x, owes: now }; });
}
/** A day of the calendar has come. */
export function day(k: Kit, d: Due, c: C, out: Out): void {
  const x = d.data as unknown as Day;
  put(CUSTOMS[x.id]?.due?.(k, x, c.s, c.dice), c, out);
}
