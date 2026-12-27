/** The four places round the town the player is woken in. One master is ill, and his second place hangs on his word alone. */
import type { Int, PlaceId } from '@holds/contracts';
import { DAY } from '../calendar.ts';
import type { Realm } from '../region/realms.ts';
import { daysBetween, ways } from '../ways.ts';
import { ago, goal, once } from './past.ts';
import type { Ruler, Table } from './rulers.ts';

const Y = 360;
/** The ill master falls, or gets up again, on one of these days. */
const TURNS: [Int, Int] = [30, 60];

/** Whoever had the second place before him. It has to be somebody within four days who is not the player, because that is its other door. */
function lordOf(t: Table, second: PlaceId, not: Realm): Realm {
  const w = ways(t.c.mine), far = (r: Realm): Int => Math.min(...r.places.map((id) => daysBetween(w, id, second)));
  return t.country.realms.filter((r) => r !== not && r.size !== 'you' && r.id !== not.under && r.under !== not.id).sort((a, b) => far(a) - far(b) || (a.id < b.id ? -1 : 1))[0]!;
}

export function start(t: Table, master: Ruler): { at: Int; to: 'court'; what: string; data: string } {
  const { c, past, roll, country } = t, second = c.mine.places[country.near[1]]!, { head, seat } = master, folk = master.folk([second]);
  // First it left somebody else for that one, and then it changed its mind. So it is known that he takes places in, and he has not forgotten this one.
  const lord = lordOf(t, second.id, master.r), days = roll(3 * Y, 6 * Y, 'start', 'came'), who = once([second.holder, second.voice]);
  const before = t.country.realms.find((r) => r.id !== lord.id && r.id !== master.r.id && r.size !== 'you')!;
  const his = past.add(ago(days + roll(Y, 3 * Y, 'start', 'before')), 'place.left', { where: second.id, by: second.holder, who, data: { from: before.id, to: lord.id }, seenBy: folk });
  const came = past.add(ago(days), 'place.left', { where: second.id, by: second.holder, who, data: { from: lord.id, to: master.r.id }, seenBy: once([head], folk) }, his);
  t.since[second.id] = days;
  for (const one of who) master.owedOath(second, one, roll(40, 200, 'start', 'swore'), came);
  past.add(ago(roll(9, 24, 'start', 'ill'), 6), 'body.fever', { where: seat.id, who: [head], seenBy: once(master.folk([seat]), [second.holder]) });
  return { at: roll(...TURNS, 'start', 'turn') * DAY + 180, to: 'court', what: 'body.turn', data: head };
}
