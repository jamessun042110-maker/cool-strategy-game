/** Hosts on the road: they are seen, they eat, and they want to be paid. */
import { describe, expect } from 'vitest';
import type { Act, Aim, BandId, PersonId, PlaceId, Sentence } from '@holds/contracts';
import { copy, DAY, type Does, FORD, HOME, KITCHEN, made, morning, OURS, proof, Reign, sentence, THEIRS, townOf, YOU } from './stage.ts';

const DARO: PersonId = 'p:daro', TOVIK: PersonId = 'p:tovik';

describe('a host on the road', () => {
  // War.md 4: it goes from place to place, so it is seen at every one that it passes.
  proof('is seen at every place it passes, and not only where it was sent', () => {
    const r = new Reign();
    r.until(morning(2));
    const id = r.band(DARO, { men: 120 });
    r.sends(r.now, DARO, 'hold', KITCHEN, [id]);
    const facts = r.days(4), seen = made(facts, 'band.arrived', 'band.left').filter((f) => f.data.band === id);
    const there = (p: PersonId): boolean => r.s.slices.court.people[p]?.home === HOME;
    expect(seen.filter((f) => f.where === HOME && f.seenBy.some(there)).length, 'the road from Thin Acre to Cold Kitchen goes past your door').toBeGreaterThan(0);
    expect(seen.filter((f) => f.kind === 'band.arrived' && f.where === KITCHEN).map((f) => [f.data.of, f.data.men])).toEqual([[OURS, 120]]);
    expect(r.war.bands[id]?.at).toBe(KITCHEN);
  });

  // War.md 4: `food` counts man-days. Two days on foot, and nobody to eat from on the way.
  proof('eats a man-day a man a day', () => {
    const r = new Reign();
    r.until(morning(2));
    r.place(FORD, { answersTo: null, households: 0 });
    const id = r.band(DARO, { men: 100, at: HOME, food: 2000 });
    r.sends(r.now, DARO, 'hold', FORD, [id]);
    // Whether they are fed at night or in the morning, and at every stop or once on arrival, is one day more or less.
    r.until(morning(5, 1));
    const eaten = 2000 - r.war.bands[id]!.food;
    expect(eaten).toBeGreaterThanOrEqual(200);
    expect(eaten).toBeLessThanOrEqual(400);
  });

  // War.md 4: with nothing left it is the captain who says, every third day, if they stay. Whoever has bread does not even think of it.
  proof('melts when the bread is gone, one captain after another, and those who have some stay', () => {
    const r = new Reign({ says: { [DARO]: 'leaves', [TOVIK]: 'as-you-would' } });
    r.until(morning(2));
    r.place(FORD, { answersTo: null, households: 0, larder: 0, stock: { grain: 0, silver: 0, hands: 0 } });
    const empty = r.band(DARO, { men: 40, at: FORD, food: 0 }), fed = r.band(TOVIK, { men: 40, at: FORD, food: 4000 });
    r.days(10);
    expect(r.war.bands[empty]?.at).not.toBe(FORD);
    expect(r.war.bands[fed]?.at).toBe(FORD);
  });
});

describe('a few of your own people', () => {
  // War.md 4: up to forty hands go with one order and without any call. On the road they are a band under whoever carries it, and at home they are neighbours again.
  proof('are a band as long as they are away, and none once they are back', () => {
    const r = new Reign();
    r.until(morning(2));
    r.person(DARO, HOME);
    const known = new Set(Object.keys(r.war.bands)), fresh = () => Object.values(r.war.bands).filter((b) => !known.has(b.id));
    const go = (aim: Aim, to: PlaceId, means: Partial<Sentence['means']>): Act =>
      ({ by: DARO, verb: 'go', to: [], venue: 'road', at: to, before: [], about: to, say: sentence(aim, { about: to, at: to, means }), give: [], want: [], until: null });
    r.puts(r.now + 60, go('hold', KITCHEN, { stock: { hands: 30 } })).until(morning(6));
    expect(fresh().map((b) => [b.of, b.captain, b.men])).toEqual([[OURS, DARO, 30]]);
    r.puts(r.now + 60, go('come-back', HOME, { bands: fresh().map((b) => b.id) })).until(morning(10));
    expect(fresh()).toEqual([]);
  });
});

