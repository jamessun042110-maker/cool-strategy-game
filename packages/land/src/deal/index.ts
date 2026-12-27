/**
 * The deal: a country, whoever matters in it, and why every place answers to whom it does. Every tie rests on a dated fact with names. Court makes people,
 * vows, posts and kin from this list, War the guards at the seats, Rivals the powers.
 */
import type { Casting, Ctx, Due, Int, NewFact, PersonId, Place } from '@holds/contracts';
import { people, region } from '../region/make.ts';
import type { Country, Realm } from '../region/realms.ts';
import { tieNumbers } from '../ties/asking.ts';
import { isMarket } from '../ties/need.ts';
import { customs } from './customs.ts';
import { act, ago, goal, once, pastOf } from './past.ts';
import { Ruler, WAYS, type Table, type Way } from './rulers.ts';
import { start } from './start.ts';

const Y = 360;

/** Every way is gone by somebody before one is gone twice. The ill master near the start has nothing but his word. */
function waysFor(t: Table, rulers: Ruler[]): void {
  const used = new Map<Way, Int>(WAYS.map((w) => [w, 0])), { country, roll } = t;
  const can = (x: Ruler, way: Way): boolean => {
    if (x.places.length === 0) return way !== 'loyal-hand' || x.r.under !== null;
    if (way === 'loyal-hand') return x.r.under !== null;
    if (way === 'gate') return x.places.some((p) => x.passage(p) > 0);
    return way !== 'broker' || (x.r.size === 'small' && x.r.under === null);
  };
  const next = (x: Ruler, not: readonly Way[]): Way => {
    const open = WAYS.filter((way) => !not.includes(way) && can(x, way)), least = Math.min(...open.map((way) => used.get(way)!)), few = open.filter((way) => used.get(way) === least);
    return few[roll(0, few.length - 1, 'way', x.r.id, not.length)]!;
  };
  // Those who can go fewer ways choose first.
  const choice = (x: Ruler): Int => WAYS.filter((way) => can(x, way)).length;
  for (const x of [...rulers].sort((a, b) => Number(b.r.under !== null) - Number(a.r.under !== null) || choice(b) - choice(a) || (a.r.id < b.r.id ? -1 : 1))) {
    const mine: Way[] = x.r.seat === country.near[0] ? ['arbiter'] : [next(x, [])];
    if (x.r.size === 'great') mine.push(next(x, [...mine, 'arbiter', 'gate']));
    for (const way of mine) used.set(way, used.get(way)! + 1);
    t.ways[x.r.id] = mine;
  }
}

/** Somebody small who stands under a great one has their post and has sworn to them. The player's power has not been confirmed yet. */
function above(t: Table, x: Ruler): void {
  const over = t.country.realms.find((r) => r.id === x.r.under), great = over && t.c.mine.places[over.seat]!.holder;
  if (!great) return;
  const days = t.roll(3 * Y, 9 * Y, 'above', x.r.id), act_ = act({ by: x.head, verb: 'swear', at: over.seat, to: [great], give: [goal('stays', x.head, over.id)], want: [goal('holds', x.head, x.seat.id)] });
  const swore = t.past.add(ago(days, 11), 'vow.made', { where: over.seat, by: x.head, who: [great], act: act_, data: { vow: `v:under-${x.r.id.slice(2)}` }, seenBy: [x.head, great] });
  t.past.add(ago(days, 12), 'post.given', { where: x.seat.id, by: great, who: [x.head], data: { post: `j:governor@${x.seat.id}`, faceToFace: true }, seenBy: [x.head, great] }, swore);
}
/** Whoever stands between two great ones has made peace with both. */
function treaties(t: Table, x: Ruler): void {
  for (const r of t.country.realms) {
    const great = t.c.mine.places[r.seat]!.holder!;
    if (r.size !== 'great') continue;
    const words = act({ by: x.head, verb: 'swear', at: r.seat, to: [great], give: [goal('holds', great, r.seat)], want: [goal('holds', x.head, x.seat.id)] });
    t.past.add(ago(t.roll(200, 3 * Y, 'treaty', x.r.id, r.id), 13), 'vow.made', { where: r.seat, by: x.head, who: [great], act: words, data: { vow: `v:treaty-${x.r.id.slice(2)}-${r.id.slice(2)}` }, seenBy: [x.head, great] });
  }
}
/** Here and there a ruler has promised something and not done it. */
function broken(t: Table, x: Ruler): void {
  const p = x.places.at(-1), who = p?.holder;
  if (!p || !who || t.roll(1, 3, 'broken', x.r.id) !== 1) return;
  const words = act({ by: x.head, verb: 'promise', at: p.id, to: [who], give: [goal('gets', p.id, 's:hands', 20)] }), data = { vow: `v:broken-${p.id.slice(2)}` } as const, seenBy = once([x.head], x.folk([p]));
  const made = t.past.add(ago(t.roll(330, 420, 'promised', x.r.id), 14), 'vow.made', { where: p.id, by: x.head, who: [who], act: words, data, seenBy });
  t.past.add(ago(t.roll(150, 300, 'broke', x.r.id), 14), 'vow.broken', { where: p.id, by: x.head, who: [who], act: words, data, seenBy }, made);
}

