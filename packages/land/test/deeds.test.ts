import { describe, expect, it } from 'vitest';
import type { Act, Aim, Charge, Fact, FactId, Goal, Outcome, PersonId, Place, PlaceId, Road, Sentence, State } from '@holds/contracts';
import { ctxOf, emptyState, kitWith, personOf, placeOf, store } from '../lab/state.ts';
import { DAY, MONTH, YEAR } from '../src/calendar.ts';
import { can, deeds, share } from '../src/deeds.ts';
import { heard } from '../src/month/index.ts';

const charge: Charge = { fn: 'S', size: 2, sign: -1, mode: 'gave', on: ['p:pell'] };
/** What Mind answers, and the acts it was asked about. */
const mind = { says: [charge], asked: [] as Act[] };
const kit = kitWith({
  mind: { charge: (a: Act) => { mind.asked.push(a); return mind.says; } } as unknown as ReturnType<typeof kitWith>['ask']['mind'],
  voice: { text: (said: { key: string }) => `(${said.key})` } as unknown as ReturnType<typeof kitWith>['ask']['voice'],
});

/** Your seat, a mill town two days off by road, a river town one day off, and a camp behind a pass. */
function world(now = 10 * DAY): State {
  const s = emptyState(1);
  s.slices.time.now = now;
  const place = (id: PlaceId, holder: PersonId, voice: PersonId, more: Partial<Place>): void => {
    s.slices.land.places[id] = {
      id, name: 'place.x', people: 'n:river', x: 0, y: 0, kind: 'town', households: 400, larder: 1000, stock: { grain: 1000, silver: 100, hands: 400 }, wall: 0,
      gift: null, holder, voice, answersTo: 'w:you', works: [], ...more,
    };
    for (const who of [holder, voice]) s.slices.court.people[who] = personOf({ id: who, as: 'holder', at: id, people: 'n:river' }, 0);
  };
  place('l:seat', 'p:you', 'p:anwe', { stock: { grain: 1000, silver: 300, hands: 400 } });
  place('l:mill', 'p:pell', 'p:sivra', {});
  place('l:ford', 'p:teml', 'p:teml', { households: 200, stock: { grain: 0, silver: 0, hands: 200 } });
  place('l:camp', 'p:orr', 'p:orr', { kind: 'camp', households: 80, answersTo: null });
  const road = (a: string, b: string, kind: Road['kind'], days: number): Road => ({ id: `r:${a}--${b}`, a: `l:${a}`, b: `l:${b}`, kind, days: { summer: days, winter: kind === 'pass' ? null : days } });
  s.slices.land.roads = [road('seat', 'mill', 'road', 2), road('seat', 'ford', 'river', 1), road('mill', 'camp', 'pass', 1)];
  s.slices.rivals.powers['w:you'] = { id: 'w:you', name: 'power.x', head: 'p:you', seat: 'l:seat', council: [], heir: null, under: null, custom: 'custom.eldest' };
  return s;
}
const act = (more: Partial<Act>): Act => ({ by: 'p:you', verb: 'share', to: [], venue: 'hall', at: 'l:seat', before: [], about: null, say: null, give: [], want: [], until: null, ...more });
const gets = (who: Goal['who'], what: 's:grain' | 's:silver', n: number): Goal => ({ that: 'gets', who, what, n });
/** Somebody has gone there with a sentence. */
const goes = (by: PersonId, at: PlaceId, aim: Aim, say: Partial<Sentence> = {}, stock: Sentence['means']['stock'] = {}): Act => act({
  by, verb: 'go', at,
  say: { aim, about: null, at: null, by: null, means: { stock, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [], ...say },
});
/** Does it, and lets Land hear its own facts as the kernel would. */
function run(s: State, a: Act): Fact[] {
  const c = ctxOf(s, kit), work = a.verb === 'share' ? share : deeds[a.say!.aim as keyof typeof deeds];
  const o: Outcome<'land'> = work(a, c), ids: FactId[] = [];
  for (const f of o.facts) ids.push(store(s, { ...f, cause: f.cause.map((x) => (typeof x === 'number' ? ids[x]! : x)) }));
  for (const id of ids) heard(s.facts[id]!, c);
  return ids.map((id) => s.facts[id]!);
}
const all = (s: State, stock: 'grain' | 'silver'): number =>
  Object.values(s.slices.land.places).reduce((sum, p) => sum + p.stock[stock] + (stock === 'grain' ? p.larder : 0), 0);
const kinds = (facts: Fact[]): string[] => facts.map((f) => f.kind);
const why = (facts: Fact[]): string | undefined => facts[0]?.because?.[0].line;

describe('sharing out', () => {
  it('fills the larders of the town out of its store', () => {
    const s = world(), facts = run(s, act({ give: [gets('l:seat', 's:grain', 300)] }));
    expect([placeOf(s, 'l:seat').stock.grain, placeOf(s, 'l:seat').larder]).toEqual([700, 1300]);
    expect(facts).toMatchObject([{ kind: 'shared', where: 'l:seat', by: 'p:you', act: { at: 'l:seat', give: [{ n: 300 }] }, charges: [charge], because: [{ kind: 'want', line: 'because.want' }] }]);
    expect(facts[0]!.seenBy.sort()).toEqual(['p:anwe', 'p:you']);
  });
  it('sends carts to another place, and they lose a part', () => {
    const s = world(), before = all(s, 'grain'), [shared] = run(s, act({ give: [gets('l:mill', 's:grain', 500)] }));
    expect([placeOf(s, 'l:seat').stock.grain, placeOf(s, 'l:mill').larder, placeOf(s, 'l:mill').stock.grain]).toEqual([500, 1460, 1000]);
    expect(before - all(s, 'grain')).toBe(40);
    expect(shared).toMatchObject({ where: 'l:mill', who: ['p:pell', 'p:sivra'], act: { give: [{ who: 'l:mill', n: 460 }] } });
    expect(shared!.seenBy).toEqual(expect.arrayContaining(['p:you', 'p:pell', 'p:sivra']));
  });
  it('gives silver to a place or a person', () => {
    const s = world(), facts = run(s, act({ give: [gets('l:mill', 's:silver', 50), gets('p:teml', 's:silver', 20), gets('p:orr', 's:grain', 5), gets('l:seat', 's:silver', 30)] }));
    expect([placeOf(s, 'l:seat').stock.silver, placeOf(s, 'l:mill').stock.silver, placeOf(s, 'l:seat').stock.grain]).toEqual([200, 150, 995]);
    expect(facts.filter((f) => f.kind === 'shared').map((f) => [f.where, f.who, f.act?.give.length])).toEqual([
      ['l:mill', ['p:pell', 'p:sivra'], 1], ['l:seat', ['p:teml', 'p:orr'], 2], ['l:seat', ['p:you', 'p:anwe'], 1],
    ]);
    expect(facts.filter((f) => f.kind === 'stock.drawn').map((f) => f.data)).toEqual([
      { from: 'l:seat', stock: 'silver', n: 50, to: 'l:mill' }, { from: 'l:seat', stock: 'grain', n: 5, to: null },
      { from: 'l:seat', stock: 'silver', n: 20, to: null }, { from: 'l:seat', stock: 'silver', n: 30, to: null },
    ]);
  });
  it('gives nothing that is not there, and cuts the end of the list', () => {
    const s = world(), facts = run(s, act({ give: [gets('l:seat', 's:grain', 800), gets('p:teml', 's:grain', 300), gets('p:orr', 's:grain', 300), gets('p:orr', 's:silver', 999)] }));
    expect(placeOf(s, 'l:seat').stock).toMatchObject({ grain: 0, silver: 0 });
    expect(facts.flatMap((f) => (f.kind === 'shared' ? f.act!.give.map((g) => [g.who, g.n]) : []))).toEqual([['l:seat', 800], ['p:teml', 200], ['p:orr', 300]]);
  });
  it('is measured as a whole, and each place reads its own part of it', () => {
    const s = world(), short: Charge = { fn: 'P', size: 2, sign: -1, mode: 'pressed', on: ['p:teml'], harm: true }, open: Charge = { fn: 'P', size: 1, sign: -1, mode: 'gave', on: [] };
    const carer: Charge = { fn: 'R', size: 2, sign: -1, mode: 'pressed', on: ['p:keth'], harm: true };
    mind.says = [{ ...charge, on: ['p:pell', 'p:teml'] }, short, carer, open];
    const facts = run(s, act({ give: [gets('l:mill', 's:silver', 90), gets('l:ford', 's:silver', 10)] }));
    mind.says = [charge];
    expect(mind.asked.at(-1)!.give).toEqual([gets('l:mill', 's:silver', 90), gets('l:ford', 's:silver', 10)]);
    expect(facts.filter((f) => f.kind === 'shared').map((f) => [f.where, f.act!.give.length, f.charges])).toEqual([
      ['l:mill', 1, [charge, carer, open]], ['l:ford', 1, [{ ...charge, on: ['p:teml'] }, short, open]],
    ]);
  });
  it('is seen by those who are there, and by nobody who is away', () => {
    const s = world(), at = (who: PersonId, place: PlaceId): void => { s.slices.time.bodies[who] = { at: place, doing: null, paused: null, then: [] }; };
    at('p:sivra', 'l:camp');
    at('p:teml', 'l:seat/hall');
    const [mill, ford] = run(s, act({ before: ['p:teml', 'p:orr'], give: [gets('l:mill', 's:grain', 50), gets('l:ford', 's:grain', 50)] }));
    expect([mill!.seenBy.sort(), ford!.seenBy.sort()]).toEqual([['p:pell', 'p:teml', 'p:you'], ['p:teml', 'p:you']]);
    at('p:anwe', 'l:camp');
    expect(run(s, goes('p:pell', 'l:mill', 'build'))[0]).toMatchObject({ kind: 'stock.drawn', where: 'l:seat', who: ['p:you', 'p:anwe'], seenBy: ['p:pell', 'p:you'] });
  });
  it('says why if nothing could be given', () => {
    const s = world();
    // No cart crosses a pass, and the ford has nothing.
    const facts = [run(s, act({ by: 'p:pell', at: 'l:mill', give: [gets('l:camp', 's:grain', 10)] })), run(s, act({ by: 'p:teml', at: 'l:ford', give: [gets('l:ford', 's:grain', 10)] }))];
    expect(facts.map((f) => [kinds(f), why(f)])).toEqual([[['order.bent'], 'because.no-way'], [['order.bent'], 'because.store-empty']]);
    expect([all(s, 'grain'), all(s, 'silver')]).toEqual([7000, 500]);
  });
});

describe('feeding a place', () => {
  it('takes what it is told from the store that is named, and says what came', () => {
    const s = world(), order = store(s, { kind: 'order.given', at: 0, where: 'l:seat', by: 'p:you', who: ['p:teml'], act: null, data: null, charges: [], cause: [], seenBy: [] });
    // A boat loses nothing worth counting on one day of river.
    const facts = run(s, { ...goes('p:teml', 'l:ford', 'feed', { about: 'l:seat/granary' }, { grain: 200 }), cause: [order] });
    expect([placeOf(s, 'l:seat').stock.grain, placeOf(s, 'l:ford').larder]).toEqual([800, 1200]);
    expect(facts).toMatchObject([
      { kind: 'shared', where: 'l:ford', act: { say: { means: { stock: { grain: 200 } } } }, charges: [charge], cause: [order], because: [{ kind: 'order', fact: order }] },
      { kind: 'order.done', data: { aim: 'feed' }, charges: [] },
    ]);
    // Mind is asked what a share of this means. In a `go` it would find no gift.
    expect(mind.asked.at(-1)).toMatchObject({ verb: 'share', at: 'l:seat', give: [gets('l:ford', 's:grain', 200)] });
    expect(facts[0]!.act).toMatchObject({ verb: 'go', give: [] });
    // It follows from the grain and answers the order, and nothing in the sentence is open any more.
    expect([facts[1]!.cause, facts[1]!.act!.say!.left, facts[1]!.act!.say!.about]).toEqual([[facts[0]!.id, order], [], 'l:seat/granary']);
    expect(facts[0]!.seenBy.sort()).toEqual(['p:anwe', 'p:teml', 'p:you']);
  });
  it('brings what is lacking until the end of next month if nobody said how much', () => {
    const s = world();
    // Two months of four sacks for 400 households, less the 1,000 they have.
    Object.assign(placeOf(s, 'l:seat').stock, { grain: 9000 });
    run(s, goes('p:pell', 'l:mill', 'feed'));
    expect(placeOf(s, 'l:mill').larder).toBeGreaterThanOrEqual(3200);
    expect(placeOf(s, 'l:mill').larder).toBeLessThan(3205);
  });
  it('looks no further than the cut in month 7, and counts what month 11 takes', () => {
    const lacking = (now: number): number => {
      const s = world(now);
      Object.assign(placeOf(s, 'l:seat').stock, { grain: 9000 });
      placeOf(s, 'l:seat').larder = 0;
      return Number(run(s, goes('p:you', 'l:seat', 'feed'))[0]!.act!.say!.means.stock.grain);
    };
    expect([lacking(6 * MONTH), lacking(5 * MONTH), lacking(9 * MONTH), lacking(11 * MONTH)]).toEqual([1600, 3200, 4000, 3200]);
  });
  it('gives a reason if the store is empty or nobody is hungry', () => {
    const s = world();
    placeOf(s, 'l:ford').larder = 9999;
    expect([why(run(s, goes('p:teml', 'l:seat', 'feed', { about: 'l:ford' }))), why(run(s, goes('p:teml', 'l:ford', 'feed'))), why(run(s, goes('p:teml', 'l:ford', 'feed', { about: 'l:camp' }, { grain: 5 })))])
      .toEqual(['because.store-empty', 'because.not-short', 'because.owes-nothing']);
    expect(all(s, 'grain')).toBe(1000 * 3 + 1000 * 3 + 9999);
  });
});

describe('buying bread', () => {
  const YEAR2 = YEAR + 10 * DAY;
  it.each([['no cut yet', null, 4], ['a bad cut', 60, 2], ['the first year', 80, 4], ['an ordinary cut', 100, 4], ['a good cut', 129, 6]])('after %s', (_name, harvest, sacks) => {
    const s = world(harvest === null ? 10 * DAY : YEAR2);
    // The sky already knows the first cut, and nobody pays for it before it is in.
    s.slices.land.sky = (harvest === null ? [129, 129, 129, 129] : [100, 100, harvest, 100, 100]).map((h, i) => ({ until: (i + 1) * 3 * MONTH - 1, harvest: h, rain: 0, frost: false, flood: false }));
    const facts = run(s, goes('p:teml', 'l:ford', 'spend', {}, { silver: 30 }));
    expect([placeOf(s, 'l:ford').stock.grain, placeOf(s, 'l:seat').stock.silver, kinds(facts)]).toEqual([30 * sacks, 270, ['stock.drawn', 'order.done']]);
  });
  it('buys what is needed, as far as the chest goes, and only for a place that is short', () => {
    const s = world();
    placeOf(s, 'l:seat').stock.silver = 310;
    // 400 households at two months: 3,200 sacks, less 1,000 in the larders and 1,000 in the store.
    run(s, goes('p:pell', 'l:mill', 'spend'));
    expect([placeOf(s, 'l:mill').stock.grain, placeOf(s, 'l:seat').stock.silver]).toEqual([2200, 10]);
    run(s, goes('p:teml', 'l:ford', 'spend'));
    expect([placeOf(s, 'l:ford').stock.grain, placeOf(s, 'l:seat').stock.silver]).toEqual([40, 0]);
    expect(why(run(s, goes('p:teml', 'l:ford', 'spend')))).toBe('because.chest-empty');
    // Bread until the cut in month 7 leaves nothing to buy. With less it buys now, although nobody will be hungry for months.
    Object.assign(placeOf(s, 'l:mill'), { larder: 9000 });
    placeOf(s, 'l:mill').stock.grain = 2300;
    expect(why(run(s, goes('p:pell', 'l:mill', 'spend')))).toBe('because.not-short');
    placeOf(s, 'l:mill').stock.grain = 0;
    placeOf(s, 'l:seat').stock.silver = 10;
    run(s, goes('p:pell', 'l:mill', 'spend'));
    expect([placeOf(s, 'l:mill').stock.grain, placeOf(s, 'l:seat').stock.silver]).toEqual([40, 0]);
  });
  it('pays out of its own chest in a place that answers to nobody', () => {
    const s = world();
    Object.assign(placeOf(s, 'l:camp'), { larder: 0, stock: { grain: 0, silver: 100, hands: 80 } });
    // 80 households at two months are 640 sacks.
    run(s, goes('p:orr', 'l:camp', 'spend', {}, { silver: 60 }));
    expect(placeOf(s, 'l:camp').stock).toMatchObject({ grain: 240, silver: 40 });
  });
  it('buys for a host that stands in a place with full larders', () => {
    const s = world();
    placeOf(s, 'l:mill').larder = 12000;
    s.slices.war.bands['b:one'] = { id: 'b:one', of: 'w:you', captain: 'p:tovrel', from: null, men: 100, mounted: false, at: 'l:mill', homeBy: null, food: 600, unpaid: 0 };
    run(s, goes('p:tovrel', 'l:mill', 'spend'));
    expect([placeOf(s, 'l:mill').stock.grain, placeOf(s, 'l:seat').stock.silver]).toEqual([1080, 280]);
    // At the seat the guard eats out of the store.
    placeOf(s, 'l:seat').larder = 20000;
    s.slices.war.bands['b:one'].at = 'l:seat';
    expect(why(run(s, goes('p:tovrel', 'l:seat', 'spend')))).toBe('because.not-short');
  });
});

describe('collecting', () => {
  it('takes by custom half of a tenth, once a year, and nobody minds', () => {
    const s = world();
    placeOf(s, 'l:mill').stock.grain = 3000;
    // 400 households at 66 sacks: a tenth is 2,640. On two days of road carts lose 8 in a hundred.
    const facts = run(s, goes('p:pell', 'l:mill', 'collect'));
    expect([placeOf(s, 'l:mill').stock.grain, placeOf(s, 'l:seat').stock.grain]).toEqual([1680, 1000 + 1320 - 105]);
    expect(kinds(facts)).toEqual(['stock.drawn', 'stock.drawn', 'tenth.paid', 'order.done']);
    expect(facts[2]).toMatchObject({ where: 'l:mill', data: { to: 'w:you', sacks: 1320, due: 1320 }, charges: [] });
    expect(why(run(s, goes('p:pell', 'l:mill', 'collect')))).toBe('because.paid-already');
  });
  it('is held against them above custom, also in two parts', () => {
    const s = world(), pressed = [{ fn: 'P', size: 2, sign: -1, mode: 'pressed', on: ['p:pell', 'p:sivra'], harm: true }];
    placeOf(s, 'l:mill').stock.grain = 3000;
    const tenths = [800, 800].map((grain) => run(s, goes('p:pell', 'l:mill', 'collect', { about: 's:grain' }, { grain })).find((f) => f.kind === 'tenth.paid'));
    expect(tenths.map((f) => [f?.data, f?.charges])).toEqual([[{ to: 'w:you', sacks: 800, due: 1320 }, []], [{ to: 'w:you', sacks: 800, due: 1320 }, pressed]]);
  });
  it('goes by the last cut, and to the seat of the power somebody heads, whoever is above it', () => {
    const s = world(YEAR + 10 * DAY);
    s.slices.land.sky = [{ until: 9 * MONTH - 1, harvest: 60, rain: 0, frost: false, flood: false }];
    s.slices.rivals.powers['w:great'] = { ...s.slices.rivals.powers['w:you']!, id: 'w:great', head: 'p:orr', seat: 'l:camp' };
    placeOf(s, 'l:seat').answersTo = 'w:great';
    // 400 households at 66 sacks, and 60 in a hundred of that: 15,840.
    expect(run(s, goes('p:you', 'l:mill', 'collect')).find((f) => f.kind === 'tenth.paid')?.data).toEqual({ to: 'w:you', sacks: 792, due: 792 });
    expect(placeOf(s, 'l:seat').stock.grain).toBe(1000 + 792 - 63);
  });
  it('from the seat of a ruler who stands under theirs, the tenth and nothing else', () => {
    const s = world();
    // Now they stand above the ruler of the seat, and a road leads to them.
    s.slices.rivals.powers['w:great'] = { ...s.slices.rivals.powers['w:you']!, id: 'w:great', head: 'p:orr', seat: 'l:camp' };
    placeOf(s, 'l:camp').answersTo = 'w:great';
    s.slices.land.roads = [...s.slices.land.roads, { id: 'r:seat--camp', a: 'l:seat', b: 'l:camp', kind: 'road', days: { summer: 5, winter: 5 } }];
    const asks = (at: PlaceId, about: 's:grain' | 's:silver') => run(s, goes('p:orr', at, 'collect', { about }));
    expect(why(asks('l:seat', 's:grain'))).toBe('because.owes-nothing');
    s.slices.rivals.powers['w:you']!.under = 'w:great';
    expect([why(asks('l:mill', 's:grain')), why(asks('l:seat', 's:silver'))]).toEqual(['because.owes-nothing', 'because.owes-nothing']);
    expect(asks('l:seat', 's:grain').find((f) => f.kind === 'tenth.paid')).toMatchObject({ data: { to: 'w:great', sacks: 1000, due: 1320 }, charges: [] });
    expect(placeOf(s, 'l:camp').stock.grain).toBe(1000 + 800);
  });
  it('silver only as far as it has not been brought already', () => {
    const s = world(6 * MONTH), brought = { where: 'l:mill' as const, by: null, who: [], act: null, kind: 'stock.drawn' as const, charges: [], cause: [], seenBy: [] };
    for (let m = 1; m <= 6; m++) store(s, { ...brought, at: m * MONTH - DAY, data: { from: 'l:mill', stock: 'silver', n: 4, to: 'l:seat' } });
    const facts = run(s, goes('p:pell', 'l:mill', 'collect', { about: 's:silver' }));
    expect([kinds(facts), placeOf(s, 'l:mill').stock.silver]).toEqual([['stock.drawn', 'order.done'], 100 - 26]);
  });
  it('does not count what went to an earlier ruler', () => {
    const s = world(), paid = { at: 0, where: 'l:mill' as const, by: null, who: [], act: null, charges: [], cause: [], seenBy: [] };
    placeOf(s, 'l:mill').stock.grain = 3000;
    store(s, { ...paid, kind: 'tenth.paid', data: { to: 'w:old', sacks: 1320, due: 1320 } });
    store(s, { ...paid, kind: 'tenth.paid', data: { to: 'w:you', sacks: 320, due: 1320 } });
    expect(run(s, goes('p:pell', 'l:mill', 'collect')).find((f) => f.kind === 'tenth.paid')?.data).toEqual({ to: 'w:you', sacks: 1000, due: 1320 });
  });
  it('takes silver, which loses nothing on the way', () => {
    const s = world();
    // 400 households away from a market pay 100 silver a year. The fact names all that is gone, or nobody could add up that it was too much.
    const [first, second] = [run(s, goes('p:pell', 'l:mill', 'collect', { about: 's:silver' })), run(s, goes('p:pell', 'l:mill', 'collect', { about: 's:silver' }, { silver: 500 }))];
    expect(kinds(first)).toEqual(['stock.drawn', 'order.done']);
    expect(second.find((f) => f.kind === 'tenth.paid')).toMatchObject({ data: { sacks: 100, due: 50 }, charges: [{ fn: 'P', harm: true }] });
    expect([placeOf(s, 'l:mill').stock.silver, placeOf(s, 'l:seat').stock.silver, all(s, 'silver')]).toEqual([0, 400, 500]);
  });
  it('takes four times as much silver from a market, and counts nothing that went elsewhere', () => {
    const s = world(), went = { at: 0, where: 'l:mill' as const, by: null, who: [], act: null, kind: 'stock.drawn' as const, charges: [], cause: [], seenBy: [] };
    Object.assign(placeOf(s, 'l:mill'), { kind: 'harbour', stock: { grain: 0, silver: 900, hands: 400 } });
    store(s, { ...went, data: { from: 'l:mill', stock: 'silver', n: 20, to: 'l:ford' } });
    store(s, { ...went, data: { from: 'l:mill', stock: 'hands', n: 30, to: 'l:seat' } });
    store(s, { ...went, data: { from: 'l:mill', stock: 'silver', n: 50, to: 'l:seat' } });
    run(s, goes('p:pell', 'l:mill', 'collect', { about: 's:silver' }));
    expect(placeOf(s, 'l:mill').stock.silver).toBe(900 - 150);
    // More was named last time than has gone within a year. A fact never names less than what it is about.
    store(s, { ...went, kind: 'tenth.paid', act: goes('p:pell', 'l:mill', 'collect', { about: 's:silver' }), data: { to: 'w:you', sacks: 500, due: 200 } });
    expect(run(s, goes('p:pell', 'l:mill', 'collect', { about: 's:silver' }, { silver: 30 })).find((f) => f.kind === 'tenth.paid')?.data).toMatchObject({ sacks: 30 });
  });
  it('gives a reason if there is nothing to take or no way to take it', () => {
    const s = world();
    s.slices.court.posts['j:x'] = { id: 'j:x', of: 'w:you', at: ['l:seat'], job: 'steward', who: 'p:orr', since: 0, givenBy: 'p:you', handedOver: 0, unpaid: 0 };
    const says = (at: PlaceId): string | undefined => why(run(s, goes('p:orr', at, 'collect', {}, { grain: 100 })));
    expect((['l:ford', 'l:seat', 'l:camp'] as const).map(says)).toEqual(['because.store-empty', 'because.already-there', 'because.owes-nothing']);
    placeOf(s, 'l:camp').answersTo = 'w:you';
    expect([says('l:camp'), all(s, 'grain')]).toEqual(['because.no-way', 7000]);
  });
});

describe('building', () => {
  it('begins the first work that makes sense, and pays for it out of the chest at the seat', () => {
    const s = world(), facts = run(s, goes('p:pell', 'l:mill', 'build'));
    expect(placeOf(s, 'l:mill').works).toEqual([{ what: 'granary', since: 10 * DAY, left: 400, inCharge: 'p:pell' }]);
    expect([kinds(facts), placeOf(s, 'l:seat').stock.silver]).toEqual([['stock.drawn', 'order.done'], 260]);
    run(s, goes('p:pell', 'l:mill', 'build'));
    // There is no river at the mill, so no bridge follows the bank, and a stone wall costs more than there is.
    expect(why(run(s, goes('p:pell', 'l:mill', 'build')))).toBe('because.chest-empty');
    expect(placeOf(s, 'l:mill').works.map((w) => [w.what, w.left])).toEqual([['granary', 400], ['bank', 1000]]);
  });
  it('builds what is named', () => {
    const s = world();
    run(s, goes('p:teml', 'l:ford', 'build', { why: { that: 'gets', who: 'l:ford', what: 'l:ford/bridge' } }));
    expect(placeOf(s, 'l:ford').works).toMatchObject([{ what: 'bridge', left: 2000 }]);
    expect(why(run(s, goes('p:pell', 'l:mill', 'build', { about: 'l:mill/bridge' })))).toBe('because.nothing-to-build');
    expect(why(run(s, goes('p:teml', 'l:ford', 'build', { about: 'l:ford/bridge' })))).toBe('because.nothing-to-build');
  });
  it('builds what the spot is called where somebody was sent, and no wall where a better one stands', () => {
    const s = world(), mill = placeOf(s, 'l:mill');
    run(s, goes('p:teml', 'l:ford/bridge', 'build'));
    expect(placeOf(s, 'l:ford').works).toMatchObject([{ what: 'bridge' }]);
    mill.wall = 1;
    expect(why(run(s, goes('p:pell', 'l:mill', 'build', { about: 'l:mill/bank' })))).toBe('because.nothing-to-build');
    mill.wall = 2;
    expect(why(run(s, goes('p:pell', 'l:mill', 'build', { about: 'l:mill/stone-wall' })))).toBe('because.nothing-to-build');
  });
  it('takes over a work that nobody is in charge of, and does not pay twice', () => {
    const s = world();
    placeOf(s, 'l:ford').works.push({ what: 'bridge', since: 0, left: 700, inCharge: null });
    run(s, goes('p:teml', 'l:ford', 'build'));
    expect([placeOf(s, 'l:ford').works, placeOf(s, 'l:seat').stock.silver]).toEqual([[{ what: 'bridge', since: 0, left: 700, inCharge: 'p:teml' }], 300]);
  });
});

describe('forms', () => {
  const here = (s: State, who: PersonId, at: PlaceId): void => { s.slices.time.bodies[who] = { at, doing: null, paused: null, then: [] }; };
  it('offer nothing that sharing would not give', () => {
    const s = world(), forms = (): ReturnType<typeof can> => can('p:you', ctxOf(s, kit));
    for (const who of ['p:you', 'p:anwe', 'p:teml'] as const) here(s, who, 'l:seat/hall');
    here(s, 'p:pell', 'l:mill');
    expect(forms().map((f) => [f.verb, f.at, f.to, f.costs, f.full])).toEqual([['share', 'l:seat/hall', [], 0, null], ['share', 'l:seat/hall', ['p:anwe', 'p:teml'], 0, null]]);
    for (const f of forms()) for (const g of f.goals!.give!) {
      const t = structuredClone(s), before = [all(t, 'grain'), all(t, 'silver')];
      const facts = run(t, act({ at: f.at, venue: f.venue, to: f.to.slice(0, f.upTo ?? 1), before: f.seenBy, give: [g] })), shared = facts[0]!;
      expect(shared.kind).toBe('shared');
      const came = shared.act!.give[0]!.n!, byCart = g.what === 's:grain' && g.who === 'l:mill';
      if (byCart) expect([came < g.n!, before[0]! - all(t, 'grain')]).toEqual([true, g.n! - came]);
      else expect(came).toBe(g.n);
    }
    // One silver, or four sacks when they arrive, for every eight households: less is not remembered. In round numbers, tens of silver and fifties of sacks.
    expect(forms()[0]!.goals!.give).toEqual([
      gets('l:seat', 's:grain', 1000), gets('l:seat', 's:silver', 50), gets('l:ford', 's:grain', 150), gets('l:ford', 's:silver', 30), gets('l:mill', 's:grain', 250),
      gets('l:mill', 's:silver', 50), gets('l:camp', 's:silver', 10),
    ]);
  });
  it('do not tell what nobody has counted', () => {
    const s = world(), seat = placeOf(s, 'l:seat');
    here(s, 'p:you', 'l:seat');
    here(s, 'p:anwe', 'l:mill');
    const before = can('p:you', ctxOf(s, kit));
    expect(before[0]!.seenBy).toEqual([]);
    Object.assign(seat, { larder: 77, stock: { ...seat.stock, grain: 980, silver: 296 } });
    expect(can('p:you', ctxOf(s, kit))).toEqual(before);
    // What there is can always be shared, down to the last sack.
    Object.assign(seat.stock, { grain: 20, silver: 0 });
    expect(can('p:you', ctxOf(s, kit))[0]!.goals!.give![0]).toEqual(gets('l:seat', 's:grain', 50));
    // Bread for a month is six sacks a household in month 11.
    seat.stock.grain = 5000;
    s.slices.time.now = 10 * MONTH;
    expect(can('p:you', ctxOf(s, kit))[0]!.goals!.give![0]!.n).toBe(2400);
  });
  it('are for whoever holds the place or rules it, while they are there', () => {
    const s = world(), count = (who: PersonId): number => can(who, ctxOf(s, kit)).length;
    expect(count('p:you')).toBe(0);
    here(s, 'p:you', 'l:mill');
    here(s, 'p:sivra', 'l:mill');
    here(s, 'p:orr', 'l:mill');
    expect([count('p:you'), count('p:sivra'), count('p:orr')]).toEqual([2, 0, 0]);
    s.slices.court.people['p:sivra']!.dead = 0;
    expect(can('p:you', ctxOf(s, kit))[1]!.to).toEqual(['p:orr']);
    s.slices.court.people['p:you']!.dead = 0;
    expect(count('p:you')).toBe(0);
    s.slices.court.people['p:you']!.dead = null;
    s.slices.time.bodies['p:you']!.at = { road: ['l:seat', 'l:mill'], left: 0, due: 2 * DAY };
    expect(count('p:you')).toBe(0);
  });
  it('let one ruler send another something by letter, and it lies in the other’s chest', () => {
    const s = world();
    s.slices.rivals.powers['w:orr'] = { id: 'w:orr', name: 'power.y', head: 'p:orr', seat: 'l:camp', council: [], heir: null, under: null, custom: 'custom.eldest' };
    s.slices.rivals.powers['w:pell'] = { ...s.slices.rivals.powers['w:orr'], id: 'w:pell', head: 'p:pell', seat: 'l:mill' };
    const letters = (): (Goal[] | undefined)[] => can('p:you', ctxOf(s, kit)).filter((f) => f.venue === 'letter').map((f) => f.goals!.give);
    here(s, 'p:you', 'l:ford');
    expect(letters()).toEqual([]);
    here(s, 'p:you', 'l:seat');
    // No cart gets over the pass, but silver does.
    expect(letters()).toEqual([[gets('p:orr', 's:silver', 300), gets('p:pell', 's:grain', 1000), gets('p:pell', 's:silver', 300)]]);
    const facts = run(s, act({ venue: 'letter', to: ['p:pell'], give: [gets('p:pell', 's:grain', 500), gets('p:pell', 's:silver', 100)] })), came = placeOf(s, 'l:mill').stock.grain - 1000;
    expect([placeOf(s, 'l:seat').stock.grain, placeOf(s, 'l:seat').stock.silver, placeOf(s, 'l:mill').stock.silver]).toEqual([500, 200, 200]);
    expect([came > 400 && came < 500, facts[0]!.act!.give[0]!.n, facts[0]!.kind, facts[0]!.who]).toEqual([true, came, 'shared', ['p:pell']]);
  });
  it('let a ruler send what was promised, and as much arrives as was said', () => {
    const s = world(), { vows } = s.slices.court, letters = (): (Goal[] | undefined)[] => can('p:you', ctxOf(s, kit)).filter((f) => f.venue === 'letter').map((f) => f.goals!.give);
    here(s, 'p:you', 'l:seat');
    expect(letters()).toEqual([]);
    vows['v:x'] = { id: 'v:x', kind: 'promise', by: 'p:you', to: ['p:pell'], words: act({ verb: 'promise', to: ['p:pell'], give: [gets('p:pell', 's:grain', 50)] }), heard: [], due: 90 * DAY, state: 'open' };
    expect(letters()).toEqual([[gets('p:pell', 's:grain', 50)]]);
    const facts = run(s, act({ venue: 'letter', to: ['p:pell'], give: letters()[0]! })), left = 1000 - placeOf(s, 'l:seat').stock.grain;
    expect([facts[0]!.kind, facts[0]!.who, facts[0]!.act!.give[0]!.n, left > 50 && left < 70, placeOf(s, 'l:mill').stock.grain]).toEqual(['shared', ['p:pell'], 50, true, 1000]);
    vows['v:x'].state = 'kept';
    expect(letters()).toEqual([]);
  });
  it('say why if there is nothing to share', () => {
    const s = world();
    here(s, 'p:teml', 'l:ford');
    expect(can('p:teml', ctxOf(s, kit))).toMatchObject([{ verb: 'share', blocked: { key: 'blocked.store-empty', text: '(blocked.store-empty)' } }]);
  });
});
