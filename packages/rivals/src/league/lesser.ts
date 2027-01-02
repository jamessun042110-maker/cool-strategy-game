/** Rulers who answer to another ruler: how they come under, and how they go. What one of them pays is Land's, and who they bring is War's. */
import type { Fact, FactOf, PersonId, Power } from '@holds/contracts';
import { headed, nothing, YEAR, type C, type Out } from '../half.ts';
import { realm } from './house.ts';
import { alive, lately, may, turned } from './words.ts';

/** Somebody has given themselves up with everything that answers to them. They go on ruling it, under whoever they gave it to. Nobody answers to somebody who answers to somebody else. */
export function gaveIn(f: FactOf<'yielded'>, c: C): Out {
  const { powers } = c.mine, me = f.data.place === null && f.by ? headed(powers, f.by) : null, to = powers[f.data.to];
  if (!me || !to || to.id === me.id) return nothing(c);
  for (const w of Object.values(powers)) if (w.under === me.id) w.under = null;
  me.under = to.under ?? to.id;
  return nothing(c);
}
/** One of the two has said to the other that it is over, and now the other knows. It is said about the lesser one's own power, so that no treaty is meant by it. */
export function goes(who: PersonId, f: FactOf<'said'>, c: C): Out {
  const a = f.act;
  if (a?.verb !== 'refuse' || !a.to.includes(who) || !a.about?.startsWith('w:')) return nothing(c);
  const one = headed(c.mine.powers, a.by), other = headed(c.mine.powers, who);
  for (const [low, high] of [[one, other], [other, one]]) if (low && high && low.under === high.id && a.about === low.id) low.under = null;
  return nothing(c);
}
/** Whoever has lost their last place has nobody under them any more. */
export function gone(f: Fact, c: C): Out {
  const from = turned(f)?.from, under = from ? Object.values(c.mine.powers).filter((w) => w.under === from) : [];
  if (from && under.length > 0 && realm(c, { id: from }).length === 0) for (const w of under) w.under = null;
  return nothing(c);
}
/** Once a year, and when somebody new rules over them, they ask themselves whether they would rather answer to nobody. In the first year after they gave in nobody does. */
export function weighs(w: Power, c: C, anew = false): Out {
  const over = w.under ? c.mine.powers[w.under] : null, who = w.head, out = nothing(c);
  if (!over || !who) return out;
  if (who === c.s.slices.court.leader || !over.head || !alive(c, who) || (!anew && since(c, who, over) > c.s.slices.time.now - YEAR)) return out;
  const { land, mind } = c.ask, holds = mind.hold(who, over.id, land.ties(who, over.id, c.s), land.burdens(who, over.id, c.s), land.doors(who, c.s), [], c.s);
  if (holds.margin >= 0) return out;
  const v = c.view(who), f = may(v, 'refuse', 'table', over.head, w.id) ?? may(v, 'refuse', 'letter', over.head, w.id);
  if (f) out.acts.push({ by: who, verb: 'refuse', to: [over.head], venue: f.venue, at: f.at, before: [], about: w.id, say: null, give: [], want: [], until: null, cause: holds.because.flatMap((r) => r.fact ?? []) });
  return out;
}
/** When they gave in. Whoever was under somebody from the beginning has the first year of the world for it. */
const since = (c: C, who: PersonId, over: Power): number => { for (const f of lately(c, who, 0)) if (f.kind === 'yielded' && f.by === who && f.data.place === null && f.data.to === over.id) return f.at; return 0; };
