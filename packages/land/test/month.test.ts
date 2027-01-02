import { describe, expect, it } from 'vitest';
import type { Ctx, Fact, FactId, FactKind, FactOf, Int, NewFact, Outcome, Person, PersonId, Place, PlaceId, Road, State, Work } from '@holds/contracts';
import { countryState, ctxOf, emptyState, kitWith, personOf, placeOf, store } from '../lab/state.ts';
import { finished, handsOn, heard, incomeStep, lookIn, monthStep, priceOf, refuge, siegeStep, type Leanings } from '../src/month/index.ts';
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
/** The last day of a month begins, and silver comes in. */
function income(s: State, c: Land, end: Int, lean = FULL): Fact[] {
  const at = end + 1 - DAY;
  s.slices.time.now = at;
  return hear(s, c, incomeStep(c, at, lean));
}
/** The whole of that day, with nobody to pay. */
const day = (s: State, c: Land, end: Int, lean = FULL): Fact[] => [...income(s, c, end, lean), ...step(s, c, end, lean)];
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

/** The town of the table in the plan: 420 households and a crossing that eight camps use. The camps never go hungry. */
const TOWN: PlaceId = 'l:weir';
function town(changed: Record<string, Int> = {}, camps = 8): { s: State; c: Land; p: Place } {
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
/** A month of the table: dues and tolls come in, the guard is paid and fed, the store fills up the larders, and the month ends. */
function month(t: ReturnType<typeof town>, at: Int, guard = 60): Fact[] {
  const first = income(t.s, t.c, at);
  for (const stock of ['grain', 'silver'] as const) draw(t.s, t.c, at, TOWN, stock, guard);
  const bread = t.p.households * (Math.floor((at % YEAR) / MONTH) === 10 ? 6 : 4) - (t.p.households - t.p.stock.hands);
  share(t.p, bread - t.p.larder);
  return [...first, ...step(t.s, t.c, at)];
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
  it('goes short in month 6 of the third year: some seventy families go in two months, and some twenty die', () => {
    const t = town();
    let facts: Fact[] = [];
    for (let m = 1; m <= 30; m++) facts = month(t, m * MONTH - 1);
    // 1,253 sacks are bread for 313 households. One in ten of them leaves.
    expect(of(facts, 'store.short').map((f) => f.data.sacks)).toEqual([1253]);
    expect(of(facts, 'moved-house').map((f) => f.data.households)).toEqual([31]);
    expect(of(facts, 'starved')).toEqual([]);
    // Then nobody has anything. One in ten leaves again, and one in twenty is lost.
    facts = month(t, 31 * MONTH - 1);
    expect(of(facts, 'store.short').map((f) => f.data.sacks)).toEqual([4 * 389]);
    expect(of(facts, 'moved-house').map((f) => f.data.households)).toEqual([38]);
    expect(of(facts, 'starved').map((f) => f.data.households)).toEqual([19]);
    expect(t.p.households).toBe(420 - 31 - 38 - 19);
    // The chest is empty in the third winter.
    for (let m = 32; m <= 34; m++) month(t, m * MONTH - 1);
    expect(t.p.stock.silver).toBe(0);
  });
  it('loses nine households if 400 sacks have left the store in spring', () => {
    const t = town();
    draw(t.s, t.c, DAY, TOWN, 'grain', 400);
    for (let m = 1; m <= 6; m++) month(t, endOf(m));
    expect(t.p.stock.grain - 60).toBe(516);
    const facts = month(t, endOf(7)), [short] = of(facts, 'store.short'), [moved] = of(facts, 'moved-house');
    expect(short!.data.sacks).toBe(1680 - 796 - 516);
    expect(short!.charges).toEqual([{ fn: 'S', size: 3, sign: -1, mode: 'pressed', on: ['p:h-weir', 'p:v-weir'] }]);
    expect(t.s.facts[short!.cause[0]!]).toMatchObject({ kind: 'stock.drawn', data: { n: 400 } });
    expect(moved).toMatchObject({ data: { to: 'l:camp-0', households: 9 }, cause: [short!.id] });
    expect([t.p.households, t.p.stock.hands, placeOf(t.s, 'l:camp-0').households]).toEqual([411, 411, 109]);
  });
  it('has a thousand sacks at the end of the first year if it stands under a great power, and keeps its silver', () => {
    const t = town(), great = place(t.s, 'l:great', { kind: 'town', households: 1800 });
    t.s.slices.land.roads.push(road(TOWN, 'l:great', 5));
    power(t.s, 'w:other', 'l:great');
    t.s.slices.rivals.powers['w:you']!.under = 'w:other';
    const facts = Array.from({ length: 12 }, (_, i) => month(t, endOf(i + 1))).flat(), [paid] = of(facts, 'tenth.paid');
    expect([t.p.larder, t.p.stock.grain, t.p.stock.silver]).toEqual([14290, 1001, 96]);
    // Five days for carts at half pace: a fifth is gone.
    expect(paid).toMatchObject({ where: TOWN, by: 'p:h-weir', data: { to: 'w:other', sacks: 1386, due: 1386 }, seenBy: ['p:h-weir', 'p:v-weir', 'p:h-great', 'p:v-great'] });
    expect(of(facts, 'stock.drawn').filter((f) => f.where === TOWN && f.cause.includes(paid!.id)).map((f) => [f.data.n, f.data.to])).toEqual([[1386 - 277, 'l:great'], [277, null]]);
    expect(great.stock.grain).toBeGreaterThan(0);
  });
  it('misses the hands who are away at the cut and at sowing, by the days they are away', () => {
    /** Hands who leave and come home at some minutes of the first year, from and to a camp. */
    const cut = (...ways: [at: Int, out: Int][]): Int => {
      const t = town(), left = [...ways].sort((a, b) => a[0] - b[0]);
      t.p.larder = 100000;
      let tenth = 0;
      for (let m = 1; m <= 7; m++) {
        for (const [at, out] of left.filter(([x]) => x > endOf(m) - MONTH && x <= endOf(m))) {
          if (out > 0) draw(t.s, t.c, at, TOWN, 'hands', out); else draw(t.s, t.c, at, 'l:camp-1', 'hands', -out, TOWN);
        }
        const before = t.p.stock.grain - Math.floor((t.p.stock.grain * 15) / 1000);
        step(t.s, t.c, endOf(m));
        tenth = t.p.stock.grain - before;
      }
      return tenth * 10;
    };
    const first = 0, may = 3 * MONTH, july = 6 * MONTH;
    expect(cut()).toBe(27720);
    // As in the plan: with 100 hands under arms from the day after sowing it is 23,720.
    expect([cut([may, 100]), cut([july, 100])]).toEqual([23720, 23720]);
    expect(cut([first, 100])).toBe(27720 - 5500);
    expect(cut([first, 100], [may, -100])).toBe(27720 - 1500);
    // Half of month 7 is half the loss, whether they leave late or come home early, and the last minute costs next to nothing.
    expect([cut([july + 15 * DAY, 100]), cut([may, 100], [july + 15 * DAY, -100])]).toEqual([25720, 25720]);
    expect(cut([july + 10 * DAY, 90], [july + 20 * DAY, -90])).toBe(27720 - 1200);
    expect(cut([endOf(7), 100])).toBe(27720);
    // A third of month 1.
    expect(cut([first + 20 * DAY, 100], [may, -100])).toBe(27720 - 500);
  });
  it('eats a sack less for each hand away, and as much as ever while they build at home', () => {
    const t = town(), builds = town({}, 0);
    t.p.stock.hands -= 100;
    step(t.s, t.c, endOf(1));
    expect(t.p.larder).toBe(9760 - Math.floor((9760 * 15) / 1000));
    builds.p.works.push({ what: 'bank', since: 0, left: 900, inCharge: 'p:h-weir' });
    step(builds.s, builds.c, endOf(2));
    expect([builds.p.larder, builds.p.works[0]!.left]).toEqual([9516, 760]);
    expect([1, 2, 7].map((m) => handsOn(builds.p, m, { workHands: 3 }))).toEqual([0, 140, 0]);
    expect(handsOn(t.p, 2, { workHands: 3 })).toBe(0);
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
      expect(dead).toMatchObject({ data: { households: 21 }, who: [], cause: [short!.id], charges: [{ fn: 'S', size: 3 }, { fn: 'T', size: 2 }] });
    }
    const near = hungry(6, 9999);
    expect(of(step(near.s, near.c, endOf(2)), 'moved-house')).toHaveLength(1);
  });
  it('a way that is shut in winter leads nowhere', () => {
    const summer = hungry(3, 9999, null), winter = hungry(3, 9999, null);
    expect(refuge(summer.c, summer.p, 8, endOf(2), { leaveDays: 6, eats: 4 })?.id).toBe('l:next');
    expect(refuge(winter.c, winter.p, 8, endOf(12), { leaveDays: 6, eats: 4 })).toBeNull();
    expect(refuge(summer.c, summer.p, 8, endOf(2), { leaveDays: 6, eats: 4 }, 'w:other')?.id).toBe('l:next');
    // They need bread for a month for everybody, the newcomers too.
    const goal = (larder: Int): PlaceId | undefined => { placeOf(summer.s, 'l:next').larder = larder; return refuge(summer.c, summer.p, 8, endOf(2), { leaveDays: 6, eats: 4 })?.id; };
    expect([goal(431), goal(432)]).toEqual([undefined, 'l:next']);
    summer.s.slices.war.sieges.push({ at: 'l:next', by: 'w:other', since: 0, halfRations: false, offer: null });
    expect(goal(9999)).toBeUndefined();
    summer.s.slices.war.sieges = [];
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
    add('p:b', { home: 'l:weir/mill' });
    add('p:c', {});
    const { who } = of(step(t.s, t.c, endOf(3)), 'starved').find((f) => f.where === TOWN)!;
    expect(who).toHaveLength(2);
    expect(who.every((x) => ['p:a', 'p:b', 'p:c'].includes(x)) && who[0] !== who[1]).toBe(true);
    delete people['p:a'];
    delete people['p:c'];
    expect(of(step(t.s, t.c, endOf(4)), 'starved').find((f) => f.where === TOWN)!.who).toEqual(['p:b']);
  });
  it('knows what had emptied the store: the largest draw or share of a year, a fire, and last year\'s bad cut', () => {
    const t = hungry(3, 99999), base = { by: null, who: [], act: null, charges: [], cause: [], seenBy: [] };
    const cutOn = (year: Int, who: PersonId[]): FactId => store(t.s, { ...base, kind: 'sky.bad-harvest', at: endOf(7, year) - DAY + 361, where: null, who, data: null });
    const shares = (at: Int, by: PersonId, where: PlaceId, n: Int): FactId => store(t.s, {
      ...base, kind: 'shared', at, where, by, data: null,
      act: { by, verb: 'share', to: [], venue: 'hall', at: TOWN, before: [], about: null, say: null, give: [{ that: 'gets', who: where, what: 's:grain', n }], want: [], until: null },
    });
    t.p.stock.grain = 900;
    draw(t.s, t.c, endOf(1), TOWN, 'grain', 50);
    draw(t.s, t.c, endOf(2), TOWN, 'grain', 700);
    draw(t.s, t.c, endOf(3), TOWN, 'grain', 60);
    draw(t.s, t.c, endOf(3), 'l:next', 'grain', 5000, TOWN);
    const most = t.s.about[TOWN]![1]!, fire = store(t.s, { ...base, kind: 'fire', at: endOf(3), where: TOWN, data: null });
    const why = (at: Int): FactId[] => { t.p.larder = 0; t.p.stock.grain = 0; return of(step(t.s, t.c, at), 'store.short').find((f) => f.where === TOWN)!.cause; };
    // Bread for their own houses emptied nothing.
    shares(endOf(3), 'p:h-weir', TOWN, 9000);
    expect(why(endOf(4))).toEqual([most, fire]);
    t.s.slices.rivals.powers['w:you']!.head = 'p:you';
    const lent = shares(endOf(4), 'p:h-weir', 'l:next', 800);
    expect(why(endOf(5))).toEqual([lent, fire]);
    // Whoever heads the power gives out of it too, and thirty hands would have cut 1,200 sacks.
    const given = shares(endOf(5), 'p:you', 'l:next', 1100);
    expect(why(endOf(6) - DAY)).toEqual([given, fire]);
    draw(t.s, t.c, endOf(6), TOWN, 'hands', 30);
    const men = t.s.about[TOWN]!.at(-1)!;
    // The holder of today came after that cut, so only the leader is named in it.
    const first = cutOn(1, ['p:you']);
    expect(why(endOf(7))).toEqual([men, fire]);
    expect(why(endOf(8))).toEqual([men, fire, first]);
    const second = cutOn(2, ['p:h-weir']);
    expect([why(endOf(7, 2)), why(endOf(8, 2))]).toEqual([[first], [second]]);
    expect(why(endOf(7, 4))).toEqual([]);
  });
  it('counts only those who go short, and nobody goes for a few bare tables', () => {
    const lost = (larder: Int, next: Int): Int[] => {
      const t = hungry(3, next);
      t.p.larder = larder;
      const facts = step(t.s, t.c, endOf(2)).filter((f) => f.where === TOWN);
      return [of(facts, 'store.short').length, of(facts, 'moved-house')[0]?.data.households ?? 0, of(facts, 'starved')[0]?.data.households ?? 0];
    };
    // Half of them go short: one in ten of 210 leaves, or one in twenty is lost.
    expect([lost(840, 9999), lost(840, 0)]).toEqual([[1, 21, 0], [1, 0, 10]]);
    // Less than one in ten goes short: neighbours see to them.
    expect([lost(1512, 9999), lost(1513, 9999)]).toEqual([[1, 4, 0], [0, 0, 0]]);
    // In the second month both happen.
    const t = hungry(3, 99999);
    step(t.s, t.c, endOf(2));
    const facts = step(t.s, t.c, endOf(3)).filter((f) => f.where === TOWN);
    expect([of(facts, 'moved-house')[0]!.data.households, of(facts, 'starved')[0]!.data.households]).toEqual([37, 18]);
  });
  it('an empty place does nothing', () => {
    const t = town({ 'land.fire': 1000 }, 0);
    Object.assign(t.p, { households: 0, larder: 0, works: [{ what: 'bank', since: 0, left: 10, inCharge: 'p:h-weir' }] });
    for (let m = 1; m <= 12; m++) expect(step(t.s, t.c, endOf(m))).toEqual([]);
    expect(t.p.households).toBe(0);
  });
});

