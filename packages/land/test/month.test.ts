import { describe, expect, it } from 'vitest';
import type { Ctx, Fact, FactId, FactKind, FactOf, Int, NewFact, Outcome, Person, PersonId, Place, PlaceId, Road, State, Work } from '@holds/contracts';
import { countryState, ctxOf, emptyState, kitWith, personOf, placeOf, store } from '../lab/state.ts';
import { finished, heard, lookIn, monthStep, priceOf, refuge, siegeStep, type Leanings } from '../src/month/index.ts';
import { tolls } from '../src/month/fields.ts';
import { living, monthOn } from '../src/month/common.ts';
import { ways } from '../src/ways.ts';

const DAY = 1440, MONTH = 43200, YEAR = 518400;
const FULL: Leanings = { tenths: () => 10 };
const quiet = { 'land.fire': 0 }, still = { 'land.fire': 0, 'land.growth': 0 };
const endOf = (month: Int, year = 1): Int => (year - 1) * YEAR + month * MONTH - 1;
type Land = Ctx<'land'>;

/** Stores the facts of an outcome as the kernel does, and lets Land hear them. */
function hear(s: State, c: Land, out: Pick<Outcome<'land'>, 'facts'>): Fact[] {
  const ids: FactId[] = [];
  for (const f of out.facts) {
    ids.push(store(s, { ...f, cause: f.cause.map((x) => (typeof x === 'number' ? ids[x]! : x)) } as NewFact));
    heard(s.facts[ids.at(-1)!]!, c);
  }
  return ids.map((id) => s.facts[id]!);
}
const of = <K extends FactKind>(facts: Fact[], kind: K): FactOf<K>[] => facts.filter((f) => f.kind === kind) as FactOf<K>[];
function step(s: State, c: Land, at: Int, lean = FULL): Fact[] {
  s.slices.time.now = at;
  return hear(s, c, monthStep(c, at, lean));
}
/** War, Court or a cart takes something out. */
function draw(s: State, c: Land, at: Int, from: PlaceId, stock: 'grain' | 'silver' | 'hands', n: Int, to: PlaceId | null = null): Int {
  const there = Math.min(n, placeOf(s, from).stock[stock]);
  if (there > 0) hear(s, c, { facts: [{ kind: 'stock.drawn', at, where: from, by: null, who: [], act: null, data: { from, stock, n: there, to }, charges: [], cause: [], seenBy: [] }] });
  return there;
}
function share(p: Place, sacks: Int): void {
  const n = Math.max(0, Math.min(sacks, p.stock.grain));
  p.stock.grain -= n;
  p.larder += n;
}
function place(s: State, id: PlaceId, more: Partial<Place> = {}): Place {
  const households = more.households ?? 100, name = id.slice(2), people = [`p:h-${name}`, `p:v-${name}`] as PersonId[];
  const p: Place = {
    id, name, people: 'n:river', x: 0, y: 0, kind: 'camp', households, larder: 1000000, stock: { grain: 0, silver: 0, hands: households }, wall: 0, gift: null,
    holder: people[0]!, voice: people[1]!, answersTo: null, works: [], ...more,
  };
  people.forEach((who, i) => { s.slices.court.people[who] = personOf({ id: who, as: 'holder', at: id, people: 'n:river' }, i); });
  return (s.slices.land.places[id] = p);
}
const road = (a: PlaceId, b: PlaceId, summer: Int, winter: Int | null = summer, kind: Road['kind'] = 'road'): Road => ({ id: `r:${a.slice(2)}--${b.slice(2)}`, a, b, kind, days: { summer, winter } });
function power(s: State, id: 'w:you' | 'w:other', seat: PlaceId): void {
  s.slices.rivals.powers[id] = { id, name: id, head: placeOf(s, seat).holder, seat, council: [], heir: null, under: null, custom: 'custom.eldest' };
  placeOf(s, seat).answersTo = id;
}
const weather = (s: State, ...harvest: Int[]): void => { s.slices.land.sky = harvest.map((h, y) => ({ until: (y + 1) * YEAR - 1, harvest: h, rain: 20, frost: false, flood: false })); };

