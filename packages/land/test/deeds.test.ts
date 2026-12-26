import { describe, expect, it } from 'vitest';
import type { Act, Aim, Charge, Fact, Goal, Outcome, PersonId, Place, PlaceId, Road, Sentence, State } from '@holds/contracts';
import { ctxOf, emptyState, kitWith, personOf, placeOf, store } from '../lab/state.ts';
import { DAY, MONTH, YEAR } from '../src/calendar.ts';
import { can, deeds, share } from '../src/deeds.ts';
import { heard } from '../src/month/index.ts';

const charge: Charge = { fn: 'S', size: 2, sign: -1, mode: 'gave', on: ['p:pell'] };
const kit = kitWith({
  mind: new Proxy({ charge: () => [charge] }, {}) as unknown as ReturnType<typeof kitWith>['ask']['mind'],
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
  const o: Outcome<'land'> = work(a, c), ids = o.facts.map((f) => store(s, f));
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
    const facts = run(s, { ...goes('p:teml', 'l:ford', 'feed', { about: 'l:seat/granary' }, { grain: 200 }), cause: [order] });
    expect([placeOf(s, 'l:seat').stock.grain, placeOf(s, 'l:ford').larder]).toEqual([800, 1192]);
    expect(facts).toMatchObject([
      { kind: 'shared', where: 'l:ford', act: { say: { means: { stock: { grain: 192 } } } }, charges: [charge], cause: [order], because: [{ kind: 'order', fact: order }] },
      { kind: 'order.done', data: { aim: 'feed' }, charges: [] },
    ]);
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
    expect([why(run(s, goes('p:teml', 'l:seat', 'feed', { about: 'l:ford' }))), why(run(s, goes('p:teml', 'l:ford', 'feed')))]).toEqual(['because.store-empty', 'because.not-short']);
    expect(all(s, 'grain')).toBe(1000 * 3 + 1000 * 3 + 9999);
  });
});

describe('buying bread', () => {
  const YEAR2 = YEAR + 10 * DAY;
  it.each([['no cut yet', null, 4], ['a bad cut', 60, 2], ['the first year', 80, 4], ['an ordinary cut', 100, 4], ['a good cut', 129, 6]])('after %s', (_name, harvest, sacks) => {
    const s = world(harvest === null ? 10 * DAY : YEAR2);
    if (harvest !== null) s.slices.land.sky = [100, 100, harvest, 100, 100].map((h, i) => ({ until: (i + 1) * 3 * MONTH - 1, harvest: h, rain: 0, frost: false, flood: false }));
    const facts = run(s, goes('p:teml', 'l:ford', 'spend', {}, { silver: 30 }));
    expect([placeOf(s, 'l:ford').stock.grain, placeOf(s, 'l:seat').stock.silver, kinds(facts)]).toEqual([30 * sacks, 270, ['stock.drawn', 'order.done']]);
  });
  it('buys what is needed, as far as the chest goes, and only for a place that is short', () => {
    const s = world();
    // 400 households at two months: 3,200 sacks, less 1,000 in the larders and 1,000 in the store.
    run(s, goes('p:pell', 'l:mill', 'spend'));
    expect([placeOf(s, 'l:mill').stock.grain, placeOf(s, 'l:seat').stock.silver]).toEqual([2200, 0]);
    expect(why(run(s, goes('p:teml', 'l:ford', 'spend')))).toBe('because.chest-empty');
    placeOf(s, 'l:mill').larder = 3200;
    expect(why(run(s, goes('p:pell', 'l:mill', 'spend')))).toBe('because.not-short');
  });
  it('buys for a host that stands in a place with full larders', () => {
    const s = world();
    placeOf(s, 'l:mill').larder = 9000;
    s.slices.war.bands['b:one'] = { id: 'b:one', of: 'w:you', captain: 'p:tovrel', from: null, men: 100, mounted: false, at: 'l:mill', homeBy: null, food: 600, unpaid: 0 };
    run(s, goes('p:tovrel', 'l:mill', 'spend'));
    expect([placeOf(s, 'l:mill').stock.grain, placeOf(s, 'l:seat').stock.silver]).toEqual([1080, 280]);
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
  it('takes silver, which loses nothing on the way', () => {
    const s = world();
    // 400 households away from a market pay 100 silver a year.
    const [first, second] = [run(s, goes('p:pell', 'l:mill', 'collect', { about: 's:silver' })), run(s, goes('p:pell', 'l:mill', 'collect', { about: 's:silver' }, { silver: 500 }))];
    expect(kinds(first)).toEqual(['stock.drawn', 'order.done']);
    expect(second.find((f) => f.kind === 'tenth.paid')).toMatchObject({ data: { sacks: 50, due: 50 }, charges: [{ fn: 'P', harm: true }] });
    expect([placeOf(s, 'l:mill').stock.silver, placeOf(s, 'l:seat').stock.silver, all(s, 'silver')]).toEqual([0, 400, 500]);
  });
  it('gives a reason if there is nothing to take or no way to take it', () => {
    const s = world();
    s.slices.court.posts['j:x'] = { id: 'j:x', of: 'w:you', at: ['l:seat'], job: 'steward', who: 'p:orr', since: 0, givenBy: 'p:you', handedOver: 0, unpaid: 0 };
    expect((['l:ford', 'l:camp', 'l:seat'] as const).map((at) => why(run(s, goes('p:orr', at, 'collect'))))).toEqual(['because.store-empty', 'because.no-way', 'because.already-there']);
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
      const came = shared.act!.give[0]!.n!, byCart = g.what === 's:grain' && g.who.startsWith('l:') && g.who !== 'l:seat';
      if (byCart) expect([came < g.n!, before[0]! - all(t, 'grain')]).toEqual([true, g.n! - came]);
      else expect(came).toBe(g.n);
    }
    // One silver, or four sacks when they arrive, for every eight households: less is not remembered.
    expect(forms()[0]!.goals!.give).toEqual([
      gets('l:seat', 's:grain', 1000), gets('l:seat', 's:silver', 50), gets('l:ford', 's:grain', 105), gets('l:ford', 's:silver', 25), gets('l:mill', 's:grain', 218),
      gets('l:mill', 's:silver', 50), gets('l:camp', 's:silver', 10),
    ]);
  });
  it('are for whoever holds the place or rules it, while they are there', () => {
    const s = world(), count = (who: PersonId): number => can(who, ctxOf(s, kit)).length;
    expect(count('p:you')).toBe(0);
    here(s, 'p:you', 'l:mill');
    here(s, 'p:sivra', 'l:mill');
    here(s, 'p:orr', 'l:mill');
    expect([count('p:you'), count('p:sivra'), count('p:orr')]).toEqual([2, 0, 0]);
    s.slices.time.bodies['p:you']!.at = { road: ['l:seat', 'l:mill'], left: 0, due: 2 * DAY };
    expect(count('p:you')).toBe(0);
  });
  it('say why if there is nothing to share', () => {
    const s = world();
    here(s, 'p:teml', 'l:ford');
    expect(can('p:teml', ctxOf(s, kit))).toMatchObject([{ verb: 'share', blocked: { key: 'blocked.store-empty', text: '(blocked.store-empty)' } }]);
  });
});
