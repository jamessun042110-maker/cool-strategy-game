/** Somebody who opens an old copy whenever it matters: tries an act, looks how things stand two months later, and tries two others before settling. */
import type { Act, Int, Kernel, State, View } from '@holds/contracts';
import { diceOf } from '@holds/whole';
import { DAY } from './campaign.ts';
import { held } from './score.ts';
import { later, other } from './twins.ts';

const SERIOUS: readonly Act['verb'][] = ['order', 'call', 'swear', 'share', 'judge', 'yield', 'appoint', 'threaten'];
/** What somebody looking at a map would call better: more households, then more men, then fuller stores. */
function worth(s: State): Int {
  const { households } = held(s), own = s.slices.rivals.powers, me = s.slices.court.leader, mine = Object.values(own).find((p) => p.head === me)?.id;
  const men = Object.values(s.slices.war.bands).reduce((n, b) => n + (b.of === mine ? b.men : 0), 0), stock = Object.values(s.slices.land.places).reduce((n, p) => n + (p.answersTo === mine ? p.stock.grain + 4 * p.stock.silver : 0), 0);
  return households * 1000 + men * 200 + stock;
}
/** For `Plan.second`. One serious act in so many days is tried three times, because an old copy costs a real person's evening as well. */
export function rewinds(k: Kernel, seed: Int, every: Int = 45, ahead: Int = 60): (s: State, v: View, act: Act) => Act {
  const dice = diceOf(seed ^ 0x4e3);
  let last = -every, nth = 0;
  return (s, v, act) => {
    const day = Math.floor(v.now / DAY);
    if (day < last + every || !(SERIOUS.includes(act.verb) || (act.verb === 'go' && act.say !== null))) return act;
    last = day;
    const tries = [act, ...(['somebody else', 'something else'] as const).map((how) => other(k, s, act, how, dice, `again/${nth++}`)).filter((x): x is Act => !!x)];
    return tries.map((x) => ({ x, n: worth(later(k, s, x, ahead)) })).sort((a, b) => b.n - a.n)[0]!.x;
  };
}