/** The town of the table in the plan: 420 households and a crossing that twelve camps use. The camps never go hungry. */
const TOWN: PlaceId = 'l:weir';
function town(changed: Record<string, Int> = {}, camps = 12): { s: State; c: Land; p: Place } {
  const s = emptyState(1);
  const p = place(s, TOWN, { kind: 'town', gift: 'crossing', households: 420, larder: 11340, stock: { grain: 1400, silver: 180, hands: 420 } });
  for (let i = 0; i < camps; i++) {
    place(s, `l:camp-${i}`);
    s.slices.land.roads.push(road(TOWN, `l:camp-${i}`, 2));
  }
  power(s, 'w:you', TOWN);
  weather(s, 100, 60, 100);
  return { s, c: ctxOf(s, kitWith({}, { ...still, ...changed })), p };
}
/** A month of the table: the guard eats, the store fills up the larders, the month ends, and the guard is paid out of the dues. */
function month(t: ReturnType<typeof town>, at: Int, guard = 60): Fact[] {
  draw(t.s, t.c, at, TOWN, 'grain', guard);
  const bread = t.p.households * (Math.floor((at % YEAR) / MONTH) === 10 ? 6 : 4) - (t.p.households - t.p.stock.hands);
  share(t.p, bread - t.p.larder);
  const facts = step(t.s, t.c, at);
  draw(t.s, t.c, at, TOWN, 'silver', guard);
  return facts;
}

describe('one town, month by month', () => {
  it('comes to every number of the table', () => {
    const t = town(), rows: Record<string, Int[]> = {};
    for (let m = 1; m <= 30; m++) {
      month(t, m * MONTH - 1);
      rows[`${Math.ceil(m / 12)}-${((m - 1) % 12) + 1}`] = [t.p.larder, t.p.stock.grain, t.p.stock.silver];
      if (m < 30) expect(t.p.households).toBe(420);
    }
    expect(rows['1-1']).toEqual([9516, 1320, 179]);
    expect(rows['1-6']).toEqual([796, 940, 174]);
    expect(rows['1-7']).toEqual([24948, 2772, 173]);
    expect(rows['1-12']).toEqual([14290, 2286, 96]);
    expect(rows['2-7']).toEqual([16751, 3328, 89]);
    expect(rows['3-3']).toEqual([1505, 2503, 9]);
    expect(rows['3-6']).toEqual([0, 0, 6]);
  });
  it('goes short in month 6 of the third year, and people starve in month 7', () => {
    const t = town();
    let facts: Fact[] = [];
    for (let m = 1; m <= 30; m++) facts = month(t, m * MONTH - 1);
    expect(of(facts, 'store.short').map((f) => f.data.sacks)).toEqual([1253]);
    expect(of(facts, 'moved-house').map((f) => f.data.households)).toEqual([8]);
    expect(of(facts, 'starved')).toEqual([]);
    // The plan reckons with 1,680 sacks for all 420. Eight households have gone by then.
    facts = month(t, 31 * MONTH - 1);
    expect(of(facts, 'store.short').map((f) => f.data.sacks)).toEqual([4 * 412]);
    expect(of(facts, 'starved').map((f) => f.data.households)).toEqual([8]);
    expect(t.p.households).toBe(412 - 8 - 8);
    // The chest is empty in the third winter.
    for (let m = 32; m <= 34; m++) month(t, m * MONTH - 1);
    expect(t.p.stock.silver).toBe(0);
  });
  it('loses eight households if 400 sacks have left the store in spring', () => {
    const t = town();
    draw(t.s, t.c, DAY, TOWN, 'grain', 400);
    for (let m = 1; m <= 6; m++) month(t, endOf(m));
    expect(t.p.stock.grain - 60).toBe(516);
    const facts = month(t, endOf(7)), [short] = of(facts, 'store.short'), [moved] = of(facts, 'moved-house');
    expect(short!.data.sacks).toBe(1680 - 796 - 516);
    expect(short!.charges).toEqual([{ fn: 'S', size: 3, sign: -1, mode: 'pressed', on: ['p:h-weir', 'p:v-weir'] }]);
    expect(t.s.facts[short!.cause[0]!]).toMatchObject({ kind: 'stock.drawn', data: { n: 400 } });
    expect(moved).toMatchObject({ data: { to: 'l:camp-0', households: 8 }, cause: [short!.id] });
    expect([t.p.households, t.p.stock.hands, placeOf(t.s, 'l:camp-0').households]).toEqual([412, 412, 108]);
  });
  it('misses the hands who are away at the cut, and those who were away at sowing', () => {
    const cut = (sowing: Int, summer: Int, home: Int): Int => {
      const t = town();
      t.p.larder = 100000;
      draw(t.s, t.c, DAY, TOWN, 'hands', sowing);
      step(t.s, t.c, endOf(1));
      draw(t.s, t.c, endOf(4), TOWN, 'hands', summer);
      for (let m = 2; m <= 6; m++) step(t.s, t.c, endOf(m));
      // They come home from the camp where they stood.
      draw(t.s, t.c, endOf(6) + DAY, 'l:camp-1', 'hands', home, TOWN);
      const before = t.p.stock.grain - Math.floor((t.p.stock.grain * 15) / 1000);
      step(t.s, t.c, endOf(7));
      return Math.floor((t.p.stock.grain - before) * 10);
    };
    expect(cut(0, 0, 0)).toBe(27720);
    expect(cut(0, 100, 0)).toBe(23720);
    expect(cut(100, 0, 0)).toBe(27720 - 5500);
    expect(cut(100, 0, 100)).toBe(27720 - 1500);
  });
  it('eats a sack less for each hand under arms, and brings in nothing under siege', () => {
    const t = town();
    t.p.stock.hands -= 100;
    step(t.s, t.c, endOf(1));
    expect(t.p.larder).toBe(9760 - Math.floor((9760 * 15) / 1000));
    t.s.slices.war.sieges.push({ at: TOWN, by: 'w:other', since: endOf(5), halfRations: false, offer: null });
    Object.assign(t.p, { larder: 5000, stock: { grain: 0, silver: 0, hands: 420 } });
    step(t.s, t.c, endOf(7));
    expect([t.p.larder, t.p.stock.grain]).toEqual([3320 - 49, 0]);
  });
});

