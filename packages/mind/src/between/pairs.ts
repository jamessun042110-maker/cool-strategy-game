/** What one of two people says aloud about the other when the leader hears what they have been doing: people.md, section 10. */
import type { Act, Fact, FactId, Fn, Int, NewFact, PersonId, Sentence } from '@holds/contracts';
import { fnAt } from '../shs/rules.ts';
import { temptation } from '../person/fill.ts';
import { effects, nearer } from '../person/goals.ts';
import { between, cardOf, codeOf, DAY, innerOf, isPlace, leaderOf, MONTH, monthsOf, pairOf, placeIn, QUARTER, reports, type S, serves, whereIs } from '../who.ts';
import { relation } from './contact.ts';
import { became } from './rooms.ts';
import { spent } from './seasons.ts';

type Sign = NewFact<'sign'>;
const here = (who: PersonId, s: S): boolean => { const x = whereIs(who, s), y = whereIs(leaderOf(s), s); return s.slices.court.people[who]?.dead === null && !!x && !!y && placeIn(x) === placeIn(y); };
/** Which of two on one job sees the slip of the other. The reviser does, and after three months it is the revised who finds fault. Of two whose letters clash it is the one who holds back. */
export function catches(a: PersonId, b: PersonId, s: S): PersonId | null {
  const r = relation(a, b, s), early = monthsOf(a, b, s) < 3, i = early ? 0 : 1, x = codeOf(a, s)?.order[i], y = codeOf(b, s)?.order[i];
  if (r === 'reviser') return early ? b : a;
  if (r === 'revised') return early ? a : b;
  const clash = [x, y].sort().join('');
  return clash === 'DH' || clash === 'CN' ? (x === 'H' || x === 'N' ? a : b) : null;
}
/** What lay open on the way: the thing they were forbidden, or the store they had the key to. */
function open(by: PersonId, say: Sentence, f: Fact): Act {
  const aim = say.doNot?.aim ?? 'spend', about = say.doNot ? say.doNot.about ?? say.about : say.about;
  return { by, verb: 'go', to: [], venue: 'road', at: f.where ?? say.at ?? 'l:nowhere', before: [], about, say: { ...say, aim, about, doNot: null, ifThen: null, why: null, left: [] }, give: [], want: [], until: null };
}
/** They would have done it if the other had not been there. */
function caught(f: Fact, s: S): { by: PersonId; who: PersonId } | null {
  const who = f.by, say = f.act?.say;
  if (f.kind !== 'order.done' || !who || !say || !(say.doNot || Object.values(say.means.stock).some((n) => n > 0))) return null;
  for (const mate of say.means.people) {
    // Whoever watches takes a point off the temptation of the other, so at 0 it would have been done.
    if (mate !== who && mate !== leaderOf(s) && catches(who, mate, s) === mate && temptation(who, open(who, say, f), { say, by: leaderOf(s), does: 'usual' }, s).sum === 0) return { by: mate, who };
  }
  return null;
}
/** Somebody has begun a thing of their own. Whoever will take a share in it all the same has seen what is wrong with it. */
function begun(f: Fact, s: S): { by: PersonId; who: PersonId } | null {
  const who = f.by, you = leaderOf(s);
  if (!who || who === you || !f.act?.say || f.act.by !== who || (f.kind !== 'order.given' && f.kind !== 'work.done')) return null;
  const by = [...f.seenBy].sort().find((x) => x !== who && x !== you && relation(x, who, s) === 'customer');
  return by ? { by, who } : null;
}
const said = (by: PersonId, who: PersonId, what: string, since: number, s: S): boolean => {
  for (const f of between(by, who, s)) { if (f.at < since) return false; if (f.kind === 'sign' && f.by === by && f.data.line.startsWith(what)) return true; }
  return false;
};
/** The leader has just heard of something. Whoever has something to add about the other says it, if they stand there, and not every time. `came`: whoever was away with them is back, and says it now. */
export function aloud(f: Fact, s: S): Sign | null {
  if (f.kind !== 'came' || !f.by) return adds(f, s);
  const heard = s.slices.court.heard[leaderOf(s)] ?? [];
  for (let i = heard.length - 1; i >= 0; i--) {
    const g = s.facts[heard[i]!.fact];
    if (g?.kind !== 'order.done' || !g.act?.say?.means.people.includes(f.by)) continue;
    const late = adds(g, s);
    return late?.by === f.by ? late : null;
  }
  return null;
}
function adds(f: Fact, s: S): Sign | null {
  const now = s.slices.time.now, slip = caught(f, s), fault = slip ? null : begun(f, s), x = slip ?? fault, c = x && codeOf(x.by, s), what = slip ? 'sign.caught.' : 'sign.fault.';
  if (!x || !c || !here(x.by, s) || s.slices.court.people[x.who]?.dead !== null || said(x.by, x.who, what, now - (slip ? QUARTER : MONTH), s) || now - f.at > 60 * DAY) return null;
  const fn: Fn = fnAt(c.type, 1);
  return { kind: 'sign', at: now, where: whereIs(x.by, s), by: x.by, who: [x.who], act: null, data: { line: `${what}${fn}` }, charges: [], cause: [f.id], seenBy: [...new Set([leaderOf(s), x.by, ...(here(x.who, s) ? [x.who] : [])])] };
}

