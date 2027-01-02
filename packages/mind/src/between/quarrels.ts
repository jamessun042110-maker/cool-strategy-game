/** How two people fall out: the sign a month before, the four ways it goes, the end of it, and whoever goes for good. docs/plan/people.md, section 10. */
import type { Act, Fact, FactId, FactOf, Goal, Int, Kit, NewFact, PersonId, Post, Ref } from '@holds/contracts';
import { reason } from '../person/reasons.ts';
import { T } from '../shs/table.ts';
import { between, codeOf, DAY, homeOf, innerOf, leaderOf, MONTH, monthsOf, pairOf, placeIn, postsOf, powerOf, QUARTER, reports, type S, serves, whereIs, YEAR } from '../who.ts';
import { contact, relation } from './contact.ts';
import { moods, today } from './rooms.ts';
import { behind, beside, daily, present, quarrels, rubs, starts, WEEK } from './seasons.ts';

type Made = NewFact<'quarrel' | 'sign'>;
/** Loud and long. A trick, then terms. Silence. One rebuff, then giving way. */
export type Way = 'loud' | 'terms' | 'silent' | 'yields';
/** It goes the way of whoever begins it. */
export function wayOf(who: PersonId, s: S): Way {
  const { rational, extravert } = T.group[codeOf(who, s)!.type];
  return rational ? (extravert ? 'loud' : 'silent') : extravert ? 'terms' : 'yields';
}
/** How long it is before they fall out again while nothing has changed. A month is four weeks here. */
const AGAIN: Record<Way, Int> = { loud: 4 * WEEK, terms: 2 * QUARTER, silent: 2 * QUARTER, yields: YEAR };
/** A sign counts as a warning from two weeks after it, for ten weeks. */
const WARNED = 14 * DAY, STALE = 70 * DAY;

const last = (a: PersonId, b: PersonId, is: (f: Fact) => boolean, s: S, since: Int = YEAR): Fact | null => {
  for (const f of between(a, b, s)) { if (f.at < s.slices.time.now - since) return null; if (is(f)) return f; }
  return null;
};
/** They fell out less than a season ago. */
export const lately = (a: PersonId, b: PersonId, s: S): boolean => last(a, b, (f) => f.kind === 'quarrel', s, QUARTER) !== null;
const isSign = (f: Fact, what: string): f is FactOf<'sign'> => f.kind === 'sign' && f.data.line.startsWith(what);
const near = (who: PersonId, s: S, to: PersonId = leaderOf(s)): boolean => { const x = whereIs(who, s), y = whereIs(to, s); return !!x && !!y && placeIn(x) === placeIn(y); };

/** They fall out. `load`: because it is more than whoever begins can carry, and not because of the other one. That is never quiet. */
export function falls(from: PersonId, to: PersonId, s: S, why: 'habit' | 'load' = 'habit'): NewFact<'quarrel'> {
  const at = whereIs(from, s), way = why === 'load' ? 'loud' : wayOf(from, s), again = why === 'habit' && last(from, to, (f) => f.kind === 'quarrel', s, QUARTER) !== null;
  return {
    kind: 'quarrel', at: s.slices.time.now, where: at, by: from, who: [to], act: null, data: null, cause: behind(from, to, s),
    // Of a silent one nobody else hears. They only see that two people have stopped talking.
    seenBy: [...new Set([from, to, ...(way === 'silent' ? [] : present(at, s))])],
    because: [reason(from, why, -1, null, s)], charges: [{ fn: 'R', size: again || way === 'yields' ? 1 : 2, sign: -1, mode: 'pressed', on: [to], harm: true }],
  };
}
/** What anybody at the table could notice. If the leader is not there, nobody does. */
const sign = (line: string, from: PersonId, to: PersonId, s: S): NewFact<'sign'> =>
  ({ kind: 'sign', at: s.slices.time.now, where: whereIs(from, s), by: null, who: [from, to], act: null, data: { line }, charges: [], cause: behind(from, to, s), seenBy: near(from, s) ? [leaderOf(s)] : [] });

