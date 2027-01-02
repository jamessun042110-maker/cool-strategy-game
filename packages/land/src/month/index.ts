/** The last day of a month: silver comes in, whoever is owed something is paid, and in the evening come bread, spoiling, the cut, hunger, works and fire. */
import type { Act, Ctx, Fact, Int, Minute, Outcome, PlaceId, Stock } from '@holds/contracts';
import { MONTH, monthOf } from '../calendar.ts';
import { alive, besieged, both, crisis, living, monthOn, outcome, plain, present, type Month } from './common.ts';
import { mender } from '../../usages/tie.ts';
import { cutOf, duesOf, fetcher, inTheField, payDues, payTenth, seatOf, tenthOf, tenthTo, tolls } from './fields.ts';
import { growth } from './growth.ts';
import { goesShort, hunger, type Hungry } from './hunger.ts';
import { fromTraders } from '../herdsdeeds.ts';
import { drawn } from './camps.ts';
import { townOf } from '../travel.ts';
import { breadUntil, eat } from './siege.ts';
import { finished, works } from './works.ts';

export { refuge } from './hunger.ts';
export { siegeStep } from './siege.ts';
export { harvestAt, skyAhead, skyCame } from './sky.ts';
export { finished, handsOn, priceOf } from './works.ts';

export interface Leanings {
  /**
   * Tenths of what is due that this place sends: 10 in full, 8 wavering, 6 split or held against its will. At the seat of a ruler who stands under another
   * it is what that ruler lets go to the one above.
   */
  tenths(at: PlaceId): Int;
}

/**
 * In the first minute of the last day silver comes in, and every place brings its ruler what is due. During that day War and Court draw the pay out of
 * the stocks at the seats. Like the month step this one draws nothing that leaves a place: stocks change when Land hears the `stock.drawn` it returns.
 */
export function incomeStep(c: Ctx<'land'>, at: Minute, lean: Leanings): Outcome<'land'> {
  const m = monthOn(c, at), { n } = m, month = monthOf(at), places = living(c), users = month <= 9 ? tolls(m, places) : {};
  for (const p of places) {
    const toll = n.toll * (users[p.id] ?? 0), mended = toll > 0 ? mender(c.s, p) : null, half = mended && mended !== p.answersTo ? Math.floor(toll / 2) : 0;
    p.stock.silver += duesOf(p, month, n) + toll - half;
    const theirs = half > 0 ? c.mine.places[c.s.slices.rivals.powers[mended!]!.seat] : undefined;
    if (theirs) theirs.stock.silver += half;
  }
  for (const p of places) {
    const seat = seatOf(c, p), above = month === 8 ? tenthTo(c, p) : null;
    if (seat) payDues(m, p, seat, lean.tenths(p.id));
    if (above && !inTheField(c, p)) payTenth(m, p, above.power, above.seat, lean.tenths(p.id));
  }
  return outcome(m);
}

/** Thrown a month ahead, always with the same dice, so nobody has to keep it. In the first month nothing burns, because nobody could have said so. */
const burns = ({ c, n }: Month, at: PlaceId, month: Int): boolean => month > 0 && c.dice.chance(n.fire, 'fire', at, String(month));

