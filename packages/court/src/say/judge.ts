/** What a judgement does. Mind says how it is taken, and here it is carried out. */
import type { Fact, FactId, PersonId, PlaceId } from '@holds/contracts';
import { add, alive, base, type C, headOf, isPerson, nothing, once, type Out, personOf, placeOf, plain, postsOf, seatOf } from '../look.ts';
import { dies } from '../life/house.ts';
import { goes, loses, stationOf } from './posts.ts';

const stockOf = (x: string | null): 'silver' | 'grain' | 'hands' | null => (x === 's:silver' ? 'silver' : x === 's:grain' ? 'grain' : x === 's:hands' ? 'hands' : null);
/** Whoever is judged pays, gives back a post, goes away or dies, and whoever was wronged gets what was named for them out of the judge's store. */
export function carriedOut(f: Fact, c: C): Out {
  const out = nothing(c), a = f.act, s = c.s, cause: FactId[] = [f.id], seen = f.seenBy;
  if (!a || !f.by) return out;
  const store = seatOf(f.by, s), left = { ...(s.slices.land.places[store]?.stock ?? { silver: 0, grain: 0, hands: 0 }) };
  const carry = (from: PlaceId, to: PlaceId | null, stock: 'silver' | 'grain' | 'hands', n: number, who: PersonId): void => {
    if (n > 0 && from !== to) out.facts.push({ ...plain(c, from, cause), kind: 'stock.drawn', by: f.by, who: [who], act: a, data: { from, stock, n, to }, seenBy: seen.filter((x) => placeOf(x, s) === from) });
  };
  /** Whoever dies by it does nothing else because of it. */
  const doomed = new Set<string>(a.want.filter((g) => g.that === 'dies').map((g) => g.who));
  for (const g of a.want) {
    if (!isPerson(g.who) || !f.who.includes(g.who) || !alive(g.who, s) || (doomed.has(g.who) && g.that !== 'dies')) continue;
    const who = g.who, stock = stockOf(g.what), own = stationOf(who, s), place = s.slices.land.places[own];
    if (g.that === 'dies') add(out, dies([who], 'violence', placeOf(who, s), cause, c, f.by));
    else if (g.that === 'is-away') {
      for (const p of postsOf(who, s)) if (p.of === headOf(f.by, s)?.id) add(out, loses(p.id, who, f.id, cause, c, seen, false));
      const to = awayFrom(who, store, c);
      if (to) { c.mine.people[who]!.home = to; if (placeOf(who, s) !== null) out.acts.push(goes(who, to, cause)); }
    } else if (g.that === 'loses' && g.what?.startsWith('j:')) add(out, loses(g.what as `j:${string}`, who, f.id, cause, c, seen));
    // Only whoever holds a place has a store to pay from. What others pay is a coin or two, and nobody counts it.
    else if (stock && (g.that === 'pays' || g.that === 'loses') && place?.holder === who) carry(own, store, stock, Math.min(g.n ?? 1, place.stock[stock]), who);
  }
  for (const g of a.give) {
    const stock = stockOf(g.what);
    if (!stock || g.that !== 'gets' || !isPerson(g.who) || !alive(g.who, s)) continue;
    const n = Math.min(g.n ?? 1, left[stock]), home = base(personOf(g.who, s)!.home), at = s.slices.land.places[home];
    left[stock] -= n;
    carry(store, at && home !== store && (at.holder === g.who || at.voice === g.who) ? home : null, stock, n, g.who);
  }
  return out;
}
/** Where somebody goes who may not stay: to kin, to where they have a trade, or to the next place that answers to somebody else. */
function awayFrom(who: PersonId, seat: PlaceId, c: C): PlaceId | null {
  const s = c.s, own = s.slices.land.places[seat]?.answersTo ?? null, fits = (x: PlaceId | null | undefined): x is PlaceId => !!x && x !== seat && !!s.slices.land.places[x];
  const other = s.slices.mind.cards[who]?.elsewhere.map((x) => (x.startsWith('w:') ? s.slices.rivals.powers[x as `w:${string}`]?.seat : x as PlaceId)), kin = personOf(who, s)!.kin.filter((k) => alive(k.who, s)).map((k) => base(personOf(k.who, s)!.home));
  const near = s.slices.land.roads.flatMap((r) => (r.a === seat ? [r.b] : r.b === seat ? [r.a] : [])).sort();
  return once([base(personOf(who, s)!.home), ...(other ?? []), ...kin, ...near.filter((x) => s.slices.land.places[x]?.answersTo !== own), ...near]).find(fits) ?? null;
}