const CUT = 60;
/** Whoever is above somebody: you, or the head of the power they serve. */
function above(who: PersonId, s: S): PersonId | null {
  const you = leaderOf(s), of = powerOf(who, s), head = serves(who, you, s) || reports(who, you, s) ? you : of && s.slices.rivals.powers[of]?.head;
  return head && head !== who ? head : null;
}
/** The worst thing they know of the other that `lord` has not heard, from them or from anybody, not older than a year. */
function against(who: PersonId, other: PersonId, lord: PersonId, s: S): Fact | null {
  const heard = s.slices.court.heard[who] ?? [], ears = s.slices.court.heard[lord] ?? [], told = new Set<FactId | Ref>();
  for (let i = ears.length - 1; i >= 0 && s.slices.time.now - ears[i]!.at < YEAR; i--) told.add(ears[i]!.fact);
  for (const f of between(who, lord, s)) { if (s.slices.time.now - f.at > YEAR) break; if (f.by === who && f.act?.verb === 'tell' && f.act.about) told.add(f.act.about); }
  // Somebody's list is cut to the newest sixty now and then. Nobody can say of what is older that it was not heard.
  const from = ears.length >= CUT ? ears[0]!.at : s.slices.time.now - YEAR;
  let worst: Fact | null = null, size = 0;
  for (let i = heard.length - 1; i >= 0 && s.slices.time.now - heard[i]!.at < YEAR; i--) {
    const f = s.facts[heard[i]!.fact], n = f && f.at >= from && f.by === other && f.kind !== 'quarrel' && !told.has(f.id) && !f.seenBy.includes(lord) ? Math.max(f.kind === 'order.bent' ? 1 : 0, ...f.charges.filter((c) => c.harm).map((c) => c.size)) : 0;
    if (n > size) { worst = f!; size = n; }
  }
  return worst;
}
const act = (by: PersonId, verb: Act['verb'], to: PersonId, s: S, more: Partial<Act>): Act =>
  ({ by, verb, to: [to], venue: 'table', at: whereIs(by, s) ?? 'l:nowhere', before: [], about: null, say: null, give: [], want: [], until: null, ...more });

/** They ask to be let go: out of a post, or if they have none, out of it all. */
export const wantsOut = (a: Act): boolean => a.verb === 'ask' && a.want[0]?.who === a.by && (a.want[0].that === 'loses' || a.want[0].what === 't:freedom');
/** They fell out because of each other, and not because one of them could not go on. */
const isHabit = (f: Fact): boolean => f.kind === 'quarrel' && f.because?.[0].kind !== 'load';

