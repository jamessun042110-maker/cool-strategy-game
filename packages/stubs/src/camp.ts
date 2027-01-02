import type { Claim, Counted, CraftId, Ctx, Int, KnownCamp, LandApi, Place, PlaceId, Quarter, QuarterId, Right, RightId, Stock } from '@holds/contracts';
import { byId, line, present, title } from './common.ts';

/** What the leader's own camp is made of, and the spot each has in it. Nothing ever happens there, but one can walk into all of it. */
const QUARTERS: [kind: string, of100: Int, sheep: Int][] = [['house', 4, 330], ['circle', 47, 122], ['smiths', 11, 30], ['widows', 15, 40], ['guard', 13, 20], ['newcomers', 10, 35]];
const CRAFTS: [kind: string, steps: Int, slow: Int][] = [['felt', 3, 1], ['bows', 4, 1], ['arrows', 3, 1], ['smiths', 2, 1], ['carts', 2, 1], ['armour', 2, 1]];
const ANIMALS: Stock[] = ['sheep', 'cattle', 'horses'];
const STOCK: [Stock, per100Tents: Int][] = [
  ['felt', 220], ['bows', 105], ['arrows', 6000], ['lances', 40], ['armour', 9], ['carts', 130], ['gear', 110],
  ['wool', 300], ['hides', 90], ['sinew', 40], ['horn', 60], ['wood', 200], ['charcoal', 60], ['iron', 12], ['salt', 20], ['furs', 15], ['cloth', 10],
];
type C = Ctx<'land'>;
const local = (at: PlaceId): string => at.slice(2);
const all = <T extends { id: string; at: PlaceId }>(x: Readonly<Record<string, T>>, at: PlaceId): T[] => Object.values(x).filter((y) => y.at === at).sort(byId);

export function pitch(p: Place, c: C): void {
  const now = c.s.slices.time.now, who = p.holder ?? 'p:you';
  for (const [x, per] of STOCK) p.stock[x] = Math.floor((p.households * per) / 100);
  const city = (c.mine.city ??= { camps: {}, quarters: {}, crafts: {}, disputes: {}, rulings: [] });
  city.camps[p.id] = { at: p.id, grass: p.households * 300, fat: 2, winter: 'usual', away: false, dead: 0, felt: [1, 1, 1, 1, 1].map((x) => x * Math.floor(p.households / 5)) as [Int, Int, Int, Int, Int], why: {} };
  for (const [kind, of100, sheep] of QUARTERS) {
    const id: QuarterId = `q:${kind}@${local(p.id)}`, tents = Math.floor((p.households * of100) / 100);
    city.quarters[id] = {
      id, at: p.id, spot: `${p.id}/with-${kind}`, kind, tents, bare: 0, herd: { sheep: tents * sheep, cattle: Math.floor((tents * sheep) / 12), horses: Math.floor((tents * sheep) / 8) }, killed: { sheep: 0, cattle: 0, horses: 0 },
      food: 60, rung: kind === 'widows' ? 1 : 0, since: now, why: [], speaker: who, second: null, good: kind === 'house', stage: 1, raisedBy: [],
    };
    // What the ruler can give away are the animals of the ruler's own house.
    if (kind === 'house') Object.assign(p.stock, city.quarters[id].herd);
  }
  for (const [kind, steps, slow] of CRAFTS) {
    const id: CraftId = `c:${kind}@${local(p.id)}`, each = Array<Int>(steps).fill(4);
    city.crafts[id] = {
      id, at: p.id, spot: `${p.id}/${kind}`, kind, head: who, stock: each, hands: [...each], lying: [], masters: 2, learners: [], narrow: { step: slow, what: kind === 'smiths' ? 'iron' : 'hands', since: now }, usual: [], why: [], made: [],
    };
  }
  (c.mine.knowHow ??= {})[p.answersTo ?? 'w:you'] = [{ id: 'k:scale-armour', state: 1, who: [], need: null, material: true, backed: null }];
}

