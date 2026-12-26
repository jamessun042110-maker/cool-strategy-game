/** The last day of a month: bread, spoiling, dues, the cut, hunger, works, a fire, what is sent to a seat, and once a year growth. */
import type { Act, Ctx, Fact, Int, Minute, Outcome, PlaceId } from '@holds/contracts';
import { MONTH, monthOf } from '../calendar.ts';
import { alive, both, crisis, living, monthNumbers, monthOn, outcome, plain, present, rations } from './common.ts';
import { cutOf, duesOf, payDues, paysTo, payTenth, tenthOf, tolls } from './fields.ts';
import { growth } from './growth.ts';
import { goesShort, hunger, type Hungry } from './hunger.ts';
import { finished, works } from './works.ts';

export { refuge, siegeStep } from './hunger.ts';
export { harvestAt, skyAhead, skyCame, type Weather } from './sky.ts';
export { finished, priceOf } from './works.ts';

export interface Leanings {
  /** Tenths of what is due that this place sends: 10 in full, 8 wavering, 6 split or held against its will. */
  tenths(at: PlaceId): Int;
}

/**
 * For the month that ends at `at`. The guard's sacks are drawn before it, because what they have eaten does not spoil, and the silver after it, out of
 * the month's dues. The step itself draws nothing: stocks change when Land hears the `stock.drawn` it returns.
 */
export function monthStep(c: Ctx<'land'>, at: Minute, lean: Leanings): Outcome<'land'> {
  const m = monthOn(c, at), { n } = m, month = monthOf(at), places = living(c), hungry: Hungry[] = [];
  const pay = month <= 9 ? tolls(m, places) : {};

  for (const p of places) {
    const bread = rations(c, p, month, n), short = bread - p.larder;
    p.larder = Math.max(0, -short);
    p.larder -= Math.floor((p.larder * n.spoils) / 1000);
    p.stock.grain -= Math.floor((p.stock.grain * (finished(p, 'granary') ? n.spoilsGranary : n.spoils)) / 1000);
    p.stock.silver += duesOf(p, month, n) + n.toll * (pay[p.id] ?? 0);
    if (month === 7) {
      const cut = cutOf(m, p, at);
      p.stock.grain += tenthOf(cut);
      p.larder += cut - tenthOf(cut);
    }
    if (goesShort(short, bread, n)) hungry.push({ p, sacks: short });
    if (!c.dice.chance(n.fire, 'fire', p.id, String(Math.floor(at / MONTH)))) continue;
    p.larder -= Math.floor((p.larder * n.fireLarder) / 100);
    p.stock.grain -= Math.floor((p.stock.grain * n.fireStore) / 100);
    m.facts.push({ ...plain(m, p), kind: 'fire', data: null, charges: [crisis(both(p))] });
  }
  // What is sent is reckoned before anybody moves away, from those who brought in the cut.
  if (month === 8 || month === 11) for (const p of places) {
    const seat = paysTo(c, p);
    if (seat) (month === 8 ? payTenth : payDues)(m, p, seat, lean.tenths(p.id));
  }
  works(m, places, month);
  // Only now does everybody know who has bread to share.
  hunger(m, hungry);
  if (month === 12) growth(m, (id) => lean.tenths(id));
  return outcome(m);
}

/**
 * On day 20 every holder looks into the larders, and shares out of the store what will be missing by the end of the month. If the holder is away the voice
 * does it, because an act at home would call the holder back from wherever they are. The leader decides alone.
 */
export function lookIn(c: Ctx<'land'>, at: Minute): Act[] {
  const n = monthNumbers(c.tune), { leader } = c.s.slices.court, acts: Act[] = [];
  for (const p of living(c)) {
    const missing = Math.min(rations(c, p, monthOf(at), n) - p.larder, p.stock.grain), by = present(c.s, p).find((x) => x !== leader && alive(c.s, x));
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
  if (f.kind !== 'stock.drawn') return;
  const { from, to, stock, n } = f.data, source = c.mine.places[from], goal = to === null ? undefined : c.mine.places[to];
  if (source) source.stock[stock] = Math.max(0, source.stock[stock] - n);
  if (goal) goal.stock[stock] += n;
}
