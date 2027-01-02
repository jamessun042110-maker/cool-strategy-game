/** What is eaten, at the end of a month and inside a siege every five days. */
import type { Because, FactOf, Int, Minute, Outcome, Place } from '@holds/contracts';
import { DAY, MONTH, monthOf } from '../calendar.ts';
import { recent } from '../ties/asking.ts';
import { townOf } from '../travel.ts';
import { besieged, breadOf, inSiege, living, monthOn, outcome, plain, SIEGE, type C, type Month } from './common.ts';
import { goesShort, hunger, type Hungry } from './hunger.ts';

/** The counts in a place between two minutes, the newest first, with those of this very evening. */
function meals({ c, facts }: Month, p: Place, from: Minute, to: Minute): Pick<FactOf<'stock.drawn'>, 'at' | 'because'>[] {
  const now = facts.filter((f) => f.kind === 'stock.drawn' && f.where === p.id);
  return [...now, ...recent(c.s, p.id, from, 'stock.drawn')].filter((f) => inSiege(f) && f.at >= from && f.at <= to);
}
/** On how many days of a month they were shut in. */
export const daysShut = (m: Month, p: Place, from: Minute): Int => meals(m, p, from, from + MONTH - 1).reduce((sum, f) => sum + f.because![0].weight, 0);

const dayOf = (at: Minute): Int => Math.floor((at % MONTH) / DAY) + 1;
/** The last day of this month up to which their bread has been counted. 0: they eat at the end of the month, like everybody else. */
function counted(m: Month, p: Place): Int {
  const last = meals(m, p, m.at - (m.at % MONTH), m.at)[0];
  return last ? dayOf(last.at) : 0;
}
/** What the people here will still have eaten by the evening of some day. */
export function breadUntil(m: Month, p: Place, day: Int): Int {
  const all = breadOf(p, monthOf(m.at), m.n);
  return Math.floor((all * day) / 30) - Math.floor((all * counted(m, p)) / 30);
}
export interface Eaten { bread: Int; short: Int; /** What this evening's count takes out of the store as soon as Land hears of it. */ fromStore: Int }
/**
 * Bread for all days of this month that have not been counted yet. Outside a siege it comes out of the larders alone. Inside one the garrison eats too, and
 * the store is open to everybody.
 */
export function eat(m: Month, p: Place): Eaten {
  const { c: { s }, at, facts } = m, siege = s.slices.war.sieges.find((x) => x.at === p.id), today = dayOf(at), home = breadUntil(m, p, today);
  if (!siege) {
    const short = Math.max(0, home - p.larder);
    p.larder = Math.max(0, p.larder - home);
    return { bread: home, short, fromStore: 0 };
  }
  const days = Math.min(today - counted(m, p), Math.floor((at - siege.since) / DAY) + 1);
  const men = Object.values(s.slices.war.bands).reduce((sum, b) => sum + (typeof b.at === 'string' && townOf(b.at) === p.id && b.of === p.answersTo ? b.men : 0), 0);
  const full = home + Math.floor((men * days) / 30), bread = siege.halfRations ? Math.ceil(full / 2) : full;
  const missing = Math.max(0, bread - p.larder), fromStore = Math.min(missing, p.stock.grain), set = recent(s, p.id, siege.since - DAY, 'siege.set')[0]?.id ?? null;
  p.larder = Math.max(0, p.larder - bread);
  const because: Because = [{ kind: 'habit', weight: days, fact: set, fn: null, line: SIEGE }];
  facts.push({ ...plain(m, p), kind: 'stock.drawn', data: { from: p.id, stock: 'grain', n: fromStore, to: null }, because, cause: set ? [set] : [], seenBy: [] });
  return { bread, short: missing - fromStore, fromStore };
}

/** At the end of day 5, 10, 15, 20 and 25. The month step does the same for the last five days. */
export function siegeStep(c: C, at: Minute): Outcome<'land'> {
  const m = monthOn(c, at), hungry: Hungry[] = [];
  for (const p of living(c)) {
    if (!besieged(c.s, p.id)) continue;
    const { bread, short } = eat(m, p);
    if (goesShort(short, bread, m.n)) hungry.push({ p, sacks: short, bread });
  }
  hunger(m, hungry);
  return outcome(m);
}