describe('when the larders are empty', () => {
  /** A hungry town with one neighbour some days off, who has this much bread. */
  const hungry = (days: Int, larder: Int, winter: Int | null = days) => {
    const t = town({}, 0);
    Object.assign(t.p, { larder: 0, stock: { grain: 0, silver: 0, hands: 420 } });
    place(t.s, 'l:next', { larder });
    t.c.mine.roads = [road(TOWN, 'l:next', days, winter)];
    return t;
  };
  it('people starve at once if nobody near has bread', () => {
    for (const t of [hungry(7, 9999), hungry(6, 400), hungry(3, 0)]) {
      const facts = step(t.s, t.c, endOf(2)).filter((f) => f.where === TOWN), [short] = of(facts, 'store.short'), [dead] = of(facts, 'starved');
      expect(of(facts, 'moved-house')).toEqual([]);
      expect(dead).toMatchObject({ data: { households: 8 }, who: [], cause: [short!.id], charges: [{ fn: 'S', size: 3 }, { fn: 'T', size: 2 }] });
    }
    const near = hungry(6, 9999);
    expect(of(step(near.s, near.c, endOf(2)), 'moved-house')).toHaveLength(1);
  });
  it('a way that is shut in winter leads nowhere', () => {
    const summer = hungry(3, 9999, null), winter = hungry(3, 9999, null);
    expect(refuge(summer.c, summer.p, 8, endOf(2), { leaveDays: 6, eats: 4 })?.id).toBe('l:next');
    expect(refuge(winter.c, winter.p, 8, endOf(12), { leaveDays: 6, eats: 4 })).toBeNull();
    expect(refuge(summer.c, summer.p, 8, endOf(2), { leaveDays: 6, eats: 4 }, 'w:other')?.id).toBe('l:next');
    placeOf(summer.s, 'l:next').answersTo = 'w:other';
    expect(refuge(summer.c, summer.p, 8, endOf(2), { leaveDays: 6, eats: 4 }, 'w:other')).toBeNull();
  });
  it('names two grown people who were at home, and never the holder, the voice or the leader', () => {
    const t = hungry(3, 0), { people } = t.s.slices.court;
    const add = (id: PersonId, more: Partial<Person>): void => { people[id] = { ...personOf({ id, as: 'household', at: TOWN, people: 'n:river' }, 1), ...more }; };
    add('p:child-1', { born: endOf(2) - 10 * YEAR });
    add('p:buried', { dead: 5 });
    add('p:elsewhere', { home: 'l:next' });
    add('p:on-the-road', {});
    t.s.slices.time.bodies['p:on-the-road'] = { at: 'l:next', doing: null, paused: null, then: [] };
    t.s.slices.court.leader = 'p:h-weir';
    add('p:a', {});
    expect(of(step(t.s, t.c, endOf(2)), 'starved').find((f) => f.where === TOWN)!.who).toEqual(['p:a']);
    add('p:b', {});
    add('p:c', {});
    const { who } = of(step(t.s, t.c, endOf(3)), 'starved').find((f) => f.where === TOWN)!;
    expect(who).toHaveLength(2);
    expect(who.every((x) => ['p:a', 'p:b', 'p:c'].includes(x)) && who[0] !== who[1]).toBe(true);
  });
  it('knows what had emptied the store: the largest draw of a year, a fire, and a bad cut the holder has heard of', () => {
    const t = hungry(3, 9999), base = { by: null, who: [], act: null, charges: [], cause: [], seenBy: [] };
    t.p.stock.grain = 900;
    draw(t.s, t.c, endOf(1), TOWN, 'grain', 50);
    draw(t.s, t.c, endOf(2), TOWN, 'grain', 700);
    draw(t.s, t.c, endOf(3), TOWN, 'grain', 60);
    const fire = store(t.s, { ...base, kind: 'fire', at: endOf(3), where: TOWN, data: null });
    const cut = store(t.s, { ...base, kind: 'sky.bad-harvest', at: endOf(3), where: null, data: null });
    const why = (at: Int): Fact[] => of(step(t.s, t.c, at), 'store.short')[0]!.cause.map((id) => t.s.facts[id]!);
    expect(why(endOf(4)).map((f) => f.kind === 'stock.drawn' ? f.data.n : f.id)).toEqual([700, fire]);
    t.s.slices.court.heard['p:h-weir'] = [{ fact: cut, as: null, from: null, at: endOf(3), how: 'saw' }];
    expect(why(endOf(5)).map((f) => f.id)).toContain(cut);
    expect(why(endOf(5, 2))).toEqual([]);
  });
  it('inside a siege nobody gets out, and one household in fifty is lost every five days', () => {
    const t = hungry(1, 99999);
    // A month's bread is 1,680, so 1,000 sacks last seventeen days.
    t.p.larder = 1000;
    t.s.slices.war.sieges.push({ at: TOWN, by: 'w:other', since: 0, halfRations: false, offer: null });
    const lost = [5, 10, 15, 20, 25].map((day) => {
      const facts = hear(t.s, t.c, siegeStep(t.c, day * DAY - 1));
      expect(of(facts, 'moved-house')).toEqual([]);
      return of(facts, 'starved').map((f) => f.data.households);
    });
    expect(lost).toEqual([[], [], [], [8], [8]]);
    expect([t.p.larder, t.p.households]).toEqual([1000, 404]);
    expect(of(step(t.s, t.c, endOf(1)), 'starved')).toHaveLength(1);
  });
  it('an empty place does nothing', () => {
    const t = town({ 'land.fire': 1000 }, 0);
    Object.assign(t.p, { households: 0, larder: 0, works: [{ what: 'bank', since: 0, left: 10, inCharge: 'p:h-weir' }] });
    for (let m = 1; m <= 12; m++) expect(step(t.s, t.c, endOf(m))).toEqual([]);
    expect(t.p.households).toBe(0);
  });
});