/** Until somebody is given to a craft, whoever lives there speaks for it, one after the other. */
function speaks(at: PlaceId, i: Int, c: C) {
  const there = present(at, c.s).filter((p) => p !== c.s.slices.court.leader);
  return there.length > 0 ? there[i % there.length]! : null;
}
export function campOf(at: PlaceId, c: C): { camp: KnownCamp; count: Counted[] } | null {
  const p = c.mine.places[at], now = c.s.slices.time.now, { text } = c.ask.voice, { city } = c.mine;
  if (!p || !city?.camps[at]) return null;
  const name = (key: string): string => { const x = text({ at: now, who: null, key, slots: {}, fact: null, because: null }, c.s); return x === key ? title(key.split('.').at(-1)!) : x; };
  const counted = <T>(value: T): Claim<T> => ({ value, saidBy: null, asOf: now, how: 'counted' });
  return {
    camp: {
      at,
      crafts: all(city.crafts, at).map((x, i) => ({ id: x.id, kind: x.kind, name: name(`craft.${x.kind}`), spot: x.spot, head: speaks(at, i, c), does: line(c, `craft.does.${x.kind}`), held: line(c, `craft.lacks.${x.narrow.what}`), asks: null })),
      quarters: all(city.quarters, at).map((x, i) => ({
        id: x.id, kind: x.kind, name: name(`quarter.${x.kind}`), spot: x.spot, people: x.people ?? p.people, tents: counted(x.tents), stage: x.stage, hungry: counted(x.rung),
        speaker: speaks(at, i + 1, c), second: null, does: line(c, `quarter.does.${x.kind}`), asks: null,
      })),
    },
    count: [
      { what: 'tents', n: counted(p.households), per: 'all', was: null, note: null, low: false },
      { what: 'food', n: counted(60), per: 'days', was: null, note: null, low: false },
      ...[...ANIMALS, ...STOCK.map(([x]) => x)].map((what): Counted => ({ what, n: counted(p.stock[what] ?? 0), per: 'all', was: null, note: null, low: what === 'iron' })),
      { what: 'arrows', n: counted(Math.floor((p.stock.arrows ?? 0) / Math.max(1, p.households))), per: 'rider', was: null, note: line(c, 'count.arrows'), low: false },
    ],
  };
}
/** Which craft or quarter lies at a spot of a camp. */
export const inside = (at: PlaceId, c: Readonly<C['mine']>): CraftId | QuarterId | null => {
  return [...Object.values(c.city?.crafts ?? {}), ...Object.values(c.city?.quarters ?? {})].find((x) => x.spot === at)?.id ?? null;
};
const RIGHTS: readonly Right[] = ['grass', 'water', 'market', 'ground', 'judge', 'no-call', 'speaks', 'safe', 'booty', 'name'];
/** The quarters of a camp besides the ruler's own, and what each of them does not have yet. */
export const wanting = (at: PlaceId, c: Readonly<C['mine']>): { of: Quarter; rights: RightId[] }[] =>
  all(c.city?.quarters ?? {}, at).filter((q) => q.kind !== 'house').map((of) => ({ of, rights: RIGHTS.map((x): RightId => `g:${x}`).filter((x) => !of.rights?.some((y) => y.what === x)) }));
export const signs: NonNullable<LandApi['signs']> = (at, _who, s) => {
  const x = s.slices.land.city?.crafts[at as CraftId], q = s.slices.land.city?.quarters[at as QuarterId];
  if (x) return [{ what: `lacks-${x.narrow.what}`, who: null, key: `craft.lacks.${x.narrow.what}`, slots: {}, fact: null }, { what: 'hands', who: null, key: `craft.does.${x.kind}`, slots: {}, fact: null }];
  return q ? [{ what: `hunger-${q.rung}`, who: null, key: `quarter.hunger.${q.rung}`, slots: {}, fact: null }, { what: 'tents', who: null, key: `quarter.does.${q.kind}`, slots: {}, fact: null }] : [];
};