describe('inside a siege', () => {
  /** Everybody is shut in from some minute on, with this much bread. */
  function siege(since: Int, larder: Int, grain = 0, guard = 60, changed: Record<string, Int> = {}) {
    const t = town(changed, 1);
    Object.assign(t.p, { larder, stock: { grain, silver: 0, hands: 420 } });
    t.s.slices.war.bands['b:guard'] = { id: 'b:guard', of: 'w:you', captain: 'p:captain', from: null, men: guard, mounted: false, at: `${TOWN}/gate`, homeBy: null, food: 0, unpaid: 0 };
    t.s.slices.war.bands['b:host'] = { ...t.s.slices.war.bands['b:guard']!, id: 'b:host', of: 'w:other', men: 900, at: TOWN };
    const shut = { at: TOWN, by: 'w:other' as const, since, halfRations: false, offer: null }, x: { set: FactId | null; lifted: boolean } = { set: null, lifted: false };
    /** Runs to the end of some day of the game, counted from 1, and gives back what happened in the town. */
    let from = 0;
    const until = (last: Int): Fact[] => {
      const facts: Fact[] = [];
      for (; from < last; from += 5) {
        const at = (from + 5) * DAY - 1;
        if (!x.set && since <= at) {
          t.s.slices.war.sieges = [shut];
          x.set = store(t.s, { kind: 'siege.set', at: since, where: TOWN, by: null, who: [], act: null, data: null, charges: [], cause: [], seenBy: [] });
        }
        if (x.lifted) t.s.slices.war.sieges = [];
        t.s.slices.time.now = at;
        facts.push(...((from + 5) % 30 === 0 ? day(t.s, t.c, at) : hear(t.s, t.c, siegeStep(t.c, at))));
      }
      return facts.filter((f) => f.where === TOWN);
    };
    return { ...t, x, shut, until, lift: () => { x.lifted = true; t.s.slices.war.sieges = []; } };
  }
  it('a sixth of a month is eaten every five days, by the garrison too, from the larders and then from the store', () => {
    const t = siege(0, 1000, 700);
    // 1,680 sacks and 60 make 290 every five days.
    const eaten = of(t.until(5), 'stock.drawn');
    expect([t.p.larder, t.p.stock.grain]).toEqual([710, 700]);
    expect(eaten).toMatchObject([{ data: { n: 0, to: null }, because: [{ weight: 5, line: 'because.siege' }], cause: [t.x.set], seenBy: [] }]);
    t.until(20);
    expect([t.p.larder, t.p.stock.grain]).toEqual([0, 700 - 160]);
    t.until(25);
    // The month step leaves the place out, but the mice and this evening's sixth do not.
    expect(t.p.stock.grain).toBe(250);
    t.until(30);
    expect([t.p.larder, t.p.stock.grain]).toEqual([0, 0]);
  });
  it('as in the plan: 4,200 sacks last seventy days or so, and twice as long at half', () => {
    const days = (half: boolean): Int => {
      const t = siege(0, 4200);
      t.shut.halfRations = half;
      for (let d = 5; ; d += 5) if (of(t.until(d), 'store.short').length > 0) return d - 5;
    };
    // By the plan 72 and 145. The mice have eaten too.
    expect([days(false), days(true)]).toEqual([70, 140]);
  });
  it('mice and fire take nothing of what has been eaten this evening', () => {
    const t = siege(0, 1000, 5000, 60, { 'land.fire': 1000 }), mice = (n: Int): Int => n - Math.floor((n * 15) / 1000);
    t.until(30);
    expect([t.p.larder, t.p.stock.grain]).toEqual([0, mice(6000 - 1740)]);
    t.until(55);
    const left = mice(t.p.stock.grain - 290);
    t.until(60);
    expect(t.p.stock.grain).toBe(left - Math.floor(left / 4));
  });
  it('is why they go hungry, also when it is over', () => {
    const t = siege(0, 0, 1000);
    t.until(15);
    t.lift();
    const [short] = of(t.until(30), 'store.short');
    expect([short!.data.sacks, short!.cause]).toEqual([840, [t.x.set]]);
  });
  it('nobody gets out, and one household in fifty is lost every five days', () => {
    const t = siege(0, 1000);
    const lost = [5, 10, 15, 20, 25, 30].map((last) => {
      const facts = t.until(last);
      for (const f of of(facts, 'store.short')) expect(f.cause).toEqual([t.x.set]);
      expect(of(facts, 'moved-house')).toEqual([]);
      return of(facts, 'starved').map((f) => f.data.households);
    });
    expect(lost).toEqual([[], [], [], [8], [8], [8]]);
    expect(t.p.households).toBe(420 - 24);
  });
  it('every day is eaten once, whenever the siege begins and ends', () => {
    // Shut in on day 13. On day 15 they count the bread of fifteen days, and the garrison's of three.
    const t = siege(12 * DAY, 11340, 0);
    t.until(10);
    expect(t.p.larder).toBe(11340);
    t.until(15);
    expect(t.p.larder).toBe(11340 - 840 - 6);
    t.until(20);
    // It is lifted on day 22, and ten days are left for the end of the month.
    t.lift();
    expect(lookIn(t.c, 21 * DAY)).toEqual([]);
    t.until(30);
    const left = 11340 - 1680 - 6 - 10;
    expect(t.p.larder).toBe(left - Math.floor((left * 15) / 1000));
    t.until(60);
    expect(t.p.larder).toBe(left - Math.floor((left * 15) / 1000) - 1680 - Math.floor(((left - Math.floor((left * 15) / 1000) - 1680) * 15) / 1000));
  });
  it('on day 20 holders share what is still to be eaten, and in a siege nobody needs to', () => {
    const t = siege(0, 1000, 5000), at = 19 * DAY;
    t.until(15);
    expect(lookIn(t.c, at)).toEqual([]);
    t.lift();
    // Half of a month is counted, and 130 sacks are left for the 840 of the other half.
    expect(lookIn(t.c, at).map((a) => a.give[0]!.n)).toEqual([840 - 130]);
  });
  it('each day of month 7 takes a thirtieth of the cut, and the tenth knows it a month later', () => {
    const july = 6 * MONTH;
    const cut = (since: Int, lifted: Int): Int[] => {
      const t = siege(since, 99999, 0, 0), seat = place(t.s, 'l:great', { kind: 'town' });
      t.s.slices.land.roads.push(road(TOWN, 'l:great', 5));
      power(t.s, 'w:other', 'l:great');
      t.s.slices.rivals.powers['w:you']!.under = 'w:other';
      t.until(180);
      t.p.stock.grain = 0;
      // The larders before the cut are full enough for everybody.
      for (let d = 185; d <= 210; d += 5) { if (d > lifted) t.lift(); t.until(d); }
      const tenth = t.p.stock.grain;
      t.lift();
      const [paid] = of(t.until(240), 'tenth.paid');
      expect(seat.stock.grain > 1000).toBe(tenth > 0);
      return [tenth, paid?.data.sacks ?? 0];
    };
    expect(cut(july, 180)).toEqual([2772, 1386]);
    expect(cut(july, 999)).toEqual([0, 0]);
    expect(cut(0, 999)).toEqual([0, 0]);
    // Ten days at the beginning, or the last three.
    expect(cut(july, 190)).toEqual([1848, 924]);
    expect(cut(july + 27 * DAY, 999)).toEqual([2494, 1247]);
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
  /** One year up to the evening of the cut, and the stores as they stand then. */
  const cut = (t: ReturnType<typeof realm>): [Int, Int] => {
    for (let m = 1; m <= 7; m++) step(t.s, t.c, endOf(m), t.lean);
    return [t.p.stock.grain, t.seat.stock.grain];
  };
  it('half of the tenth on the last day of month 8, and carts at half pace lose a tenth of it in five days', () => {
    for (const [days, tenths, sacks, lost] of [[3, 10, 1650, 198], [5, 10, 1650, 330], [11, 10, 1650, 726], [5, 8, 1320, 264], [2, 6, 990, 79], [30, 10, 1650, 1650]] as const) {
      const t = realm(days, tenths), [ours, theirs] = cut(t);
      const facts = income(t.s, t.c, endOf(8), t.lean), [paid] = of(facts, 'tenth.paid'), drawn = of(facts, 'stock.drawn').filter((f) => f.data.stock === 'grain');
      expect(paid).toMatchObject({ where: 'l:vale', by: 'p:h-vale', data: { to: 'w:you', sacks, due: 1650 }, charges: [], because: [{ kind: tenths < 10 ? 'burden' : 'habit' }] });
      expect(drawn.map((f) => [f.data.n, f.data.to, f.cause])).toEqual([[sacks - lost, 'l:seat', [paid!.id]], [lost, null, [paid!.id]]].filter(([n]) => n !== 0));
      expect([ours - t.p.stock.grain, t.seat.stock.grain - theirs]).toEqual([sacks, sacks - lost]);
    }
  });
  it('only what is still owed after what was fetched since the cut, and no more than there is', () => {
    const paid = (tenths: Int, fetched: Int, about: 's:silver' | null = null, there?: Int, at = endOf(7) + DAY) => {
      const t = realm(5, tenths);
      cut(t);
      store(t.s, {
        kind: 'tenth.paid', at, where: 'l:vale', by: 'p:h-seat', who: [], data: { to: 'w:you', sacks: fetched, due: 1650 }, charges: [], cause: [], seenBy: [],
        act: { by: 'p:h-seat', verb: 'go', to: [], venue: 'hall', at: 'l:vale', before: [], about, say: { aim: 'collect', about, at: 'l:vale', by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [] }, give: [], want: [], until: null },
      });
      if (there !== undefined) t.p.stock.grain = there;
      return of(income(t.s, t.c, endOf(8), t.lean), 'tenth.paid').map((f) => [f.data.sacks, f.data.due, f.because![0].line]);
    };
    expect(paid(10, 1000)).toEqual([[650, 650, 'because.tenth-full']]);
    expect(paid(8, 1000)).toEqual([[320, 650, 'because.tenth-short']]);
    expect(paid(8, 1320)).toEqual([]);
    expect(paid(10, 2000)).toEqual([]);
    expect(paid(10, 90, 's:silver')).toEqual([[1650, 1650, 'because.tenth-full']]);
    // What was fetched before the cut was last year's.
    expect(paid(10, 1000, null, undefined, endOf(6))).toEqual([[1650, 1650, 'because.tenth-full']]);
    expect(paid(10, 1000, null, 100)).toEqual([[100, 650, 'because.store-empty']]);
    expect(paid(10, 1000, null, 0)).toEqual([[0, 650, 'because.store-empty']]);
  });
  it('nothing where neither cart nor boat gets through, but silver goes all the same', () => {
    const t = realm(3);
    t.c.mine.roads = [road('l:seat', 'l:vale', 3, null, 'pass')];
    cut(t);
    expect(of(income(t.s, t.c, endOf(8)), 'stock.drawn').map((f) => f.data.stock)).toEqual(['silver']);
    // Along the coast it goes by boat, which loses next to nothing: three days of walking are one of sailing.
    const coast = realm(3);
    coast.c.mine.roads = [road('l:seat', 'l:vale', 3, 3, 'coast')];
    cut(coast);
    expect(of(income(coast.s, coast.c, endOf(8)), 'stock.drawn').filter((f) => f.data.stock === 'grain').map((f) => f.data.n)).toEqual([1650 - 3, 3]);
  });
  it('before the eyes of whoever runs the seat and whoever heads the power, if they are there', () => {
    const sees = (...away: [PersonId, PlaceId][]): PersonId[] => {
      const t = realm(3);
      t.s.slices.rivals.powers['w:you']!.head = 'p:you';
      t.s.slices.court.people['p:you'] = personOf({ id: 'p:you', as: 'head', at: 'l:seat', people: 'n:river' }, 0);
      cut(t);
      for (const [who, at] of away) t.s.slices.time.bodies[who] = { at, doing: null, paused: null, then: [] };
      return of(income(t.s, t.c, endOf(8)), 'tenth.paid')[0]!.seenBy;
    };
    expect(sees()).toEqual(['p:h-vale', 'p:v-vale', 'p:h-seat', 'p:v-seat', 'p:you']);
    expect(sees(['p:you', 'l:elsewhere'], ['p:h-seat', 'l:vale'], ['p:h-vale', 'l:elsewhere'])).toEqual(['p:v-vale', 'p:v-seat']);
    expect(sees(['p:you', 'l:vale'])).toEqual(['p:h-vale', 'p:v-vale', 'p:you', 'p:h-seat', 'p:v-seat']);
  });
  it('because it has always gone there, or because the place came in', () => {
    const t = realm(3), came = (to: 'w:you' | null): FactId => store(t.s, { kind: 'place.joined', at: -DAY, where: 'l:vale', by: null, who: [], act: null, data: { from: null, to }, charges: [], cause: [], seenBy: [] });
    const joined = came('w:you');
    // A new voice is kept there too, and is no reason to pay anybody.
    t.c.mine.kept['l:vale'] = [joined, came(null), store(t.s, { kind: 'person.died', at: 0, where: 'l:vale', by: null, who: [], act: null, data: { of: 'age' }, charges: [], cause: [], seenBy: [] })];
    cut(t);
    const [paid] = of(income(t.s, t.c, endOf(8)), 'tenth.paid');
    expect(paid!.cause).toEqual([joined]);
    for (let m = 9; m <= 19; m++) step(t.s, t.c, m * MONTH - 1);
    expect(of(income(t.s, t.c, endOf(8, 2)), 'tenth.paid')[0]!.cause).toEqual([paid!.id]);
  });
  it('the same tenth even if people have come and gone and hands were called since the cut', () => {
    const t = realm(3);
    for (let m = 1; m <= 6; m++) step(t.s, t.c, endOf(m));
    draw(t.s, t.c, endOf(6) + 1, 'l:vale', 'hands', 50);
    // The cut comes in on the day on which the hungry leave, and they are counted at the place where they worked.
    t.p.larder = 0;
    const before = t.p.stock.grain - Math.floor((t.p.stock.grain * 15) / 1000);
    expect(of(step(t.s, t.c, endOf(7)), 'moved-house')).toHaveLength(1);
    const tenth = t.p.stock.grain - before;
    expect(tenth).toBe(Math.floor((500 * 66 - 50 * 40) / 10));
    draw(t.s, t.c, endOf(7) + DAY, 'l:vale', 'hands', 100);
    expect(of(income(t.s, t.c, endOf(8)), 'tenth.paid')[0]!.data.due).toBe(Math.floor(tenth / 2));
  });
  it('half of the dues on the last day of every month, with no word about it', () => {
    const t = realm(5), sums = [1, 2].map((year) => Array.from({ length: 12 }, (_, i) => {
      const drawn = of(income(t.s, t.c, endOf(i + 1, year)), 'stock.drawn').filter((f) => f.data.stock === 'silver');
      expect(drawn.every((f) => f.where === 'l:vale' && f.data.to === 'l:seat' && f.seenBy.length === 0 && f.because![0].line === 'because.tenth-full')).toBe(true);
      return drawn.reduce((sum, f) => sum + f.data.n, 0);
    }));
    // A town of 500 inland yields its ruler 62 a year, five or six a month.
    expect(sums).toEqual([[5, 5, 5, 5, 6, 5, 5, 5, 5, 6, 5, 5], [5, 5, 5, 5, 6, 5, 5, 5, 5, 6, 5, 5]]);
    expect([t.p.stock.silver, t.seat.stock.silver]).toEqual([100 + 2 * (125 - 62), 2 * (105 + 62)]);
  });
  it('less for as long as it takes if somebody fetched ahead, and what did not come is not asked for later', () => {
    const paid = (tenths: (month: Int) => Int, silver = 100, fetched = 0): Int[] => {
      const t = realm(5);
      t.p.stock.silver = silver;
      if (fetched > 0) draw(t.s, t.c, DAY, 'l:vale', 'silver', fetched, 'l:seat');
      return [1, 2, 3, 4, 5, 6].map((m) => of(income(t.s, t.c, endOf(m), { tenths: () => tenths(m) }), 'stock.drawn').reduce((sum, f) => sum + f.data.n, 0));
    };
    expect(paid(() => 10)).toEqual([5, 5, 5, 5, 6, 5]);
    expect(paid(() => 10, 100, 12)).toEqual([0, 0, 3, 5, 6, 5]);
    expect(paid((m) => (m < 3 ? 6 : 10))).toEqual([3, 3, 5, 5, 6, 5]);
    // An empty chest is no excuse, because the dues have just come in.
    expect(paid(() => 10, 0)).toEqual([5, 5, 5, 5, 6, 5]);
  });
  it('nothing from a seat, from a place that stands alone, or into or out of a siege', () => {
    const t = realm(3), shut = realm(3), alone = realm(3), burned = realm(3);
    alone.p.answersTo = null;
    burned.seat.households = 0;
    for (const x of [t, shut, alone, burned]) cut(x);
    t.s.slices.war.sieges.push({ at: 'l:vale', by: 'w:other', since: endOf(7) + DAY, halfRations: false, offer: null });
    shut.s.slices.war.sieges.push({ at: 'l:seat', by: 'w:other', since: endOf(7) + DAY, halfRations: false, offer: null });
    for (const x of [t, shut, alone, burned]) expect(income(x.s, x.c, endOf(8))).toEqual([]);
    const open = realm(3);
    cut(open);
    expect(income(open.s, open.c, endOf(8)).map((f) => f.kind)).toEqual(['stock.drawn', 'tenth.paid', 'stock.drawn', 'stock.drawn']);
  });
  it('from the seat of a ruler who stands under another only half the tenth, and its growth stays', () => {
    const t = realm(3, 10, { 'land.growth': 2 }), great = place(t.s, 'l:great', { households: 900 });
    t.s.slices.land.roads.push(road('l:seat', 'l:great', 3));
    power(t.s, 'w:other', 'l:great');
    t.s.slices.rivals.powers['w:you']!.under = 'w:other';
    cut(t);
    const facts = income(t.s, t.c, endOf(8));
    // The place pays its own ruler as ever, and only the tenth of the seat itself goes on.
    expect(of(facts, 'tenth.paid').map((f) => [f.where, f.data.to, f.data.due])).toEqual([['l:seat', 'w:other', 1386], ['l:vale', 'w:you', 1650]]);
    expect(of(facts, 'stock.drawn').filter((f) => f.data.stock === 'silver').map((f) => f.where)).toEqual(['l:vale']);
    const [seat, others] = [t.seat.households, great.households];
    expect(of(step(t.s, t.c, endOf(12)), 'moved-house').map((f) => [f.where, f.data.to])).toEqual([['l:vale', 'l:seat']]);
    expect([t.seat.households, great.households]).toEqual([seat + 8 + 10, others + 18]);
  });
  it('and the young families, if it answers in full, is near and the seat was never short', () => {
    const end = (days: Int, tenths: Int, before: (t: ReturnType<typeof realm>) => void = () => {}): Int[] => {
      const t = realm(days, tenths, { 'land.growth': 2 });
      before(t);
      step(t.s, t.c, endOf(12), t.lean);
      return [t.p.households, t.seat.households];
    };
    const short = (at: PlaceId, year = 1) => (t: ReturnType<typeof realm>): void => {
      store(t.s, { kind: 'store.short', at: endOf(5, year), where: at, by: null, who: [], act: null, data: { sacks: 9 }, charges: [], cause: [], seenBy: [] });
    };
    expect(end(5, 10)).toEqual([500, 438]);
    expect(end(6, 10)).toEqual([510, 428]);
    expect(end(5, 8)).toEqual([510, 428]);
    expect(end(5, 10, short('l:seat'))).toEqual([510, 420]);
    expect(end(5, 10, short('l:vale'))).toEqual([500, 428]);
    expect(end(5, 10, short('l:vale', 0))).toEqual([500, 438]);
    // Fifty of 500 hungry families leave on the last day of the year, and nobody grows there.
    expect(end(5, 10, ({ p }) => { p.larder = 0; p.stock.grain = 0; })).toEqual([450, 479]);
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
    store(t.s, { kind: 'order.done', at: endOf(3), where: TOWN, by: 'p:h-weir', who: [], act: null, data: { aim: 'build' }, charges: [], cause: [], seenBy: [] });
    const [done] = of(step(t.s, t.c, endOf(4)), 'work.done');
    expect(done).toMatchObject({ by: 'p:h-weir', data: { what: 'bank' } });
    expect(t.s.facts[done!.cause[0]!]).toMatchObject({ kind: 'order.done', at: DAY });
    expect([t.p.works[0]!.left, t.p.wall, finished(t.p, 'bank')]).toEqual([0, 1, true]);
  });
  it('a bank adds nothing to a wall of stone', () => {
    const t = build('bank', 'p:master', 1);
    t.p.wall = 2;
    step(t.s, t.c, endOf(2));
    expect([finished(t.p, 'bank'), t.p.wall]).toEqual([true, 2]);
  });
  it('one after the other, in the order of the list', () => {
    const t = build('bank', 'p:master', 150);
    t.p.works.push({ what: 'granary', since: DAY, left: 100, inCharge: 'p:master' });
    const seen = [2, 3, 4].map((m) => { step(t.s, t.c, endOf(m)); return t.p.works.map((w) => w.left); });
    expect(seen).toEqual([[10, 100], [0, 100], [0, 0]]);
    // One that nobody looks after does not hold up the next.
    const idle = build('bank', null);
    idle.p.works.push({ what: 'granary', since: DAY, left: 200, inCharge: 'p:master' });
    step(idle.s, idle.c, endOf(2));
    expect(idle.p.works.map((w) => w.left)).toEqual([100, 60]);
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
    day(t.s, t.c, endOf(2));
    expect(other.stock.silver).toBeGreaterThan(0);
    expect(t.c.mine.roads).not.toBe(before);
    expect(t.c.mine.roads.map((r) => [r.days.summer, r.days.winter])).toEqual([[1, 2], [1, null], [1, 1], [2, 2]]);
    expect(ways(t.c.mine).days[ways(t.c.mine).at[TOWN]!]![ways(t.c.mine).at['l:camp-2']!]).toBe(3);
    expect(users()).toEqual({ [TOWN]: 3 });
    other.works.push({ what: 'bridge', since: 0, left: 0, inCharge: null });
    expect(users()).toEqual({ [TOWN]: 2, 'l:ford': 1 });
  });
});

describe('who pays at a crossing, who sees what, and what never goes below nothing', () => {
  it('a place pays at the market nearest to it, the first by id of two, and a harbour takes no toll', () => {
    const t = town({}, 4);
    place(t.s, 'l:ford', { gift: 'crossing' });
    place(t.s, 'l:bay', { kind: 'harbour' });
    t.c.mine.roads = [road(TOWN, 'l:camp-0', 2), road(TOWN, 'l:camp-1', 2), road('l:camp-1', 'l:ford', 2), road(TOWN, 'l:camp-2', 3), road('l:camp-2', 'l:bay', 1)];
    expect(tolls(monthOn(t.c, endOf(2)), living(t.c))).toEqual({ [TOWN]: 1, 'l:ford': 1 });
  });
  it('whoever is on a journey hears of it later, and whoever stands at the gate is in the town', () => {
    const t = town({ 'land.fire': 1000 }, 0), seen = (at: Int): PersonId[] => of(step(t.s, t.c, at), 'fire')[0]!.seenBy;
    t.s.slices.time.bodies['p:v-weir'] = { at: 'l:weir/gate', doing: null, paused: null, then: [] };
    expect(seen(endOf(2))).toEqual(['p:h-weir', 'p:v-weir']);
    t.s.slices.time.bodies['p:h-weir'] = { at: 'l:weirfield', doing: null, paused: null, then: [] };
    expect(seen(endOf(3))).toEqual(['p:v-weir']);
  });
  it('more is asked for than there is, or more families go than have hands at home', () => {
    const t = town({}, 1), base = { by: null, who: [], act: null, charges: [], cause: [], seenBy: [] };
    heard({ ...base, id: 'f:9', kind: 'stock.drawn', at: 0, where: TOWN, data: { from: TOWN, stock: 'grain', n: 9999, to: null } }, t.c);
    expect(t.p.stock.grain).toBe(0);
    Object.assign(t.p, { larder: 0, stock: { grain: 0, silver: 0, hands: 3 } });
    step(t.s, t.c, endOf(1));
    // Of 420 hungry families 42 go, though only three have a hand at home.
    expect([t.p.households, t.p.stock.hands]).toEqual([378, 0]);
  });
  it('and a place does not burn in the same months every year', () => {
    const t = town({ 'land.fire': 500 }, 0);
    const [first, second] = [1, 2].map((y) => [1, 2, 3, 4, 5, 6, 7, 8].map((m) => of(step(t.s, t.c, endOf(m, y)), 'fire').length));
    expect(first).not.toEqual(second);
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
        const facts = day(s, c, endOf(m), { tenths: (at) => (at < 'l:m' ? 10 : 6) });
        // What the carts of month 8 brought and lost does not go to the mice, or goes to those at the seat.
        for (const f of of(facts, 'stock.drawn')) if (f.data.stock === 'grain') { then[f.data.from]!.stock.grain -= f.data.n; if (f.data.to) then[f.data.to]!.stock.grain += f.data.n; }
        facts.forEach((f) => seen.add(f.kind));
        const burned = new Set(of(facts, 'fire').map((f) => f.where));
        for (const p of Object.values(then)) {
          const away = p.households - p.stock.hands, bread = Math.min(p.larder, p.households * (m === 11 ? 6 : 4) - away);
          let larder = p.larder - bread, store = p.stock.grain;
          want -= bread + Math.floor((larder * 15) / 1000) + Math.floor((store * 15) / 1000);
          larder -= Math.floor((larder * 15) / 1000);
          store -= Math.floor((store * 15) / 1000);
          if (m === 7) {
            // They left on the last evening but one of month 1, a minute more than a day before its end.
            const sowing = places.findIndex((q) => q.id === p.id) < 9 ? 30 * (DAY + 1) : 0;
            const cut = Math.floor((p.households * 66 * s.slices.land.sky[0]!.harvest) / 100) - Math.floor((40 * away * MONTH + 15 * sowing) / MONTH);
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
      for (let m = 1; m <= 12; m++) day(s, c, endOf(m));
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
    // Nobody sees into a larder from afar, so the voice does it while the holder is away.
    const by = (): (PersonId | undefined)[] => ['l:camp-3', TOWN].map((id) => lookIn(t.c, at).find((a) => a.at === id)?.by);
    t.s.slices.time.bodies['p:h-camp-3'] = { at: { road: ['l:camp-3', TOWN], left: 0, due: DAY }, doing: null, paused: null, then: [] };
    expect(by()).toEqual(['p:v-camp-3', 'p:h-weir']);
    t.s.slices.court.leader = 'p:h-weir';
    expect(by()).toEqual(['p:v-camp-3', undefined]);
    t.s.slices.court.people['p:h-camp-3']!.dead = 0;
    expect(lookIn(t.c, at)).toEqual([]);
  });
  it('a fire takes a twentieth of the larders and a quarter of the store', () => {
    const t = town({ 'land.fire': 1000 }, 0), first = step(t.s, t.c, endOf(1));
    // In the first month nobody could have said so.
    expect([of(first, 'fire'), t.p.larder, t.p.stock.grain]).toEqual([[], 9516, 1379]);
    Object.assign(t.p, { larder: 11340, stock: { grain: 1400, silver: 0, hands: 420 } });
    const fires = of(step(t.s, t.c, endOf(2)), 'fire');
    expect([t.p.larder, t.p.stock.grain]).toEqual([9516 - 475, 1379 - 344]);
    expect(fires).toMatchObject([{ where: TOWN, cause: [], charges: [{ fn: 'F', size: 3, sign: 1, mode: 'asked', act: 'crisis' }] }]);
  });
  it('and a month before every fire somebody there says that the thatch is dry', () => {
    const t = town({ 'land.fire': 300 }, 3), signs = new Set<string>(), fires: string[] = [];
    for (let m = 1; m <= 40; m++) {
      t.p.larder = 99999;
      const facts = step(t.s, t.c, m * MONTH - 1);
      for (const f of of(facts, 'fire')) fires.push(`${f.where} ${m}`);
      for (const f of of(facts, 'sign')) {
        expect(f).toMatchObject({ data: { line: 'sign.fire' }, charges: [], cause: [], seenBy: [`p:h-${f.where!.slice(2)}`, `p:v-${f.where!.slice(2)}`] });
        signs.add(`${f.where} ${m + 1}`);
      }
    }
    expect(fires.length).toBeGreaterThan(20);
    expect([...signs].filter((x) => !x.endsWith(' 41')).sort()).toEqual([...fires].sort());
  });
});