describe('what goes to the seat', () => {
  function realm(days: Int, tenths = 10, changed: Record<string, Int> = {}) {
    const s = emptyState(3), seat = place(s, 'l:seat', { households: 420 }), p = place(s, 'l:vale', { households: 500, stock: { grain: 1000, silver: 100, hands: 500 } });
    s.slices.land.roads.push(road('l:seat', 'l:vale', days));
    power(s, 'w:you', 'l:seat');
    p.answersTo = 'w:you';
    weather(s, 100, 100, 100);
    return { s, c: ctxOf(s, kitWith({}, { ...still, ...changed })), p, seat, lean: { tenths: () => tenths } };
  }
  it('half of the tenth after the cut, and carts lose a tenth of it for every five days', () => {
    for (const [days, tenths, sacks, lost] of [[3, 10, 1650, 0], [5, 10, 1650, 165], [11, 10, 1650, 330], [5, 8, 1320, 132], [2, 6, 990, 0]] as const) {
      const t = realm(days, tenths);
      for (let m = 1; m <= 7; m++) step(t.s, t.c, endOf(m), t.lean);
      const store = t.p.stock.grain - Math.floor((t.p.stock.grain * 15) / 1000), theirs = t.seat.stock.grain - Math.floor((t.seat.stock.grain * 15) / 1000);
      const facts = step(t.s, t.c, endOf(8), t.lean), [paid] = of(facts, 'tenth.paid');
      expect(paid).toMatchObject({ where: 'l:vale', by: 'p:h-vale', data: { to: 'w:you', sacks, due: 1650 }, charges: [], because: [{ kind: tenths < 10 ? 'burden' : 'habit' }] });
      expect(of(facts, 'stock.drawn').every((f) => f.cause[0] === paid!.id)).toBe(true);
      expect([store - t.p.stock.grain, t.seat.stock.grain - theirs]).toEqual([sacks, sacks - lost]);
    }
  });
  it('the same tenth even if people have come and gone and hands were called since the cut', () => {
    const t = realm(3);
    for (let m = 1; m <= 6; m++) step(t.s, t.c, endOf(m));
    draw(t.s, t.c, endOf(6) + DAY, 'l:vale', 'hands', 50);
    // The cut comes in on the day on which the hungry leave, and they are counted at the place where they worked.
    t.p.larder = 0;
    const before = t.p.stock.grain - Math.floor((t.p.stock.grain * 15) / 1000);
    expect(of(step(t.s, t.c, endOf(7)), 'moved-house')).toHaveLength(1);
    const tenth = t.p.stock.grain - before;
    expect(tenth).toBe(Math.floor((500 * 66 - 50 * 40) / 10));
    draw(t.s, t.c, endOf(7) + DAY, 'l:vale', 'hands', 100);
    expect(of(step(t.s, t.c, endOf(8)), 'tenth.paid')[0]!.data.due).toBe(Math.floor(tenth / 2));
  });
  it('half of the dues after the accounts, and no more than there is', () => {
    const t = realm(5), poor = realm(5);
    for (const [x, silver] of [[t, 100], [poor, 0]] as const) {
      x.p.stock.silver = silver;
      for (let m = 8; m <= 10; m++) step(x.s, x.c, endOf(m));
    }
    poor.p.stock.silver = 5;
    const facts = step(t.s, t.c, endOf(11)), drawn = of(facts, 'stock.drawn').filter((f) => f.data.stock === 'silver');
    // A town of 500 inland yields its ruler 62 a year.
    expect(drawn.map((f) => f.data)).toEqual([{ from: 'l:vale', stock: 'silver', n: 62, to: 'l:seat' }]);
    expect(t.s.facts[drawn[0]!.cause[0]!]!.kind).toBe('tenth.paid');
    expect(of(facts, 'tenth.paid')).toEqual([]);
    step(poor.s, poor.c, endOf(11));
    expect(poor.p.stock.silver).toBe(0);
  });
  it('nothing from a seat, from a place that stands alone, or into or out of a siege', () => {
    const t = realm(3), shut = realm(3), alone = realm(3);
    alone.p.answersTo = null;
    t.s.slices.war.sieges.push({ at: 'l:vale', by: 'w:other', since: endOf(7) + DAY, halfRations: false, offer: null });
    shut.s.slices.war.sieges.push({ at: 'l:seat', by: 'w:other', since: endOf(7) + DAY, halfRations: false, offer: null });
    for (const x of [t, shut, alone]) for (const m of [8, 11]) expect(of(step(x.s, x.c, endOf(m)), 'stock.drawn')).toEqual([]);
  });
  it('and the young families, if it answers in full, is near and the seat was never short', () => {
    const end = (days: Int, tenths: Int, before: (t: ReturnType<typeof realm>) => void = () => {}): Int[] => {
      const t = realm(days, tenths, { 'land.growth': 2 });
      before(t);
      step(t.s, t.c, endOf(12), t.lean);
      return [t.p.households, t.seat.households];
    };
    const short = (at: PlaceId) => (t: ReturnType<typeof realm>): void => {
      store(t.s, { kind: 'store.short', at: endOf(5), where: at, by: null, who: [], act: null, data: { sacks: 9 }, charges: [], cause: [], seenBy: [] });
    };
    expect(end(5, 10)).toEqual([500, 438]);
    expect(end(6, 10)).toEqual([510, 428]);
    expect(end(5, 8)).toEqual([510, 428]);
    expect(end(5, 10, short('l:seat'))).toEqual([510, 420]);
    expect(end(5, 10, short('l:vale'))).toEqual([500, 428]);
  });
  it('so the seat grows with the realm', () => {
    const after = (years: Int, places: (year: Int) => Int): Int => {
      const s = emptyState(4), seat = place(s, 'l:seat', { households: 420 }), c = ctxOf(s, kitWith({}, quiet));
      power(s, 'w:you', 'l:seat');
      for (let y = 1; y <= years; y++) {
        for (let i = Object.keys(s.slices.land.places).length; i <= places(y); i++) {
          place(s, `l:vale-${i}`, { households: 500, answersTo: 'w:you' });
          s.slices.land.roads = [...s.slices.land.roads, road('l:seat', `l:vale-${i}`, 3)];
        }
        step(s, c, endOf(12, y));
      }
      return seat.households;
    };
    const large = after(15, (y) => Math.min(14, y)), small = after(15, (y) => Math.min(7, Math.round((y * 7) / 10)));
    expect(Math.abs(large - 1875)).toBeLessThan(1875 * 0.03);
    expect(Math.abs(small - 1380)).toBeLessThan(1380 * 0.03);
  });
});