describe('the paid guard', () => {
  /** Two months of a guard of fifty, from the second day of the first. */
  const paid = (grain: number, silver: number, captain: Does = 'as-you-would') => {
    const start = new Reign();
    start.until(morning(2));
    const r = start.again({ says: { [start.guard(OURS).captain]: captain } }), guard = r.guard(OURS), stock = () => r.s.slices.land.places[HOME]!.stock;
    guard.men = 50;
    const month = (g = grain, s = silver) => { stock().grain = g; stock().silver = s; return r.until(morning(30 * (Math.floor(r.now / DAY / 30) + 1) + 1)); };
    return { r, id: guard.id as BandId, month };
  };

  // War.md 13, and land-and-rivals.md 4: a silver and a sack for each of them, on the last day of the month, out of the store at your seat.
  proof('costs a sack and a silver a man every month', () => {
    const { month } = paid(2000, 500), drawn = [...month(), ...month()];
    const sum = (stock: 'grain' | 'silver'): number => made(drawn, 'stock.drawn').filter((f) => f.data.from === HOME && f.data.stock === stock).reduce((n, f) => n + f.data.n, 0);
    expect([sum('grain'), sum('silver')]).toEqual([100, 100]);
  });

  // Land-and-rivals.md 4: one more for each month in which something is missing, and none after a month without a gap. War.md 13: after three they may go elsewhere.
  proof('counts the months without pay, forgets them once it is paid, and does not serve for nothing', () => {
    const { r, id, month } = paid(2000, 0, 'leaves'), unpaid = () => r.war.bands[id]?.unpaid;
    month();
    month();
    expect(unpaid()).toBe(2);
    const forgiven = copy(r.s);
    month();
    r.days(5);
    const b = r.war.bands[id];
    expect(b === undefined || b.of !== OURS || b.at !== HOME, 'fifty men, three months without silver, and a captain who wants to go').toBe(true);
    const other = new Reign({}, forgiven);
    other.place(HOME, { stock: { grain: 2000, silver: 500, hands: 420 } }).until(morning(91));
    expect(other.war.bands[id]?.unpaid).toBe(0);
  });
});

describe('a raid', () => {
  // War.md 13: a sack for each man on foot, out of the store of whoever was raided, or a silver in place of four sacks.
  proof('brings home what its men can carry, and that is gone where they were', () => {
    const r = new Reign();
    r.until(morning(2));
    r.place(FORD, { wall: 0, larder: 500, stock: { grain: 5000, silver: 0, hands: 0 } });
    const cause = [r.atWar(YOU, 'raid', FORD, [DARO])], id = r.band(DARO, { men: 100, at: HOME });
    r.sends(r.now, DARO, 'raid', FORD, [id], { cause });
    const facts = r.days(6), raids = made(facts, 'raid.done'), took = raids[0]?.data.took ?? {};
    expect(raids).toHaveLength(1);
    expect((took.grain ?? 0) + 4 * (took.silver ?? 0)).toBeGreaterThan(0);
    expect((took.grain ?? 0) + 4 * (took.silver ?? 0)).toBeLessThanOrEqual(100);
    expect(made(facts, 'stock.drawn').filter((f) => f.data.from === FORD && f.data.stock === 'grain').reduce((n, f) => n + f.data.n, 0)).toBe(took.grain ?? 0);
  });
});

