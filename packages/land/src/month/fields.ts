/** What a place brings in, and what of it goes to its ruler's seat. */
import type { Because, FactId, Int, LineKey, Minute, Place, PlaceId } from '@holds/contracts';
import { MONTH, YEAR } from '../calendar.ts';
import { recent } from '../ties/asking.ts';
import { isMarket } from '../ties/need.ts';
import { cartLoss } from '../travel.ts';
import { daysBetween, ways } from '../ways.ts';
import { besieged, both, headOf, plain, present, type C, type Month, type MonthNumbers } from './common.ts';
import { harvestAt } from './sky.ts';
import { finished } from './works.ts';

/** How many lived here before everybody who has come, gone or died since that minute. */
const householdsAt = (c: C, p: Place, then: Minute): Int => recent(c.s, p.id, then, 'moved-house', 'starved')
  .reduce((n, f) => n + (f.where === p.id ? f.data.households : -f.data.households), p.households);
/** How many hands were away then: those who are away now, less those who were called since, and those who have come home. */
function awayAt(c: C, p: Place, then: Minute): Int {
  let n = p.households - p.stock.hands;
  for (const f of recent(c.s, p.id, then + 1, 'stock.drawn')) {
    if (f.data.stock !== 'hands') continue;
    if (f.data.from === p.id) n -= f.data.n;
    if (f.data.to === p.id) n += f.data.n;
  }
  return Math.max(0, n);
}
/**
 * What the fields give on the last day of month 7. It can be asked again later, so nobody has to keep the number. After the turn of the year the answer
 * is a little high, because children born at home leave no fact.
 */
export function cutOf({ c, n }: Month, p: Place, cutAt: Minute): Int {
  if (c.s.slices.war.sieges.some((x) => x.at === p.id && x.since <= cutAt)) return 0;
  const grown = Math.floor((householdsAt(c, p, cutAt) * n.yield * harvestAt(c.mine, cutAt)) / 100);
  return Math.max(0, grown - n.awayAtCut * awayAt(c, p, cutAt) - n.awayAtSowing * awayAt(c, p, cutAt - 6 * MONTH));
}
export const tenthOf = (cut: Int): Int => Math.floor(cut / 10);

/** What a place has paid in dues from the first month of the year to the end of this one. Counted like this, no silver is lost by rounding. */
const duesTo = (p: Place, month: Int, n: MonthNumbers): Int => Math.floor((p.households * month) / (isMarket(p, n.marketHouseholds) ? n.duesMarket : n.duesElsewhere));
export const duesOf = (p: Place, month: Int, n: MonthNumbers): Int => duesTo(p, month, n) - duesTo(p, month - 1, n);

/** The nearest of some places, the first by id if two are as near. */
function nearest(c: C, from: Place, among: Place[], within: Int): Place | null {
  const w = ways(c.mine);
  let best: Place | null = null, days = within + 1;
  for (const p of among) {
    const d = daysBetween(w, from.id, p.id);
    if (d < days) { best = p; days = d; }
  }
  return best;
}
/**
 * How many places pay at each crossing: all for whom it is the nearest market. A crossing without a bridge loses them to a bridge within a day's way.
 * `places` in order of id.
 */
export function tolls({ c, n }: Month, places: Place[]): Partial<Record<PlaceId, Int>> {
  const pay: Partial<Record<PlaceId, Int>> = {}, markets = places.filter((p) => isMarket(p, n.marketHouseholds)), bridges = places.filter((p) => finished(p, 'bridge'));
  for (const p of places) {
    const market = markets.includes(p) ? null : nearest(c, p, markets, 90);
    if (market?.gift !== 'crossing') continue;
    const at = nearest(c, market, bridges, n.bridgeReachDays) ?? market;
    pay[at.id] = (pay[at.id] ?? 0) + 1;
  }
  return pay;
}

