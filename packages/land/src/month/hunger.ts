/** What happens when the larders do not feed everybody: families leave, and in the end people starve. */
import type { FactId, Int, Minute, Outcome, PersonId, Place, PowerId } from '@holds/contracts';
import { DAY, isWinter, MONTH, monthOf, YEAR } from '../calendar.ts';
import { recent } from '../ties/asking.ts';
import { townOf } from '../travel.ts';
import { daysBetween, ways } from '../ways.ts';
import { besieged, both, headOf, living, monthOn, move, outcome, plain, present, pressed, rations, settle, type C, type Month, type MonthNumbers } from './common.ts';

export interface Hungry { p: Place; sacks: Int }
/** Below this only a few tables are bare, and neighbours see to them. */
export const goesShort = (sacks: Int, bread: Int, n: MonthNumbers): boolean => sacks > 0 && sacks * 100 >= bread * n.shortFrom;

/** The nearest place within some days that has bread for a month for its own people and for these. `not`: they never go to whoever burned their homes. */
export function refuge(c: C, from: Place, households: Int, at: Minute, n: Pick<MonthNumbers, 'leaveDays' | 'eats'>, not: PowerId | null = null): Place | null {
  const w = ways(c.mine, isWinter(at) ? 'winter' : 'summer');
  let best: Place | null = null, days = n.leaveDays + 1;
  for (const p of living(c)) {
    const d = daysBetween(w, from.id, p.id);
    if (p === from || d >= days || (not !== null && p.answersTo === not) || besieged(c.s, p.id)) continue;
    if (p.larder + p.stock.grain < (p.households + households) * n.eats) continue;
    best = p;
    days = d;
  }
  return best;
}

/** What had emptied the larders and the store: whatever took the most bread within a year, a fire, a bad cut, a siege. */
function emptiedBy({ c: { s }, at, n }: Month, p: Place): FactId[] {
  // In month 7 they still eat last year's cut, because the new one comes in on the evening of the last day.
  const since = at - YEAR - DAY, took: { id: FactId; sacks: Int }[] = [];
  for (const { id, data } of recent(s, p.id, since, 'stock.drawn')) {
    if (data.from === p.id && data.stock !== 'silver') took.push({ id, sacks: data.n * (data.stock === 'hands' ? n.awayAtCut : 1) });
  }
  // What was shared out to another place is listed under whoever gave it.
  for (const f of [...both(p), ...headOf(s, p)].flatMap((who) => recent(s, who, since, 'shared'))) {
    if (f.act?.at === p.id && f.where !== p.id) took.push({ id: f.id, sacks: f.act.give.reduce((sum, g) => sum + (g.what === 's:grain' ? g.n ?? 0 : 0), 0) });
  }
  const most = took.filter((x) => x.sacks > 0).sort((a, b) => b.sacks - a.sacks)[0];
  const cut = [s.slices.court.leader, ...both(p)].flatMap((who) => recent(s, who, since, 'sky.bad-harvest')).find((f) => f.at < at - DAY);
  const siege = besieged(s, p.id) ? recent(s, p.id, since, 'siege.set')[0] : undefined;
  return [most, recent(s, p.id, since, 'fire')[0], cut, siege].flatMap((f) => (f ? [f.id] : []));
}
/** Two grown people with a name who were at home, if there are any. Court buries them. */
function dead({ c, at }: Month, p: Place): PersonId[] {
  const { people, leader } = c.s.slices.court, got: PersonId[] = [];
  const grown = Object.values(people).filter((x) => townOf(x.home) === p.id && x.dead === null && x.born <= at - 16 * YEAR).map((x) => x.id);
  const here = present(c.s, p, grown).filter((x) => x !== leader && x !== p.holder && x !== p.voice).sort((a, b) => (a < b ? -1 : 1));
  while (got.length < 2 && here.length > 0) got.push(...here.splice(c.dice.int(0, here.length - 1, 'starved', p.id, String(at), String(got.length)), 1));
  return got;
}
const some = (p: Place, perCent: Int): Int => Math.max(1, Math.floor((p.households * perCent) / 100));

/** The first month families leave, if somebody near has bread. The second month, or if nobody has, people die. */
export function hunger(m: Month, hungry: Hungry[]): void {
  const { c, at, n, facts } = m;
  for (const { p, sacks } of hungry) {
    const again = recent(c.s, p.id, at - MONTH, 'store.short').length > 0;
    const short = facts.push({ ...plain(m, p), kind: 'store.short', data: { sacks }, charges: [pressed(both(p), 'S', 3)], cause: emptiedBy(m, p) }) - 1;
    const go = some(p, n.leave), to = besieged(c.s, p.id) ? null : refuge(c, p, go, at, n);
    if (to) move(m, p, to, go, [short]);
    if ((to && !again) || p.households === 0) continue;
    const households = some(p, n.starve);
    settle(p, -households);
    facts.push({ ...plain(m, p), kind: 'starved', who: dead(m, p), data: { households }, charges: [pressed(both(p), 'S', 3), pressed(both(p), 'T', 2)], cause: [short] });
  }
}

/**
 * Inside a siege hunger is felt every five days, at the end of day 5, 10, 15, 20 and 25. Bread is taken out of the larders on the last day of the month
 * as everywhere, so here the step only looks whether larders and store together would have lasted until today.
 */
export function siegeStep(c: C, at: Minute): Outcome<'land'> {
  const m = monthOn(c, at), gone = Math.floor((at % MONTH + 1) / DAY), hungry: Hungry[] = [];
  for (const p of living(c)) {
    if (!besieged(c.s, p.id)) continue;
    const bread = Math.floor((rations(c, p, monthOf(at), m.n) * gone) / 30), sacks = bread - p.larder - p.stock.grain;
    if (goesShort(sacks, bread, m.n)) hungry.push({ p, sacks });
  }
  hunger(m, hungry);
  return outcome(m);
}
