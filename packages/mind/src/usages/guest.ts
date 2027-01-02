/** A guest gets something to drink before anybody asks what they want. Whoever has been fed says all of what they came with. */
import type { Act, Fact, FactId, PersonId, Silence } from '@holds/contracts';
import { says as carries, told } from '../between/silence.ts';
import { between, DAY, homeOf, isFact, leaderOf, placeIn, postsOf, type S, whereIs } from '../who.ts';
import { alive, type Custom, type Does, dueAt, free, HOUR, inPlace, keeps, line, nothing, wrongs } from './common.ts';

const ID = 'guest', ASKS = new Set<Fact['kind']>(['asked', 'order.given', 'judged']);
/** They ask for something before they give. A present, a post, or an answer to what the guest wanted is no question. */
const wantsOf = (f: Fact, who: PersonId, s: S): boolean => ASKS.has(f.kind) && f.act!.venue !== 'letter' && (f.kind !== 'asked' || f.act!.verb === 'ask' || (f.act!.verb === 'offer' && (f.act!.want.length > 0 || f.act!.say !== null) && !(isFact(f.act!.about) && s.facts[f.act!.about]?.by === who)));
/** Somebody of this camp, or whoever was here already and has only been out on an errand of the leader's. */
const isErrand = (f: Fact, s: S): boolean => !!f.act?.cause?.some((id) => { const x = s.facts[id]; return x?.kind === 'order.given' && x.by === leaderOf(s) && x.act?.venue !== 'letter'; });
/** The ride on which they came to the leader's own camp from theirs. Whoever lives, sits or has a post there is no guest, and neither is a prisoner. While there is a battle there is no time for it. */
function arrival(who: PersonId, s: S): Fact | null {
  const you = leaderOf(s), host = homeOf(you, s), home = homeOf(who, s), here = whereIs(who, s), list = s.about[who] ?? [];
  if (s.slices.war.taken[who] || (s.slices.war.field && host && placeIn(s.slices.war.field.at) === placeIn(host)) || !keeps(who, ID, s)) return null;
  if (!host || !home || !here || placeIn(here) !== placeIn(host) || placeIn(home) === placeIn(host) || s.slices.court.seats.includes(who) || postsOf(who, s).some((p) => p.at.some((x) => placeIn(x) === placeIn(host)))) return null;
  for (let i = list.length - 1; i >= 0; i--) {
    const f = s.facts[list[i]!];
    if (f?.kind === 'came' && (f.by === who || f.who.includes(who)) && !isErrand(f, s)) return f.where && placeIn(f.where) === placeIn(host) ? f : null;
  }
  return null;
}
/** The leader has sat down with them or given them something since then. */
function fed(who: PersonId, since: Fact, but: FactId, s: S): boolean {
  const you = leaderOf(s);
  for (const f of between(who, you, s)) {
    if (f.at < since.at) return false;
    if (f.id !== but && f.by === you && ((f.kind === 'met' && f.act?.venue === 'table') || f.kind === 'shared')) return true;
  }
  return false;
}
const telling = (who: PersonId, x: Silence, s: S): Act | null => (x.about === leaderOf(s) && x.rung <= 2 && s.facts[x.fact] ? carries(who, told(x), s, true) : null);
/** They have been offended on this visit already, in their own name or beside somebody else. */
function hurt(who: PersonId, since: Fact, s: S): boolean {
  const list = s.about[leaderOf(s)] ?? [];
  for (let i = list.length - 1; i >= 0; i--) { const f = s.facts[list[i]!]; if (!f || f.at < since.at) return false; if (f.kind === 'sign' && f.data.line === line(ID, 'broken') && f.charges[0]?.on.includes(who)) return true; }
  return false;
}

export const guest: Custom = {
  news(_k, who, f, s): Does | null {
    const you = leaderOf(s), came = f.by === you && f.act?.to.includes(who) ? arrival(who, s) : null;
    if (!came) return null;
    if ((f.kind === 'met' && f.act!.venue === 'table') || f.kind === 'shared') return (s.slices.mind.silences[who] ?? []).some((x) => telling(who, x, s)) ? { ...nothing(), dues: [dueAt(f.at + HOUR, { id: ID, what: 'fed', who, fact: came.id })] } : null;
    if (!wantsOf(f, who, s) || fed(who, came, f.id, s) || hurt(who, came, s)) return null;
    // Whoever rode with them was kept standing too.
    const along = inPlace(placeIn(came.where!), s).filter((x) => {
      const ride = x !== who && f.seenBy.includes(x) && homeOf(x, s) === homeOf(who, s) ? arrival(x, s) : null;
      return ride && Math.abs(ride.at - came.at) <= DAY && !fed(x, ride, f.id, s) && !hurt(x, ride, s);
    });
    return { ...nothing(), facts: wrongs(ID, who, you, 1, f.id, s, along, free(ID, you, f.id, s) ? [] : [came.id]) };
  },
  /** They have eaten, and now they say it. */
  due(_k, d, s): Does | null {
    const who = d.who, here = alive(who, s) ? whereIs(who, s) : null, yours = whereIs(leaderOf(s), s);
    if (!who || !here || !yours || placeIn(here) !== placeIn(yours)) return null;
    const all = s.slices.mind.silences[who] ?? [], now = all.filter((x) => telling(who, x, s));
    return now.length > 0 ? { ...nothing(), acts: now.flatMap((x) => telling(who, x, s) ?? []), silences: [[who, all.map((x) => (now.includes(x) ? told(x) : x))]] } : null;
  },
};