export interface Strife { facts: Made[]; acts: Act[]; ends: FactId[] }
/** Once a month, for everybody who has a life: what there is between them and whoever is beside them every day, and what is over. */
export function strife(k: Kit, who: PersonId, s: S): Strife {
  const out: Strife = { facts: [], acts: [], ends: over(k, who, s) };
  for (const x of daily(who, s)) {
    const goes = parting(k, who, x, s);
    // Nobody asks twice in one morning to be let go.
    if (goes && !out.acts.some((a) => a.verb === 'ask')) out.acts.push(goes);
    // Two people have one quarrel. Whoever has the smaller name looks after it.
    if (who > x && s.slices.mind.cards[x]) continue;
    if (quarrels(k, who, x, s)) grows(who, x, s, out);
  }
  return out;
}
function grows(a: PersonId, b: PersonId, s: S, out: Strife): void {
  const now = s.slices.time.now, [from, to] = starts(a, b, s), way = wayOf(from, s), before = last(a, b, isHabit, s);
  if (before && now - before.at < AGAIN[way]) {
    // It is only a month old, and still nothing has changed.
    if (way === 'silent' && near(from, s)) out.facts.push(sign('sign.silence', from, to, s));
    if (way === 'terms' && now - before.at >= 2 * WEEK && now - before.at < 6 * WEEK) out.acts.push(act(from, 'see', to, s, { at: whereIs(to, s) ?? 'l:nowhere', cause: [before.id] }));
    return;
  }
  const loud = before !== null && way === 'loud' && now - before.at < 2 * MONTH, at = near(from, s), you = leaderOf(s);
  // What nobody could see was no warning.
  const warned = last(a, b, (f) => isSign(f, 'sign.rub.') && now - f.at >= WARNED && (!at || f.seenBy.includes(you)), s, STALE);
  if (!loud && !warned) { out.facts.push(sign(`sign.rub.${way}`, from, to, s)); return; }
  begins(from, to, falls(from, to, s), out, s);
}
/** They fall out, and whoever wants terms tries a trick first: what they know of the other goes to whoever is above them. */
function begins(from: PersonId, to: PersonId, f: NewFact<'quarrel'>, out: Strife, s: S): void {
  out.facts.push(f);
  const way = wayOf(from, s), lord = way === 'terms' ? above(from, s) : null, deed = lord && against(from, to, lord, s);
  if (deed) out.acts.push(act(from, 'tell', lord, s, { venue: near(from, s, lord) ? 'table' : 'letter', about: deed.id, cause: [deed.id] }));
}
/** Where many sit together who take charge or try things, and few who wait, a council brings out what there is between two neighbours. */
export function council(k: Kit, f: Fact, s: S): Strife {
  const { seats } = s.slices.court, all = f.kind === 'met' ? [...new Set([...(f.by ? [f.by] : []), ...f.who])].filter((x) => seats.includes(x)) : [];
  const out: Strife = { facts: [], acts: [], ends: [] };
  if (moods(all, today(s), s).includes('heated')) for (const a of all) for (const b of beside(a, s)) if (a < b && all.includes(b) && quarrels(k, a, b, s)) {
    const [from, to] = starts(a, b, s), before = last(a, b, isHabit, s);
    if (before && s.slices.time.now - before.at < AGAIN[wayOf(from, s)]) continue;
    const fell = falls(from, to, s);
    begins(from, to, { ...fell, cause: [f.id], seenBy: wayOf(from, s) === 'silent' ? fell.seenBy : [...new Set([from, to, ...f.seenBy])] }, out, s);
  }
  return out;
}
/** They are on the road, or have been somewhere else for less than two weeks and neither live nor have a post there. */
function onErrand(who: PersonId, s: S): boolean {
  const at = whereIs(who, s), list = s.about[who] ?? [];
  if (!at) return true;
  if ([homeOf(who, s), ...postsOf(who, s).flatMap((p) => p.at)].some((x) => x && placeIn(x) === placeIn(at))) return false;
  for (let i = list.length - 1; i >= 0; i--) { const f = s.facts[list[i]!]; if (!f || f.at < s.slices.time.now - 2 * WEEK) return false; if ((f.kind === 'came' || f.kind === 'set-out') && f.by === who) return true; }
  return false;
}
/** What was said in a quarrel is over within a month once nothing of what it needs is left between the two who had it. An errand ends nothing. */
export function over(k: Kit, who: PersonId, s: S): FactId[] {
  return (s.slices.mind.stances[who] ?? []).flatMap((x) => x.injuries.filter((i) => !i.repairedBy).map((i) => s.facts[i.fact]))
    .filter((f): f is Fact => f?.kind === 'quarrel' && !!f.by && [f.by, ...f.who].every((x) => x === leaderOf(s) || s.slices.court.people[x]?.dead !== null || !onErrand(x, s)) && !(f.because?.[0].kind === 'load' ? innerOf(f.by, s).load >= 4 && rubs(k, f.who[0]!, f.by, s) : quarrels(k, f.who[0]!, f.by, s))).map((f) => f.id);
}
/** The post in which they have to do with the other one every day. */
const shared = (who: PersonId, x: PersonId, s: S): Post | undefined => postsOf(who, s).find((p) => postsOf(x, s).some((y) => y.of === p.of && y.at.some((at) => p.at.includes(at))));
/** Of pairs in revision nine in ten part at their turn. In the year it lasts the one on whom it weighs more asks to be let go, and that once. Whoever was past it on your first day has stayed. */
function parting(k: Kit, who: PersonId, x: PersonId, s: S): Act | null {
  const pair = pairOf(who, x, s), is = relation(who, x, s), mine = contact(k, who, x, s), theirs = contact(k, x, who, s), you = leaderOf(s);
  const months = monthsOf(who, x, s), able = whereIs(who, s) !== null && !s.slices.war.taken[who] && innerOf(who, s).load < 10;
  if (!pair || (is !== 'reviser' && is !== 'revised') || pair.parts >= 9 || months < pair.flipsAt || months >= pair.flipsAt + 12 || !able || !serves(who, you, s) || mine > theirs || (mine === theirs && who > x)) return null;
  const turned = pair.since + pair.flipsAt * MONTH, post = shared(who, x, s) ?? postsOf(who, s)[0], asks = (a: PersonId, b: PersonId | null, since: Int): boolean => last(a, you, (f) => f.act?.verb === 'ask' && f.act.by === a && !!f.act.about?.startsWith('p:') && f.act.want.length > 0 && (f.act.about === b || (!b && wantsOut(f.act))), s, since) !== null;
  // Whoever has asked this year because of one of them does not ask again because of another.
  if (turned < (s.slices.time.opened ?? 0) || asks(who, x, 2 * YEAR) || asks(x, who, 2 * YEAR) || asks(who, null, YEAR)) return null;
  const what: Ref = post ? post.id : 't:freedom', want: Goal = post ? { that: 'loses', who, what } : { that: 'gets', who, what };
  return act(who, 'ask', you, s, { venue: near(who, s) ? 'table' : 'letter', about: x, want: [want] });
}
