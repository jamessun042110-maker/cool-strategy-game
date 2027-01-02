/** How two people fall out: the sign a month before, the four ways it goes, the end of it, and whoever goes for good. docs/plan/people.md, section 10. */
import type { Act, Fact, FactId, FactOf, Goal, Int, Kit, NewFact, PersonId, Ref } from '@holds/contracts';
import { reason } from '../person/reasons.ts';
import { T } from '../shs/table.ts';
import { between, codeOf, DAY, innerOf, leaderOf, MONTH, monthsOf, pairOf, placeIn, postsOf, QUARTER, type S, serves, whereIs, YEAR } from '../who.ts';
import { contact, relation, room } from './contact.ts';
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
const isSign = (f: Fact, what: string): f is FactOf<'sign'> => f.kind === 'sign' && f.data.line.startsWith(what);
const near = (who: PersonId, s: S): boolean => { const x = whereIs(who, s), y = whereIs(leaderOf(s), s); return !!x && !!y && placeIn(x) === placeIn(y); };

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

/** The worst thing they know of the other that the leader has not heard, not older than a year. */
function against(who: PersonId, other: PersonId, s: S): Fact | null {
  const heard = s.slices.court.heard[who] ?? [], you = leaderOf(s), told = new Set((s.slices.court.heard[you] ?? []).slice(-200).map((h) => h.fact));
  let worst: Fact | null = null, size = 0;
  for (let i = heard.length - 1; i >= 0 && s.slices.time.now - heard[i]!.at < YEAR; i--) {
    const f = s.facts[heard[i]!.fact], n = f && f.by === other && f.kind !== 'quarrel' && !told.has(f.id) && !f.seenBy.includes(you) ? Math.max(f.kind === 'order.bent' ? 1 : 0, ...f.charges.filter((c) => c.harm).map((c) => c.size)) : 0;
    if (n > size) { worst = f!; size = n; }
  }
  return worst;
}
const act = (by: PersonId, verb: Act['verb'], to: PersonId, s: S, more: Partial<Act>): Act =>
  ({ by, verb, to: [to], venue: 'table', at: whereIs(by, s) ?? 'l:nowhere', before: [], about: null, say: null, give: [], want: [], until: null, ...more });

export interface Strife { facts: Made[]; acts: Act[]; ends: FactId[] }
/** Once a month, for everybody who has a life: what there is between them and whoever is beside them every day, and what is over. */
export function strife(k: Kit, who: PersonId, s: S): Strife {
  const out: Strife = { facts: [], acts: [], ends: over(k, who, s) };
  for (const x of daily(who, s)) {
    const goes = parting(k, who, x, s);
    if (goes) out.acts.push(goes);
    // Two people have one quarrel. Whoever has the smaller name looks after it.
    if (who > x && s.slices.mind.cards[x]) continue;
    if (quarrels(k, who, x, s)) grows(who, x, s, out);
  }
  return out;
}
function grows(a: PersonId, b: PersonId, s: S, out: Strife): void {
  const now = s.slices.time.now, [from, to] = starts(a, b, s), way = wayOf(from, s), before = last(a, b, (f) => f.kind === 'quarrel', s);
  if (before && now - before.at < AGAIN[way]) {
    // It is only a month old, and still nothing has changed.
    if (way === 'silent' && near(from, s)) out.facts.push(sign('sign.silence', from, to, s));
    if (way === 'terms' && now - before.at < 6 * WEEK) out.acts.push(act(from, 'see', to, s, { at: whereIs(to, s) ?? 'l:nowhere', cause: [before.id] }));
    return;
  }
  const loud = before !== null && way === 'loud' && now - before.at < 2 * MONTH, warned = last(a, b, (f) => isSign(f, 'sign.rub.') && now - f.at >= WARNED, s, STALE);
  if (!loud && !warned) { out.facts.push(sign(`sign.rub.${way}`, from, to, s)); return; }
  out.facts.push(falls(from, to, s));
  const deed = way === 'terms' ? against(from, to, s) : null;
  if (deed) out.acts.push(act(from, 'tell', leaderOf(s), s, { venue: near(from, s) ? 'table' : 'letter', about: deed.id, cause: [deed.id] }));
}
const TABLE = 5, HEATED = 3;
/** Where many sit together who take charge or try things, and few who wait, a council brings out what there is between two neighbours. */
export function council(k: Kit, f: Fact, s: S, half: () => boolean): Made[] {
  const { seats } = s.slices.court, all = f.kind === 'met' ? [...new Set([...(f.by ? [f.by] : []), ...f.who])].filter((x) => seats.includes(x)) : [];
  if (all.length < TABLE) return [];
  const { heat } = room(all, s);
  if (heat < HEATED || (heat < TABLE && !half())) return [];
  return all.flatMap((a) => beside(a, s).filter((b) => a < b && all.includes(b) && quarrels(k, a, b, s)).flatMap((b) => {
    const [from, to] = starts(a, b, s), before = last(a, b, (x) => x.kind === 'quarrel', s);
    return before && s.slices.time.now - before.at < AGAIN[wayOf(from, s)] ? [] : [{ ...falls(from, to, s), cause: [f.id], seenBy: [...new Set([from, to, ...f.seenBy])] }];
  }));
}
/** What was said in a quarrel is over within a month once nothing of what it needs is left. */
export function over(k: Kit, who: PersonId, s: S): FactId[] {
  return (s.slices.mind.stances[who] ?? []).flatMap((x) => x.injuries.filter((i) => !i.repairedBy).map((i) => s.facts[i.fact]))
    .filter((f): f is Fact => f?.kind === 'quarrel' && !!f.by && !(f.because?.[0].kind === 'load' ? innerOf(f.by, s).load >= 4 && rubs(k, who, f.by, s) : quarrels(k, who, f.by, s))).map((f) => f.id);
}
/** Of pairs in revision nine in ten part at their turn. The one on whom it weighs more asks to be let go, once. */
function parting(k: Kit, who: PersonId, x: PersonId, s: S): Act | null {
  const pair = pairOf(who, x, s), is = relation(who, x, s), mine = contact(k, who, x, s), theirs = contact(k, x, who, s), you = leaderOf(s);
  if (!pair || (is !== 'reviser' && is !== 'revised') || pair.parts >= 9 || monthsOf(who, x, s) < pair.flipsAt || !serves(who, leaderOf(s), s) || mine > theirs || (mine === theirs && who > x)) return null;
  const turned = pair.since + pair.flipsAt * MONTH, post = postsOf(who, s)[0], asked = (f: Fact): boolean => f.at >= turned && f.act?.verb === 'ask' && f.act.by === who && f.act.about === x;
  if (last(who, you, asked, s, 10 * YEAR)) return null;
  const what: Ref = post ? post.id : 't:freedom', want: Goal = post ? { that: 'loses', who, what } : { that: 'gets', who, what };
  return act(who, 'ask', you, s, { venue: near(who, s) ? 'table' : 'letter', about: x, want: [want] });
}