describe('works', () => {
  const build = (what: Work['what'], inCharge: PersonId | null = 'p:master', left = 100) => {
    const t = town({}, 2);
    t.s.slices.court.people['p:master'] = personOf({ id: 'p:master', as: 'household', at: TOWN, people: 'n:river' }, 0);
    t.p.works.push({ what, since: DAY, left, inCharge });
    store(t.s, { kind: 'order.done', at: DAY, where: TOWN, by: 'p:master', who: [], act: null, data: { aim: 'build' }, charges: [], cause: [], seenBy: [] });
    return t;
  };
  it('cost what the plan says', () => {
    const { tune } = kitWith();
    expect((['granary', 'bank', 'bridge', 'stone-wall', 'canal'] as const).map((w) => priceOf(w, tune))).toEqual([
      { hands: 400, silver: 40 }, { hands: 1000, silver: 0 }, { hands: 2000, silver: 150 }, { hands: 5600, silver: 400 }, null,
    ]);
  });
  it('take 1,400 hand-months a year in a town of 420, none of them at sowing and at the cut', () => {
    const t = build('stone-wall', 'p:master', 5600), left: Int[] = [];
    t.p.larder = 100000;
    for (let m = 1; m <= 12; m++) { step(t.s, t.c, endOf(m)); left.push(5600 - t.p.works[0]!.left); }
    expect(left).toEqual([0, 140, 280, 420, 560, 700, 700, 840, 980, 1120, 1260, 1400]);
    for (let m = 13; m <= 48; m++) { t.p.larder = 100000; step(t.s, t.c, m * MONTH - 1); }
    expect([t.p.works[0]!.left, t.p.wall]).toEqual([0, 2]);
  });
  it('stop once when whoever was in charge has died, and wait for somebody else', () => {
    const t = build('bank');
    t.s.slices.court.people['p:master']!.dead = endOf(1);
    const death = store(t.s, { kind: 'person.died', at: endOf(1), where: TOWN, by: null, who: ['p:master'], act: null, data: { of: 'age' }, charges: [], cause: [], seenBy: [] });
    expect(of(step(t.s, t.c, endOf(2)), 'work.stopped')).toMatchObject([{ who: ['p:master'], data: { what: 'bank' }, cause: [death] }]);
    expect(of(step(t.s, t.c, endOf(3)), 'work.stopped')).toEqual([]);
    expect([t.p.works[0]!.left, t.p.wall]).toEqual([100, 0]);
    t.p.works[0]!.inCharge = 'p:h-weir';
    const [done] = of(step(t.s, t.c, endOf(4)), 'work.done');
    expect(done).toMatchObject({ by: 'p:h-weir', data: { what: 'bank' } });
    expect(t.s.facts[done!.cause[0]!]!.kind).toBe('order.done');
    expect([t.p.works[0]!.left, t.p.wall, finished(t.p, 'bank')]).toEqual([0, 1, true]);
  });
  it('one after the other, in the order of the list', () => {
    const t = build('bank', 'p:master', 150);
    t.p.works.push({ what: 'granary', since: DAY, left: 100, inCharge: 'p:master' });
    const seen = [2, 3, 4].map((m) => { step(t.s, t.c, endOf(m)); return t.p.works.map((w) => w.left); });
    expect(seen).toEqual([[10, 100], [0, 100], [0, 0]]);
  });
  it('a granary keeps the mice from two thirds of what they took', () => {
    const t = build('granary', null, 0);
    step(t.s, t.c, endOf(1));
    expect([t.p.stock.grain, t.p.larder]).toEqual([1400 - 7, 9516]);
  });
  it('a bridge makes every link here a day shorter, and takes the tolls of a crossing next door that has none', () => {
    const t = build('bridge', 'p:master', 1), other = place(t.s, 'l:ford', { kind: 'town', gift: 'crossing' });
    t.c.mine.roads = [road(TOWN, 'l:camp-0', 2, 3), road(TOWN, 'l:camp-1', 1, null, 'pass'), road(TOWN, 'l:ford', 2, 2, 'river'), road('l:ford', 'l:camp-2', 2)];
    place(t.s, 'l:camp-2');
    const before = t.c.mine.roads, users = () => tolls(monthOn(t.c, endOf(2)), living(t.c));
    expect(users()).toEqual({ [TOWN]: 2, 'l:ford': 1 });
    step(t.s, t.c, endOf(2));
    expect(other.stock.silver).toBeGreaterThan(0);
    expect(t.c.mine.roads).not.toBe(before);
    expect(t.c.mine.roads.map((r) => [r.days.summer, r.days.winter])).toEqual([[1, 2], [1, null], [1, 1], [2, 2]]);
    expect(ways(t.c.mine).days[ways(t.c.mine).at[TOWN]!]![ways(t.c.mine).at['l:camp-2']!]).toBe(3);
    expect(users()).toEqual({ [TOWN]: 3 });
    other.works.push({ what: 'bridge', since: 0, left: 0, inCharge: null });
    expect(users()).toEqual({ [TOWN]: 2, 'l:ford': 1 });
  });
});

