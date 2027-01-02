/** What one of two people says aloud about the other when the leader hears what they have been doing: people.md, section 10. */
import type { Act, Fact, Fn, NewFact, PersonId, Sentence } from '@holds/contracts';
import { fnAt } from '../shs/rules.ts';
import { temptation } from '../person/fill.ts';
import { between, codeOf, DAY, leaderOf, MONTH, monthsOf, pairOf, placeIn, QUARTER, type S, whereIs } from '../who.ts';
import { relation } from './contact.ts';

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

/** What this person was told last and has not finished, if it is not older than a season. */
function unfinished(who: PersonId, s: S): Fact | null {
  const list = s.about[who] ?? [];
  for (let i = list.length - 1; i >= 0; i--) {
    const f = s.facts[list[i]!];
    if (!f || s.slices.time.now - f.at > QUARTER) return null;
    if ((f.kind === 'order.done' || f.kind === 'order.bent') && f.by === who) return null;
    if (f.kind === 'order.given' && f.who.includes(who) && f.act?.say) return f;
  }
  return null;
}
/** Somebody has broken down, has been taken or has died over a piece of work. Their other half, once the two have been through something together, finishes it unasked. */
export function finishes(who: PersonId, f: Fact, s: S): Act | null {
  const x = f.kind === 'broke-down' ? f.by : f.kind === 'person.died' || f.kind === 'person.taken' ? f.who[0] : null, at = whereIs(who, s);
  if (!x || x === who || !at || s.slices.time.bodies[who]?.doing || relation(who, x, s) !== 'dual' || !pairOf(who, x, s)?.hardship) return null;
  const order = unfinished(x, s), say = order?.act?.say;
  if (!order || !say || order.who.includes(who) || order.act!.by === who) return null;
  return { by: who, verb: 'go', to: [], venue: 'road', at: say.at ?? at, before: [], about: say.about, say: { ...say, left: [] }, give: [], want: [], until: null, cause: [order.id] };
}
