import type { Int, PersonId, PlaceId } from '@holds/contracts';
import { ANIMALS, herds, move, quartersOf, worth } from './herds.ts';
import { div } from './numbers.ts';
import { disputes } from './disputes.ts';
import { byHand, crafts, craftsOf, ridersOf, skill, tentsOf } from './crafts.ts';
import type { Camp, City, CityContent, Founding, Month, Quarter, QuarterId, Craft, CraftId } from './types.ts';

/**
 * Riders leave with three horses each, and nine of ten horses come home. Whatever they take is gone from the stores: a band carries what the workshops made.
 * Returns what they got.
 */
export function rideOut(at: PlaceId, s: City, riders: Int): { horses: Int; arrows: Int; bows: Int; armour: Int } {
  const camp = s.camps[at]!, all = quartersOf(at, s), have = all.reduce((n, q) => n + q.herd.horses, 0), horses = Math.min(riders * 3, Math.floor((have * 6) / 10)), share = Math.max(1, ridersOf(at, s));
  for (const q of all) q.herd.horses -= Math.floor((q.herd.horses * horses) / Math.max(1, have));
  const take = (g: 'arrows' | 'bows' | 'armour', each: Int): Int => { const had = camp.store[g] ?? 0, n = Math.min(riders * each, had, g === 'arrows' ? had : Math.ceil((had * riders) / share)); camp.store[g] = had - n; return n; };
  return { horses, arrows: take('arrows', 60), bows: take('bows', 2), armour: take('armour', 1) };
}
export function comeHome(at: PlaceId, s: City, back: { horses: Int; arrows: Int; bows: Int; armour: Int }): void {
  const camp = s.camps[at]!, all = quartersOf(at, s), tents = Math.max(1, tentsOf(at, s));
  for (const q of all) q.herd.horses += Math.floor((back.horses * q.tents) / tents);
  for (const g of ['arrows', 'bows', 'armour'] as const) camp.store[g] = (camp.store[g] ?? 0) + back[g];
}

/** Once a month the program goes round a camp. Nothing in it waits for the ruler. */
export function month(at: PlaceId, s: City, m: Month): void {
  const camp = s.camps[at]!;
  herds(camp, s, m);
  if (!craftsOf(at, s).length) { byHand(camp, s, m); return; }
  skill(camp, s, m);
  crafts(camp, s, m);
  disputes(camp, s, m);
}

/** How many animals of a kind a hundredth of a land's wealth is, by what they have most of. */
const LEAN: readonly Int[] = [50, 30, 20];
/** A camp of the first day: the circles and trades of the tables, as big as asked. */
export function found(at: PlaceId, tents: Int, c: CityContent, name: (kind: string, n: Int) => PersonId, how: Founding = {}): City {
  const scale = (n: Int): Int => Math.floor((n * tents + 200) / 400), key = at.slice(2), quarters: Record<QuarterId, Quarter> = {}, all: Record<CraftId, Craft> = {}, { circles, workshops = true } = how;
  // The smiths' tents are one place, and the row they work in is another.
  const spot = how.spot ?? ((kind: string, trade: boolean): PlaceId => `${at}/${kind}${!trade && c.crafts[kind] ? '-tents' : ''}`);
  const kinds = Object.keys(c.quarters).filter((k) => !circles || circles[k]).sort();
  // Whoever is left over by the rounding lives with the largest circle.
  let left = tents; const many = Object.fromEntries(kinds.map((k) => { const n = circles ? Math.max(1, div(tents * circles[k]!, 100)) : scale(c.quarters[k]!.tents); left -= n; return [k, n]; }));
  if (circles) { const most = [...kinds].sort((a, b) => circles[b]! - circles[a]! || (a < b ? -1 : 1))[0]; if (most) many[most] = Math.max(1, many[most]! + left); }
  for (const kind of kinds) {
    const k = c.quarters[kind]!, n = many[kind]!, id: QuarterId = `q:${kind}@${key}`;
    quarters[id] = {
      id, at, spot: spot(kind, false), kind, tents: n, bare: 0, herd: { sheep: n * k.herd.sheep, cattle: n * k.herd.cattle, horses: n * k.herd.horses }, killed: { sheep: 0, cattle: 0, horses: 0 },
      food: n * 48, rung: 0, since: 0, why: [], speaker: name(kind, 0), second: name(kind, 1), good: k.first <= 1, stage: kind === 'newcomers' ? 0 : 1, raisedBy: [],
    };
  }
  if (how.worth !== undefined) {
    const mine = Object.values(quarters), has = Math.max(1, mine.reduce((n, q) => n + worth(q.herd, c), 0)), most = [...new Set([...(how.most ?? []), ...ANIMALS])];
    for (const q of mine) { const his = div(worth(q.herd, c) * how.worth, has); most.forEach((a, i) => { q.herd[a] = div(his * LEAN[i]!, 100 * c.herds[a].worth); }); }
  }
  for (const kind of kinds) {
    const l = c.quarters[kind]!.lent, q = quarters[`q:${kind}@${key}`]!, by = l && quarters[`q:${l.by}@${key}`]; if (!l || !by) continue;
    q.lent = { by: by.id, ...move(by, q, { sheep: q.tents * l.sheep, cattle: q.tents * l.cattle, horses: 0 }), since: -2 * 518400, why: [] };
  }
  const START: Record<string, [stock: Int[], hands: Int[], masters: Int]> = {
    felt: [[0, 0, 0], [40, 30, 12], 2], arrows: [[0, 2500, 400], [0, 2, 0], 1], bows: [[0, 30, 0, 0], [3, 6, 0, 2], 2],
    smiths: [[0, 0], [8, 5], 2], carts: [[0, 0], [15, 7], 2], armour: [[0, 10], [5, 5], 1],
  };
  for (const kind of workshops ? Object.keys(c.crafts).sort() : []) {
    const [stock, hands, masters] = START[kind] ?? [[], [], 1], steps = c.crafts[kind]!.steps, id: CraftId = `c:${kind}@${key}`, rest = steps.find((p) => p.rest)?.rest;
    all[id] = {
      id, at, spot: spot(kind, true), kind, head: name(kind, 0), stock: steps.map((_, i) => scale(stock[i] ?? 0)), hands: steps.map((_, i) => Math.max(steps[i]!.rest || steps[i]!.all ? 0 : 1, scale(hands[i] ?? 1))),
      lying: rest ? Array.from({ length: rest }, () => scale(8)) : [], masters, learners: [2 * 518400 + 2 * 43200], narrow: { step: steps.length - 1, what: 'enough', since: 0 }, usual: [], why: [], made: [],
    };
  }
  const store: Camp['store'] = workshops
    ? { wool: 0, hides: scale(300), sinew: scale(300), horn: scale(150), wood: scale(1600), charcoal: scale(2500), iron: scale(900), bows: scale(760), arrows: scale(9000), armour: scale(35), lances: scale(60), carts: scale(560), gear: scale(700) }
    : Object.fromEntries(Object.entries(c.byHand).sort(([a], [b]) => (a < b ? -1 : 1)).map(([g, n]) => [g, div(n * tents, 100)]));
  const fifth = div(tents, 5), camp: Camp = { at, store, grass: how.grass ?? tents * 300, fat: 2, winter: 'usual', away: false, dead: 0, felt: [tents - 4 * fifth, fifth, fifth, fifth, fifth], why: {} };
  return { camps: { [at]: camp }, quarters, crafts: all, disputes: {}, rulings: [] };
}