/** The seat this place pays to. Null if it stands alone, is the seat itself, or if nobody lives at the seat, or gets out of the one or into the other. */
export function paysTo(c: C, p: Place): Place | null {
  const id = p.answersTo && c.s.slices.rivals.powers[p.answersTo]?.seat, seat = id ? c.mine.places[id] : undefined;
  return seat && seat !== p && seat.households > 0 && !besieged(c.s, p.id) && !besieged(c.s, seat.id) ? seat : null;
}
/** Why a place gives its ruler anything: it did so within a year, or else because it came in. */
export function custom({ c, at }: Month, p: Place): FactId[] {
  const came = (id: FactId): boolean => {
    const f = c.s.facts[id];
    return (f?.kind === 'place.joined' || f?.kind === 'place.left') && f.data.to === p.answersTo;
  };
  const last = recent(c.s, p.id, at - YEAR, 'tenth.paid').find((f) => f.data.to === p.answersTo)?.id ?? c.mine.kept[p.id]?.filter(came).at(-1);
  return last ? [last] : [];
}
/** What the holder lets go, and why it is no more than that. Whoever runs the seat or heads the power sees it come in, if they stand there. */
function sent(m: Month, p: Place, seat: Place, tenths: Int, empty: LineKey | null) {
  const { s } = m.c, [kind, line] = empty ? ['cannot', empty] as const : tenths < 10 ? ['burden', 'because.tenth-short'] as const : ['habit', 'because.tenth-full'] as const;
  const because: Because = [{ kind, weight: 1, fact: null, fn: null, line }];
  return { ...plain(m, p), by: p.holder, because, cause: custom(m, p), seenBy: [...present(s, p), ...present(s, seat, [...both(seat), ...headOf(s, p)])] };
}
/**
 * At the end of month 8 the ruler's half of the tenth goes to the seat, less what has been fetched since the cut, or as much of it as the place
 * lets go. Where no cart gets through nothing goes. The stocks change when Land hears `stock.drawn`, its own as well as everybody else's.
 */
export function payTenth(m: Month, p: Place, seat: Place, tenths: Int): void {
  const { c, n, facts } = m, cutAt = m.at - MONTH, loss = cartLoss(p.id, seat.id, m.at, c.s, n);
  const had = recent(c.s, p.id, cutAt + 1, 'tenth.paid').reduce((sum, f) => sum + (f.act?.say?.about === 's:silver' ? 0 : f.data.sacks), 0);
  const half = Math.floor((tenthOf(cutOf(m, p, cutAt)) * n.drawn) / 100), owed = Math.floor((half * tenths) / 10) - had;
  if (loss === null || owed <= 0) return;
  const sacks = Math.min(p.stock.grain, owed), lost = Math.floor((sacks * loss) / 1000), fact = sent(m, p, seat, tenths, sacks < owed ? 'because.store-empty' : null);
  const paid = facts.push({ ...fact, kind: 'tenth.paid', data: { to: p.answersTo!, sacks, due: half - had } }) - 1;
  for (const [part, to] of [[sacks - lost, seat.id], [lost, null]] as const) {
    if (part > 0) facts.push({ ...plain(m, p), kind: 'stock.drawn', data: { from: p.id, stock: 'grain', n: part, to }, cause: [paid], seenBy: fact.seenBy });
  }
}
/** After the accounts of midwinter half of the year's dues follow, in the same way. Silver needs no cart. */
export function payDues(m: Month, p: Place, seat: Place, tenths: Int): void {
  const half = Math.floor((duesTo(p, 12, m.n) * m.n.drawn) / 100);
  const had = recent(m.c.s, p.id, m.at - YEAR + 1, 'stock.drawn').reduce((sum, { data }) => sum + (data.from === p.id && data.to === seat.id && data.stock === 'silver' ? data.n : 0), 0);
  const owed = Math.floor((half * tenths) / 10) - had, n = Math.min(p.stock.silver, owed);
  if (n > 0) m.facts.push({ ...sent(m, p, seat, tenths, n < owed ? 'because.chest-empty' : null), kind: 'stock.drawn', data: { from: p.id, stock: 'silver', n, to: seat.id } });
}
