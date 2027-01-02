/** A guest gets something to drink before anybody asks what they want. Whoever has been fed says all of what they came with. */
import type { Act, Fact, FactId, PersonId, Silence } from '@holds/contracts';
import { says as carries, told } from '../between/silence.ts';
import { between, homeOf, leaderOf, placeIn, postsOf, type S, whereIs } from '../who.ts';
import { alive, type Custom, type Does, dueAt, free, HOUR, hurtBy, inPlace, nothing, wrongs } from './common.ts';

const ID = 'guest', ASKS = new Set<Fact['kind']>(['asked', 'order.given', 'judged']);
/** The ride on which they came to the leader's own camp from theirs. Whoever lives, sits or has a post there is no guest. */
function arrival(who: PersonId, s: S): Fact | null {
  const you = leaderOf(s), host = homeOf(you, s), home = homeOf(who, s), here = whereIs(who, s), list = s.about[who] ?? [];
  if (!host || !home || !here || placeIn(here) !== placeIn(host) || placeIn(home) === placeIn(host) || s.slices.court.seats.includes(who) || postsOf(who, s).some((p) => p.at.some((x) => placeIn(x) === placeIn(host)))) return null;
  for (let i = list.length - 1; i >= 0; i--) {
    const f = s.facts[list[i]!];
    if (f?.kind === 'came' && (f.by === who || f.who.includes(who))) return f.where && placeIn(f.where) === placeIn(host) ? f : null;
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
const telling = (who: PersonId, x: Silence, s: S): Act | null => (x.about === leaderOf(s) && x.rung <= 2 && s.facts[x.fact] ? carries(who, told(x), s) : null);

export const guest: Custom = {
  news(_k, who, f, s): Does | null {
    const you = leaderOf(s), came = f.by === you && f.act?.to.includes(who) ? arrival(who, s) : null;
    if (!came) return null;
    if (f.kind === 'met' && f.act!.venue === 'table') return (s.slices.mind.silences[who] ?? []).some((x) => telling(who, x, s)) ? { ...nothing(), dues: [dueAt(f.at + HOUR, { id: ID, what: 'fed', who, fact: came.id })] } : null;
    if (!ASKS.has(f.kind) || f.act!.venue === 'letter' || fed(who, came, f.id, s) || hurtBy(ID, who, came.id, s)) return null;
    // Whoever rode with them was kept standing too.
    const along = inPlace(placeIn(came.where!), s).filter((x) => x !== who && homeOf(x, s) === homeOf(who, s) && f.seenBy.includes(x));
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