/** Somebody has done it in the meantime, whoever it was. */
const isDone = (order: Fact, say: Sentence, s: S): boolean => (s.about[say.about ?? order.by!] ?? []).concat(order.who.flatMap((x) => s.about[x] ?? [])).some((id) => {
  const f = s.facts[id];
  return f?.kind === 'order.done' && f.at >= order.at && (f.cause.includes(order.id) || (f.act?.say?.aim === say.aim && f.act.say.about === say.about));
});
/** What this person was told last and has dropped: they had not said no to it before, they are not at it any more, and nobody has done it. Not older than a season. */
function dropped(who: PersonId, at: Int, s: S): Fact | null {
  const list = s.about[who] ?? [], free = s.slices.court.people[who]?.dead === null && !s.slices.war.taken[who];
  const isOnIt = (x: PersonId, order: FactId): boolean => { const b = s.slices.time.bodies[x]; return (x !== who || free) && !!b && [b.doing?.act, b.paused?.act, ...b.then].some((a) => a?.cause?.includes(order)); };
  for (let i = list.length - 1; i >= 0; i--) {
    const f = s.facts[list[i]!], say = f?.act?.say;
    if (!f || s.slices.time.now - f.at > QUARTER) return null;
    if ((f.kind === 'order.done' || f.kind === 'order.bent') && f.by === who) return null;
    if (f.kind !== 'order.given' || !f.who.includes(who) || !say || f.at > at) continue;
    // Whoever still can, and has it before them, does it themselves. Whoever puts it off now has dropped it.
    const said = became(who, f, s);
    return (Object.keys(s.slices.time.bodies) as PersonId[]).some((x) => isOnIt(x, f.id)) || said?.what === 'over' || (said?.what === 'no' && said.at < at) || (free && said?.what !== 'no') || isDone(f, say, s) ? null : f;
  }
  return null;
}
/** Whoever can no more, if that is what has happened. */
export const fallen = (f: Fact): PersonId | null => (f.kind === 'broke-down' ? f.by : f.kind === 'person.died' || f.kind === 'person.taken' ? f.who[0] ?? null : null);
/** It is their other half, and the two have been through something together. */
export const isHalf = (who: PersonId, f: Fact, s: S): boolean => { const x = fallen(f); return !!x && x !== who && relation(who, x, s) === 'dual' && !!pairOf(who, x, s)?.hardship; };
/** They know of it, have nothing else to do, and can still carry something themselves. */
const isFree = (who: PersonId, f: Fact, s: S): boolean => (f.seenBy.includes(who) || !!s.slices.court.heard[who]?.some((h) => h.fact === f.id)) && s.slices.court.people[who]?.dead === null
  && !s.slices.war.taken[who] && !s.slices.time.bodies[who]?.doing && innerOf(who, s).load < 10 && !spent(who, s);
/** Somebody has broken down, has been taken or has died over a piece of work. Their other half, once the two have been through something together, finishes it unasked. Only one does. */
export function finishes(f: Fact, s: S): Act | null {
  const x = fallen(f), order = x && dropped(x, f.at, s), say = order?.act?.say, lord = order?.by;
  // Nobody comes home in place of somebody else.
  if (!order || !say || !lord || say.aim === 'come-back') return null;
  for (const who of (Object.keys(s.slices.mind.cards) as PersonId[]).sort()) {
    const at = whereIs(who, s);
    if (who === lord || !at || !isHalf(who, f, s) || order.who.includes(who) || !isFree(who, f, s) || !(serves(who, lord, s) || reports(who, lord, s))) continue;
    const act: Act = { by: who, verb: 'go', to: [], venue: 'road', at: say.at ?? (isPlace(say.about) ? placeIn(say.about) : at), before: [], about: say.about, say: { ...say, left: [] }, give: [], want: [], until: null, cause: [order.id] };
    if (!nearer(cardOf(who, s).line, effects(act, s))) return act;
  }
  return null;
}
