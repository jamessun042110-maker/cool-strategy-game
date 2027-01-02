/** What a place brings in, and what of it goes to its ruler's seat. */
import type { Because, FactId, Int, LineKey, Minute, PersonId, Place, PlaceId, PowerId } from '@holds/contracts';
import { keeps } from '../../usages/common.ts';
import { MONTH, monthOf, YEAR } from '../calendar.ts';
import { recent } from '../ties/asking.ts';
import { isMarket } from '../ties/need.ts';
import { homeOf, wayLoss } from '../travel.ts';
import { daysBetween, ways } from '../ways.ts';
import { awayFrom, besieged, both, headOf, plain, present, type C, type Month, type MonthNumbers } from './common.ts';
import { daysShut } from './siege.ts';
import { harvestAt } from './sky.ts';
import { finished } from './works.ts';

/** How many lived here before everybody who has come, gone or died since that minute. */
const householdsAt = (c: C, p: Place, then: Minute): Int => recent(c.s, p.id, then, 'moved-house', 'starved')
  .reduce((n, f) => n + (f.where === p.id ? f.data.households : -f.data.households), p.households);
/**
 * How many hands were missing in the month that began at `from`, times the minutes they were missing for. Whoever is called on the last day of it takes
 * little from the fields.
 */
function missing(c: C, p: Place, from: Minute): Int {
  let n = awayFrom(p), until = from + MONTH, sum = 0;
  for (const f of recent(c.s, p.id, from, 'stock.drawn')) {
    if (f.data.stock !== 'hands') continue;
    const since = Math.min(until, f.at);
    sum += Math.max(0, n) * (until - since);
    until = since;
    if (f.data.from === p.id) n -= f.data.n;
    if (f.data.to === p.id) n += f.data.n;
  }
  return sum + Math.max(0, n) * (until - from);
}
/**
 * What the fields give on the last day of month 7, less what the hands who were away would have brought in, and a thirtieth for each day under siege. It
 * can be asked again later, so nobody has to keep the number. After the turn of the year the answer is a little high, because children born at home leave
 * no fact.
 */