describe('a town before which somebody lies', () => {
  const HOLDER: PersonId = 'p:holder-red-ford', KEEPER: PersonId = 'p:bress';
  /** Red Ford with sixty households and a wall of stone, and five hundred of yours who come to stay. Nobody keeps the gate for the holder. */
  const siege = (): Reign => {
    const r = new Reign({ says: { [HOLDER]: 'refuses', [DARO]: 'as-you-would' } });
    r.until(morning(2));
    r.place(FORD, { wall: 2, kind: 'town', households: 60, larder: 3000, stock: { grain: 1000, silver: 0, hands: 60 } });
    const cause = [r.atWar(YOU, 'take', FORD, [DARO])], id = r.band(DARO, { men: 500, at: HOME, food: 50_000 });
    r.sends(r.now, DARO, 'take', FORD, [id], { by: r.now + 60 * DAY, cause });
    return r;
  };
  const offer = (at: number): Act => ({
    by: YOU, verb: 'offer', to: [HOLDER], venue: 'letter', at: FORD, before: [], about: FORD, say: null, give: [{ that: 'gets', who: HOLDER, what: 's:silver', n: 40 }],
    want: [{ that: 'gets', who: YOU, what: FORD }], until: at + 60 * DAY,
  });

  // War.md 13: a day further off than five is a siege. Every five days your offer is put to them, and the first who accepts opens.
  proof('is asked every five days whether it wants what you offer, and one yes opens the gate', () => {
    const r = siege(), facts = r.days(4);
    expect(made(facts, 'siege.set').map((f) => townOf(f.where))).toEqual([FORD]);
    expect(r.war.sieges.map((x) => [x.at, x.by])).toEqual([[FORD, OURS]]);
    r.war.sieges[0]!.offer = offer(r.now);
    const asked = r.asked.length, more = r.days(20), times = [...new Set(r.asked.slice(asked).filter((x) => x.who === HOLDER && x.act.verb === 'offer').map((x) => x.at))];
    expect(made(more, 'gate.opened')).toEqual([]);
    expect(times.length).toBeGreaterThanOrEqual(3);
    expect(times.length).toBeLessThanOrEqual(5);
    for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!).toBe(5 * DAY);
    const yes = r.again({ says: { [HOLDER]: 'as-you-would', [DARO]: 'as-you-would' } });
    expect(made(yes.days(7), 'gate.opened').map((f) => townOf(f.where))).toEqual([FORD]);
  });

  // War.md 13: whoever lies before a town needs no fewer men than stand in it, garrison and half the hands together. On the morning on which there are fewer it is over.
  proof('is free again on the morning on which too few are left outside', () => {
    const r = siege();
    r.days(6);
    expect(r.war.sieges).toHaveLength(1);
    for (const b of Object.values(r.war.bands)) if (b.captain === DARO) b.men = 10;
    r.days(2);
    expect(r.war.sieges).toEqual([]);
  });

  // War.md 13: within five days is an assault. Two hundred carry an open place with up to a hundred in it, and sixty carry no wall of stone with three hundred on it.
  proof('falls in a morning to many who come quickly, but not to a few before a wall', () => {
    const storm = (men: number, wall: 0 | 2, inside: number): number => {
      const r = new Reign({ says: { [HOLDER]: 'refuses', [KEEPER]: 'refuses', [DARO]: 'as-you-would' } });
      r.until(morning(2));
      r.place(FORD, { wall, kind: 'town', households: 60, larder: 3000, stock: { grain: 1000, silver: 0, hands: 0 } });
      const cause = [r.atWar(YOU, 'take', FORD, [DARO])], id = r.band(DARO, { men, at: HOME, food: 50 * men });
      r.band(KEEPER, { of: THEIRS, from: null, at: FORD, men: inside, homeBy: null, food: 100 * inside });
      r.sends(r.now, DARO, 'take', FORD, [id], { by: morning(6), cause });
      return made(r.days(6), 'gate.opened').filter((f) => townOf(f.where) === FORD).length;
    };
    expect(storm(400, 0, 20)).toBe(1);
    expect(storm(60, 2, 300)).toBe(0);
  });
});