describe('a year in a whole country', () => {
  const grain = (s: State): Int => Object.values(s.slices.land.places).reduce((sum, p) => sum + p.larder + p.stock.grain, 0);
  it('neither makes nor loses a sack except by the cut, bread, mice, carts and fire', () => {
    for (const seed of [1, 2, 3]) {
      const s = countryState(seed), c = ctxOf(s, kitWith({}, { 'land.fire': 40 })), places = Object.values(s.slices.land.places);
      weather(s, [60, 100, 129][seed - 1]!);
      const seen = new Set<FactKind>();
      for (let m = 1; m <= 12; m++) {
        // Some are called at sowing and more in summer, and nobody is home for the cut.
        if (m === 1 || m === 5) places.slice(0, 9).forEach((p) => draw(s, c, endOf(m) - DAY, p.id, 'hands', 30));
        for (const a of lookIn(c, endOf(m) - 10 * DAY)) share(placeOf(s, a.at), a.give[0]!.n!);
        let want = grain(s);
        const then = structuredClone(s.slices.land.places), people = places.map((p) => p.households).reduce((a, b) => a + b, 0), born = m === 12;
        const facts = step(s, c, endOf(m), { tenths: (at) => (at < 'l:m' ? 10 : 6) });
        facts.forEach((f) => seen.add(f.kind));
        const burned = new Set(of(facts, 'fire').map((f) => f.where));
        for (const p of Object.values(then)) {
          const away = p.households - p.stock.hands, bread = Math.min(p.larder, p.households * (m === 11 ? 6 : 4) - away);
          let larder = p.larder - bread, store = p.stock.grain;
          want -= bread + Math.floor((larder * 15) / 1000) + Math.floor((store * 15) / 1000);
          larder -= Math.floor((larder * 15) / 1000);
          store -= Math.floor((store * 15) / 1000);
          if (m === 7) {
            const sowing = places.findIndex((q) => q.id === p.id) < 9 ? 30 : 0;
            const cut = Math.floor((p.households * 66 * s.slices.land.sky[0]!.harvest) / 100) - 40 * away - 15 * sowing;
            want += cut;
            store += Math.floor(cut / 10);
            larder += cut - Math.floor(cut / 10);
          }
          if (burned.has(p.id)) want -= Math.floor(larder / 20) + Math.floor(store / 4);
        }
        for (const f of of(facts, 'stock.drawn')) if (f.data.stock === 'grain' && f.data.to === null) want -= f.data.n;
        expect(grain(s)).toBe(want);
        const lost = of(facts, 'starved').reduce((sum, f) => sum + f.data.households, 0), now = places.reduce((sum, p) => sum + p.households, 0);
        if (born) expect(now).toBeGreaterThan(people - lost); else expect(now).toBe(people - lost);
        expect(places.every((p) => p.larder >= 0 && p.stock.grain >= 0 && p.stock.silver >= 0 && Number.isInteger(p.larder + p.stock.grain + p.stock.silver))).toBe(true);
      }
      expect([...['tenth.paid', 'stock.drawn', 'fire', 'moved-house'] as const].filter((k) => !seen.has(k))).toEqual([]);
    }
  });
  it('is the same twice', () => {
    const year = (): string => {
      const s = countryState(8), c = ctxOf(s, kitWith());
      for (let m = 1; m <= 12; m++) step(s, c, endOf(m));
      return JSON.stringify(s);
    };
    expect(year()).toBe(year());
  });
  it('on day 20 holders share what will be missing, and the leader is left alone', () => {
    const t = town(), camp = placeOf(t.s, 'l:camp-3'), at = 19 * DAY;
    Object.assign(t.p, { larder: 1000 });
    Object.assign(camp, { larder: 100, stock: { grain: 150, silver: 0, hands: 100 } });
    expect(lookIn(t.c, at)).toEqual([
      { by: 'p:h-camp-3', verb: 'share', to: [], venue: 'hall', at: 'l:camp-3', before: [], about: 's:grain', say: null, give: [{ that: 'gets', who: 'l:camp-3', what: 's:grain', n: 150 }], want: [], until: null, cause: [] },
      { by: 'p:h-weir', verb: 'share', to: [], venue: 'hall', at: TOWN, before: [], about: 's:grain', say: null, give: [{ that: 'gets', who: TOWN, what: 's:grain', n: 680 }], want: [], until: null, cause: [] },
    ]);
    // In month 11 they eat half as much again.
    expect(lookIn(t.c, 10 * MONTH + at).find((a) => a.at === TOWN)!.give[0]!.n).toBe(1400);
    t.s.slices.court.leader = 'p:h-weir';
    t.s.slices.court.people['p:h-camp-3']!.dead = 0;
    expect(lookIn(t.c, at)).toEqual([]);
  });
  it('a fire takes a twentieth of the larders and a quarter of the store', () => {
    const t = town({ 'land.fire': 1000 }, 0), fires = of(step(t.s, t.c, endOf(1)), 'fire');
    expect([t.p.larder, t.p.stock.grain]).toEqual([9516 - 475, 1379 - 344]);
    expect(fires).toMatchObject([{ where: TOWN, cause: [], charges: [{ fn: 'F', size: 3, sign: 1, mode: 'asked', act: 'crisis' }] }]);
  });
});