export function cutOf(m: Month, p: Place, cutAt: Minute): Int {
  const { c, n } = m, month = cutAt + 1 - MONTH, grown = Math.floor((householdsAt(c, p, cutAt) * n.yield * harvestAt(c.mine, cutAt)) / 100);
  const lost = Math.floor((n.awayAtCut * missing(c, p, month) + n.awayAtSowing * missing(c, p, month - 6 * MONTH)) / MONTH);
  return Math.floor((Math.max(0, grown - lost) * (30 - daysShut(m, p, month))) / 30);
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

/** Nobody gets out of a siege or into one, and nothing is brought to a seat where nobody lives. */
function open(c: C, p: Place, id: PlaceId | undefined): Place | null {
  const seat = id && c.mine.places[id];
  return seat && seat !== p && seat.households > 0 && !besieged(c.s, p.id) && !besieged(c.s, seat.id) ? seat : null;
}
/** Where the tenth is taken in the field: is somebody of the ruler's there on the day of the cut? The head, a captain, or whoever has a post of theirs and does not live there. */
export const inTheField = (c: C, p: Place): boolean => keeps(c.s, p.people, 'field-tenth');
export function fetcher(c: C, p: Place, power: PowerId): boolean {
  const { court, war } = c.s.slices, theirs = [...headOf(c.s, power), ...Object.values(war.bands).flatMap((b) => (b.of === power ? [b.captain] : [])), ...Object.values(court.posts).flatMap((j) => (j.of === power && j.who ? [j.who] : []))];
  return present(c.s, p, theirs).some((who) => homeOf(c.s, who) !== p.id);
}
/** The seat of its own ruler, to which a place brings its dues and sends its young families. Null at the seat itself, and for a place that stands alone. */
export const seatOf = (c: C, p: Place): Place | null => open(c, p, p.answersTo ? c.s.slices.rivals.powers[p.answersTo]?.seat : undefined);
/** Who has the tenth of a place: its ruler. The seat of a ruler who stands under another sends its own to the one above, and nothing else. */
export function tenthTo(c: C, p: Place): { power: PowerId; seat: Place } | null {
  const { powers } = c.s.slices.rivals, own = p.answersTo ? powers[p.answersTo] : undefined, power = own?.seat === p.id ? own.under : own?.id;
  const seat = power ? open(c, p, powers[power]?.seat) : null;
  return power && seat ? { power, seat } : null;
}
/** Why a place gives this power anything: it did so within a year, or else because it came in. */
export function custom({ c, at }: Month, p: Place, power: PowerId): FactId[] {
  const came = (id: FactId): boolean => {
    const f = c.s.facts[id];
    return (f?.kind === 'place.joined' || f?.kind === 'place.left') && f.data.to === power;
  };
  const last = recent(c.s, p.id, at - YEAR, 'tenth.paid').find((f) => f.data.to === power)?.id ?? c.mine.kept[p.id]?.filter(came).at(-1);
  return last ? [last] : [];
}
/** What the holder lets go, and why it is no more than that. */
function sent(m: Month, p: Place, power: PowerId, tenths: Int, empty: LineKey | null, seenBy: PersonId[]) {
  const [kind, line] = empty ? ['cannot', empty] as const : tenths < 10 ? ['burden', 'because.tenth-short'] as const : ['habit', 'because.tenth-full'] as const;
  const because: Because = [{ kind, weight: 1, fact: null, fn: null, line }];
  return { ...plain(m, p), by: p.holder, because, cause: custom(m, p, power), seenBy };
}
/**
 * On the last day of month 8 a place brings half of its tenth, less what has been fetched since the cut, or as much of that as it lets go. Where neither
 * cart nor boat gets through nothing goes. The stocks change when Land hears `stock.drawn`, its own as well as everybody else's.
 */
export function payTenth(m: Month, p: Place, power: PowerId, seat: Place, tenths: Int, cutAt = m.at - (m.at % MONTH) - 1): void {
  const { c, n, facts } = m, { s } = c, loss = wayLoss(p.id, seat.id, m.at, s, n);
  const had = recent(s, p.id, cutAt + 1, 'tenth.paid').reduce((sum, f) => sum + (f.act?.say?.about === 's:silver' ? 0 : f.data.sacks), 0);
  const half = Math.floor((tenthOf(cutOf(m, p, cutAt)) * n.drawn) / 100), owed = Math.floor((half * tenths) / 10) - had;
  if (loss === null || owed <= 0) return;
  // Whoever runs the seat or heads one of the two powers sees it come in, if they stand there.
  const seenBy = [...present(s, p, [...both(p), ...headOf(s, p.answersTo)]), ...present(s, seat, [...both(seat), ...headOf(s, power)])];
  const sacks = Math.min(p.stock.grain, owed), lost = Math.floor((sacks * loss) / 1000), fact = sent(m, p, power, tenths, sacks < owed ? 'because.store-empty' : null, seenBy);
  const paid = facts.push({ ...fact, kind: 'tenth.paid', data: { to: power, sacks, due: half - had } }) - 1;
  for (const [part, to] of [[sacks - lost, seat.id], [lost, null]] as const) {
    if (part > 0) facts.push({ ...plain(m, p), kind: 'stock.drawn', data: { from: p.id, stock: 'grain', n: part, to }, cause: [paid], seenBy: fact.seenBy });
  }
}
/**
 * On the last day of each month half of that month's dues go to the ruler's seat in the same way, less what was fetched ahead of time. Silver loses nothing
 * on the way. What did not come is not asked for later. Nobody talks about it: it would be the only news anybody at a seat remembers.
 */
export function payDues(m: Month, p: Place, seat: Place, tenths: Int): void {
  const { at, n } = m, month = monthOf(at), year = at - (at % YEAR);
  const half = (to: Int, tenth = 10): Int => Math.floor((duesTo(p, to, n) * n.drawn * tenth) / 1000);
  const had = recent(m.c.s, p.id, year, 'stock.drawn').reduce((sum, { data }) => sum + (data.from === p.id && data.to === seat.id && data.stock === 'silver' ? data.n : 0), 0);
  // It has just come in, so the chest is never too empty for it.
  const owed = half(month, tenths) - half(month - 1, tenths) - Math.max(0, had - half(month - 1));
  if (owed > 0) m.facts.push({ ...sent(m, p, p.answersTo!, tenths, null, []), kind: 'stock.drawn', data: { from: p.id, stock: 'silver', n: owed, to: seat.id } });
}