/** For the month that ends at `at`, its last minute, when everybody has been paid: what the guard has eaten does not spoil. */
export function monthStep(c: Ctx<'land'>, at: Minute, lean: Leanings): Outcome<'land'> {
  const m = monthOn(c, at), { n } = m, month = monthOf(at), index = Math.floor(at / MONTH), places = living(c), hungry: Hungry[] = [];
  for (const p of places) {
    const { bread, short, fromStore } = eat(m, p), store = p.stock.grain - fromStore;
    p.larder -= Math.floor((p.larder * n.spoils) / 1000);
    p.stock.grain -= Math.floor((store * (finished(p, 'granary') ? n.spoilsGranary : n.spoils)) / 1000);
    if (month === 7) {
      const cut = cutOf(m, p, at);
      p.stock.grain += tenthOf(cut);
      p.larder += cut - tenthOf(cut);
      const above = inTheField(c, p) ? tenthTo(c, p) : null;
      if (above && fetcher(c, p, above.power)) payTenth(m, p, above.power, above.seat, lean.tenths(p.id), at);
    }
    if (goesShort(short, bread, n)) hungry.push({ p, sacks: short, bread });
    if (burns(m, p.id, index + 1)) m.facts.push({ ...plain(m, p), kind: 'sign', data: { line: 'sign.fire' } });
    if (!burns(m, p.id, index)) continue;
    p.larder -= Math.floor((p.larder * n.fireLarder) / 100);
    p.stock.grain -= Math.floor(((p.stock.grain - fromStore) * n.fireStore) / 100);
    m.facts.push({ ...plain(m, p), kind: 'fire', data: null, charges: [crisis(both(p))] });
  }
  works(m, places, month);
  // Only now does everybody know who has bread to share.
  hunger(m, hungry);
  if (month === 12) growth(m, (id) => lean.tenths(id));
  return outcome(m);
}

/**
 * On day 20 every holder looks into the larders, and shares out of the store what will be missing by the end of the month. If the holder is away the voice
 * does it, because nobody sees into a larder from afar. The leader decides alone. Inside a siege the store is open to everybody as it is.
 */
export function lookIn(c: Ctx<'land'>, at: Minute): Act[] {
  const m = monthOn(c, at), { leader } = c.s.slices.court, acts: Act[] = [];
  for (const p of living(c)) {
    if (besieged(c.s, p.id)) continue;
    const missing = Math.min(breadUntil(m, p, 30) - p.larder, p.stock.grain), by = present(c.s, p).find((x) => x !== leader && alive(c.s, x));
    if (missing <= 0 || !by || p.holder === leader || !alive(c.s, p.holder)) continue;
    acts.push({
      by, verb: 'share', to: [], venue: 'hall', at: p.id, before: [], about: 's:grain', say: null,
      give: [{ that: 'gets', who: p.id, what: 's:grain', n: missing }], want: [], until: null, cause: [],
    });
  }
  return acts;
}

/** The only place where a stock is drawn, whoever made the fact. */
export function heard(f: Fact, c: Ctx<'land'>): void {
  if (f.kind === 'stock.brought') {
    // What riders bring home from a field or a raid. Their own part went to them before, so this is the ruler's.
    const { to, got } = f.data, home = c.mine.places[townOf(to)];
    for (const [stock, n] of Object.entries(got) as [Stock, Int][]) {
      if (c.mine.city && stock !== 'grain' && stock !== 'silver' && stock !== 'hands') drawn(c, to, stock, n, 'house');
      else if (home) home.stock[stock] = (home.stock[stock] ?? 0) + n;
    }
    return;
  }
  if (f.kind !== 'stock.drawn') return;
  const { from, to, stock, n } = f.data, source = c.mine.places[from], goal = to === null ? undefined : c.mine.places[to];
  if (c.mine.city && stock !== 'grain' && stock !== 'silver' && stock !== 'hands') {
    // A present to a whole land goes to those who have least, one to somebody at home goes to their tents, and what is due comes from everybody's herd. All else is the house's of whoever runs the place.
    const gift = from === to || f.act?.say?.aim === 'feed' || (f.act?.verb === 'share' && f.act.give.some((g) => g.who === to)), due = f.act?.say?.aim === 'collect' || f.act?.verb === 'call';
    if (!fromTraders(from)) drawn(c, from, stock, -n, due ? 'all' : 'house');
    if (to !== null) drawn(c, to, stock, n, gift ? 'poorest' : 'house');
    return;
  }
  if (source) source.stock[stock] = Math.max(0, (source.stock[stock] ?? 0) - n);
  if (goal) goal.stock[stock] = (goal.stock[stock] ?? 0) + n;
}