/** Every ruler but the player has the pay of a guard for half a year in the chest: a silver for each man and month, and a man for each silver that comes in. */
function chests(t: Table, x: Ruler): void {
  const in_ = (p: Place, part: Int): Int => Math.floor((p.households * part) / (100 * (isMarket(p, t.n.marketHouseholds) ? t.c.tune('land.duesMarket') : t.c.tune('land.duesElsewhere'))));
  const month = in_(x.seat, 100) + x.places.reduce((sum, p) => sum + in_(p, t.c.tune('land.drawn')), 0);
  x.seat.stock.silver = Math.max(x.seat.stock.silver, 6 * month);
}

export interface Dealt { cast: Casting[]; past: NewFact[]; dues: Due[]; country: Country; ways: Table['ways'] }
/** Writes the country into the slice, and says what the others need of it. */
export function deal(c: Ctx<'land'>): Dealt {
  const country = region(c.dice, c.content), cast = people(country, country.roll), third: Table['third'] = {}, dues: Due[] = [];
  Object.assign(c.mine, { places: country.places, roads: country.roads, rounds: Object.fromEntries(country.moving.map((m) => [m.people, m.stops])) });
  c.mine.usages = customs(c.content.usages, country, c.tune('land.customs'), (low, high, ...key) => c.dice.int(low, high, 'customs', ...key));
  const t: Table = { c, country, past: pastOf(), roll: (low, high, ...key) => c.dice.int(low, high, 'past', ...key.map(String)), n: tieNumbers(c), cast, third, since: {}, ways: {} };
  // One more in every place: whoever could follow the voice, or somebody of the ruler's house who has married there.
  for (const p of Object.values(country.places)) {
    p.name = `place.${p.id.slice(2)}`;
    const id: PersonId = `p:next-${p.id.slice(2)}`, elder = p.voice ?? p.holder;
    third[p.id] = id;
    cast.push({ id, as: 'household', at: p.id, people: p.people, ...(p.answersTo ? { of: p.answersTo } : {}), ...(elder && elder !== c.mine.places[country.start]!.holder ? { kinOf: { who: elder, as: t.roll(0, 1, 'next', p.id) === 0 ? 'child' : 'sibling' } } : {}) });
  }
  const rulers = country.realms.filter((r) => r.size !== 'you').map((r: Realm) => new Ruler(t, r, [country.near[1]]));
  waysFor(t, rulers);
  for (const x of rulers) {
    // Whoever has no other way to market is held by that alone, and the ruler had no need to do more for them.
    const loose = x.places.filter((p) => x.passage(p) < 2), [first, second] = t.ways[x.r.id]!;
    x.gate(x.places);
    const all = loose.length > 0 ? loose : x.places, half = second ? Math.ceil(all.length / 2) : all.length;
    x.go(first!, all.slice(0, half));
    if (second) x.go(second, all.slice(half));
    x.rest(first!);
    x.came();
    above(t, x);
    if (t.ways[x.r.id]!.includes('broker')) treaties(t, x);
    if (x.r.seat !== country.near[0]) broken(t, x);
    if (x.r.seat === country.near[0]) dues.push(start(t, x));
    if (x.seat.voice) x.post(x.seat, x.seat.voice, t.roll(7 * Y + 60, 12 * Y, 'seat', x.r.id));
    chests(t, x);
  }
  // In the player's own town the old warden put the post into the voice's hands.
  const own = country.realms.find((r) => r.size === 'you')!, you = new Ruler(t, own);
  if (you.seat.voice) you.post(you.seat, you.seat.voice, t.roll(7 * Y + 60, 12 * Y, 'seat', own.id), null);
  return { cast, past: t.past.facts(), dues, country, ways: t.ways };
}
