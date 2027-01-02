import { describe, expect, it } from 'vitest';
import type { Act, Aim, Animal, Charge, Fact, FactId, Form, Goal, Good, Outcome, PersonId, Place, PlaceId, Quarter, Ref, Road, Sentence, State, Stock } from '@holds/contracts';
import { steppe } from '@holds/contracts/content';
import { ANIMALS, cityContent, found, worth } from '@holds/city';
import { ctxOf, emptyState, kitWith, personOf, placeOf, store, tuneWith } from '../lab/state.ts';
import { DAY, YEAR } from '../src/calendar.ts';
import { can, deeds, fromTraders, share } from '../src/herdsdeeds.ts';
import { townOf } from '../src/travel.ts';

const k = cityContent(steppe, tuneWith())!;
const charge: Charge = { fn: 'S', size: 2, sign: -1, mode: 'gave', on: ['p:bala'] };
/** What Mind answers, and the acts it was asked about. */
const mind = { says: [charge], asked: [] as Act[] };
type Ask = ReturnType<typeof kitWith>['ask'];
const kit = {
  ...kitWith({ mind: { charge: (a: Act) => { mind.asked.push(a); return mind.says; } } as unknown as Ask['mind'], voice: { text: (said: { key: string }) => `(${said.key})` } as unknown as Ask['voice'] }),
  content: steppe,
};

const quartersOf = (s: State, id: PlaceId): Quarter[] => Object.values(s.slices.land.city!.quarters).filter((q) => townOf(q.at) === id);
/** `Place.stock` shows the animals of the chief's own household, and what lies in the stores. */
function mirror(s: State): void {
  for (const p of Object.values(s.slices.land.places)) {
    for (const a of ANIMALS) p.stock[a] = quartersOf(s, p.id).reduce((n, q) => n + (q.kind === 'house' ? q.herd[a] : 0), 0);
    const goods: Partial<Record<Good, number>> = {};
    for (const camp of Object.values(s.slices.land.city!.camps)) if (townOf(camp.at) === p.id) for (const g of Object.keys(camp.store!) as Good[]) goods[g] = (goods[g] ?? 0) + camp.store![g]!;
    Object.assign(p.stock, goods);
  }
}
const isAnimal = (x: Stock): x is Animal => (ANIMALS as readonly Stock[]).includes(x);
/** Land as it will hear it: out of the house of `from`, into the herds of everybody else at `to`. */
function heard(f: Fact, s: State): void {
  if (f.kind !== 'stock.drawn') return;
  const { from, to, stock, n } = f.data, { camps } = s.slices.land.city!, storeOf = (id: PlaceId) => (camps[`${id}/camp`] ?? camps[id]!).store!;
  for (const [id, by] of [[fromTraders(from) ? null : from, -n], [to, n]] as const) {
    if (id === null) continue;
    if (stock === 'silver' || stock === 'grain') placeOf(s, id).stock[stock] += by;
    else if (isAnimal(stock)) {
      let left = by;
      for (const q of quartersOf(s, id)) if ((q.kind === 'house') === (by < 0)) { const now = Math.max(0, q.herd[stock] + left); left -= now - q.herd[stock]; q.herd[stock] = now; }
      if (left !== 0) throw new Error(`There are not so many ${stock} at ${id}.`);
    } else if (stock !== 'hands') storeOf(id)[stock] = (storeOf(id)[stock] ?? 0) + by;
  }
  mirror(s);
}

/**
 * Your land with the camp in it, a large land of yours six days off, a small one that answers to nobody three days off, and the seat of another ruler ten
 * days off, where there is a market and a wall.
 */
function world(now = 200 * DAY): State {
  const s = emptyState(1), all = { camps: {}, quarters: {}, crafts: {}, disputes: {}, rulings: [] } as NonNullable<State['slices']['land']['city']>;
  s.slices.time.now = now;
  s.slices.land.city = all;
  const land = (id: PlaceId, tents: number, holder: PersonId, voice: PersonId, more: Partial<Place>, camp = 0): void => {
    s.slices.land.places[id] = {
      id, name: id, people: 'n:mongol', x: 0, y: 0, kind: 'pasture', households: tents, larder: 0, stock: { grain: 0, silver: 0, hands: tents }, wall: 0, gift: null, holder, voice, answersTo: 'w:you', works: [], ...more,
    };
    for (const who of [holder, voice]) s.slices.court.people[who] = personOf({ id: who, as: 'holder', at: id, people: 'n:mongol' }, 0);
    const name = (): PersonId => voice, around = tents - camp;
    for (const one of [found(id, around, k, name, { circles: { house: 4, circle: 96 }, workshops: false, worth: around * 290 }), ...(camp > 0 ? [found(`${id}/camp`, camp, k, name)] : [])]) {
      Object.assign(all.camps, one.camps); Object.assign(all.quarters, one.quarters); Object.assign(all.crafts, one.crafts);
    }
  };
  land('l:lake', 800, 'p:you', 'p:anwe', {}, 400);
  land('l:mead', 1200, 'p:bala', 'p:sivra', {});
  land('l:ford', 350, 'p:teml', 'p:teml', { answersTo: null });
  land('l:fort', 700, 'p:orr', 'p:orr', { answersTo: 'w:orr', gift: 'market', wall: 1 });
  const way = (a: string, b: string, days: number): Road => ({ id: `r:${a}--${b}`, a: `l:${a}`, b: `l:${b}`, kind: 'pass', days: { summer: days, winter: days } });
  s.slices.land.roads = [way('lake', 'mead', 6), way('lake', 'ford', 3), way('mead', 'fort', 4)];
  const power = { name: 'power.x', council: [], heir: null, under: null, custom: 'custom.eldest' };
  s.slices.rivals.powers = { 'w:you': { ...power, id: 'w:you', head: 'p:you', seat: 'l:lake' }, 'w:orr': { ...power, id: 'w:orr', head: 'p:orr', seat: 'l:fort' } };
  mirror(s);
  return s;
}
const person = (s: State, id: PersonId, home: PlaceId): void => { s.slices.court.people[id] = personOf({ id, as: 'household', at: home, people: 'n:mongol' }, 1); };
const here = (s: State, who: PersonId, at: PlaceId): void => { s.slices.time.bodies[who] = { at, doing: null, paused: null, then: [] }; };
const act = (more: Partial<Act>): Act => ({ by: 'p:you', verb: 'share', to: [], venue: 'hall', at: 'l:lake/camp', before: [], about: null, say: null, give: [], want: [], until: null, ...more });
const gets = (who: Ref, what: Stock, n: number): Goal => ({ that: 'gets', who, what: `s:${what}`, n });
const goes = (by: PersonId, at: PlaceId, aim: Aim, say: Partial<Sentence> = {}, stock: Sentence['means']['stock'] = {}): Act => act({
  by, verb: 'go', at, say: { aim, about: null, at: null, by: null, means: { stock, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: ['means'], ...say },
});
/** Does it, sees that nothing has moved yet, and then lets Land hear the facts as the kernel would. */
function run(s: State, a: Act): Fact[] {
  const c = ctxOf(s, kit), work = a.verb === 'share' ? share : deeds[a.say!.aim as keyof typeof deeds], before = structuredClone(s.slices.land);
  const o: Outcome<'land'> = work(a, c), ids: FactId[] = [];
  if (a.say?.aim !== 'build') expect(s.slices.land).toEqual(before);
  for (const f of o.facts) ids.push(store(s, { ...f, cause: f.cause.map((x) => (typeof x === 'number' ? ids[x]! : x)) }));
  for (const id of ids) heard(s.facts[id]!, s);
  return ids.map((id) => s.facts[id]!);
}
const kinds = (facts: Fact[]): string[] => facts.map((f) => f.kind);
const why = (facts: Fact[]): string | undefined => facts[0]?.because?.[0].line;
const moves = (facts: Fact[]): [PlaceId, Stock, number, PlaceId | null][] => facts.flatMap((f) => (f.kind === 'stock.drawn' ? [[f.data.from, f.data.stock, f.data.n, f.data.to]] : []));
const count = (s: State, a: Animal): number => Object.values(s.slices.land.city!.quarters).reduce((n, q) => n + q.herd[a], 0);
const others = (s: State, id: PlaceId, a: Animal): number => quartersOf(s, id).reduce((n, q) => n + (q.kind === 'house' ? 0 : q.herd[a]), 0);
const have = (s: State, id: PlaceId, stock: Stock): number => placeOf(s, id).stock[stock] ?? 0;
const sheepIn = (s: State, id: PlaceId): number => quartersOf(s, id).reduce((n, q) => n + worth(q.herd, k), 0);

describe('giving from the herds', () => {
  it('drives animals to another land, and one in a hundred is lost in two days', () => {
    const s = world(), had = [have(s, 'l:lake', 'sheep'), others(s, 'l:mead', 'sheep'), count(s, 'sheep')], facts = run(s, act({ give: [gets('l:mead', 'sheep', 500)] }));
    expect([kinds(facts), moves(facts)]).toEqual([['shared', 'stock.drawn', 'stock.drawn'], [['l:lake', 'sheep', 485, 'l:mead'], ['l:lake', 'sheep', 15, null]]]);
    expect([have(s, 'l:lake', 'sheep'), others(s, 'l:mead', 'sheep'), count(s, 'sheep')]).toEqual([had[0]! - 500, had[1]! + 485, had[2]! - 15]);
    expect(facts[0]).toMatchObject({ where: 'l:mead', by: 'p:you', who: ['p:bala', 'p:sivra'], act: { at: 'l:lake', give: [gets('l:mead', 'sheep', 485)] }, charges: [charge], because: [{ line: 'because.want' }] });
    expect(facts.slice(1).map((f) => f.cause)).toEqual([[facts[0]!.id], [facts[0]!.id]]);
    // Those who get something see it come, and those at home see it go.
    expect(facts.map((f) => f.seenBy)).toEqual([['p:you', 'p:bala', 'p:sivra'], ['p:you', 'p:anwe', 'p:bala', 'p:sivra'], ['p:you', 'p:anwe']]);
  });
  it('takes the number for the loss from tuning once it stands there', () => {
    const s = world(), knobs = [...steppe.knobs, { id: 'land.herdLoss', value: 1, min: 1, max: 10, unit: 'days', why: 'x' }];
    const o = share(act({ give: [gets('l:mead', 'sheep', 500)] }), ctxOf(s, { ...kit, content: { ...steppe, knobs }, tune: tuneWith({ 'land.herdLoss': 1 }) }));
    expect(o.facts.filter((f) => f.kind === 'stock.drawn').map((f) => f.data)).toMatchObject([{ n: 470 }, { n: 30, to: null }]);
  });
  it('loses nothing of a good, and a good for the people here goes into their tents', () => {
    const s = world(), had = have(s, 'l:mead', 'arrows'), facts = run(s, act({ give: [gets('l:mead', 'arrows', 600), gets('l:lake', 'bows', 20), gets('l:lake', 'sheep', 80)] }));
    expect(moves(facts)).toEqual([['l:lake', 'arrows', 600, 'l:mead'], ['l:lake', 'bows', 20, null], ['l:lake', 'sheep', 80, 'l:lake']]);
    expect(have(s, 'l:mead', 'arrows')).toBe(had + 600);
    expect(facts.filter((f) => f.kind === 'shared').map((f) => [f.where, f.act!.give.length])).toEqual([['l:mead', 1], ['l:lake', 2]]);
  });
  it('sends what a person gets to their land, or to the herds where they live', () => {
    const s = world();
    person(s, 'p:young', 'l:mead/tents');
    const facts = run(s, act({ to: ['p:young', 'p:teml', 'p:orr'], give: [gets('p:young', 'horses', 10), gets('p:teml', 'horses', 2), gets('p:orr', 'horses', 100), gets('p:teml', 'armour', 1), gets('p:young', 'armour', 1)] }));
    // Ten days to the fort: as many more set out as are lost. What a person without a land holds in their hands is in no store.
    expect(moves(facts)).toEqual([
      ['l:lake', 'horses', 10, 'l:mead'], ['l:lake', 'horses', 2, 'l:ford'], ['l:lake', 'horses', 100, 'l:fort'], ['l:lake', 'horses', 5, null], ['l:lake', 'armour', 1, 'l:ford'], ['l:lake', 'armour', 1, null],
    ]);
    expect(facts[0]).toMatchObject({ kind: 'shared', where: 'l:lake', who: ['p:young', 'p:teml', 'p:orr'], act: { give: [{ n: 10 }, { n: 2 }, { n: 100 }, { n: 1 }, { n: 1 }] } });
  });
  it('gives nothing that is not there, and cuts the end of the list', () => {
    const s = world(), all = have(s, 'l:lake', 'horses');
    expect(moves(run(s, act({ give: [gets('l:lake', 'horses', all - 5), gets('l:ford', 'horses', 9), gets('p:teml', 'horses', 9), gets('p:teml', 'hands', 3)] })))).toEqual([['l:lake', 'horses', all - 5, 'l:lake'], ['l:lake', 'horses', 5, 'l:ford']]);
    expect([have(s, 'l:lake', 'horses'), why(run(s, act({ give: [gets('l:ford', 'horses', 1)] })))]).toEqual([0, 'because.store-empty']);
  });
  it('is measured as a whole, and each land reads its own part', () => {
    const s = world(), short: Charge = { fn: 'P', size: 2, sign: -1, mode: 'pressed', on: ['p:teml'], harm: true }, open: Charge = { fn: 'P', size: 1, sign: -1, mode: 'gave', on: [] };
    mind.says = [{ ...charge, on: ['p:bala', 'p:teml'] }, short, open];
    const facts = run(s, act({ give: [gets('l:mead', 'sheep', 100), gets('l:ford', 'sheep', 10)] }));
    mind.says = [charge];
    expect(mind.asked.at(-1)!.give).toEqual([gets('l:mead', 'sheep', 97), gets('l:ford', 'sheep', 10)]);
    expect(facts.filter((f) => f.kind === 'shared').map((f) => [f.where, f.charges])).toEqual([['l:mead', [charge, open]], ['l:ford', [{ ...charge, on: ['p:teml'] }, short, open]]]);
  });
  it('is seen by those who are there, and says if no way leads to a land', () => {
    const s = world();
    here(s, 'p:sivra', 'l:ford');
    expect(run(s, act({ give: [gets('l:mead', 'sheep', 50)] })).map((f) => f.seenBy.includes('p:sivra'))).toEqual([false, false, false]);
    s.slices.land.roads = s.slices.land.roads.slice(1);
    expect(why(run(s, act({ give: [gets('l:mead', 'sheep', 50)] })))).toBe('because.no-way');
  });
});

describe('feeding the hungry', () => {
  /** The herders of a land have had thin soup for a while. */
  const hunger = (s: State, id: PlaceId): number => { const q = quartersOf(s, id).find((x) => x.kind === 'circle')!; q.rung = 2; return q.tents; };
  it('brings enough for thirty days to the tents that are hungry', () => {
    const s = world(), tents = hunger(s, 'l:ford'), need = Math.ceil((tents * 30) / k.herds.sheep.meat), order = store(s, { kind: 'order.given', at: 0, where: 'l:lake', by: 'p:you', who: ['p:anwe'], act: null, data: null, charges: [], cause: [], seenBy: [] });
    const facts = run(s, { ...goes('p:anwe', 'l:ford', 'feed', {}, { grain: 7 }), cause: [order] }), [came, lost] = moves(facts);
    expect([kinds(facts), came, lost![3]]).toEqual([['shared', 'stock.drawn', 'stock.drawn', 'order.done'], ['l:lake', 'sheep', need, 'l:ford'], null]);
    // Three days on the way: fifteen in a thousand.
    expect(lost![2]).toBe(Math.floor(((need + lost![2]) * 15) / 1000));
    expect(facts[0]).toMatchObject({ where: 'l:ford', act: { verb: 'go', give: [], say: { means: { stock: { sheep: need } } } }, charges: [charge], because: [{ kind: 'order', fact: order }] });
    expect(mind.asked.at(-1)).toMatchObject({ verb: 'share', at: 'l:lake', give: [gets('l:ford', 'sheep', need)] });
    expect([facts.at(-1)!.cause, facts.at(-1)!.act!.say]).toMatchObject([[facts[0]!.id, order], { left: [], about: 'l:lake', means: { stock: { sheep: need } } }]);
  });
  it('drives cattle as well if there are not sheep enough, and never horses unasked', () => {
    const s = world(), tents = hunger(s, 'l:lake');
    for (const q of quartersOf(s, 'l:lake')) if (q.kind === 'house') q.herd.sheep = q.at === 'l:lake' ? 100 : 0;
    mirror(s);
    const cattle = Math.min(have(s, 'l:lake', 'cattle'), Math.ceil((tents * 30 - 100 * k.herds.sheep.meat) / k.herds.cattle.meat));
    expect(moves(run(s, goes('p:anwe', 'l:lake', 'feed')))).toEqual([['l:lake', 'sheep', 100, 'l:lake'], ['l:lake', 'cattle', cattle, 'l:lake']]);
  });
  it('takes what it is told from the land that is named', () => {
    const s = world();
    expect(moves(run(s, goes('p:anwe', 'l:lake', 'feed', { about: 'l:mead' }, { sheep: 200, horses: 10 })))).toEqual([['l:mead', 'sheep', 194, 'l:lake'], ['l:mead', 'sheep', 6, null], ['l:mead', 'horses', 10, 'l:lake']]);
  });
  it('gives a reason if nobody is hungry, nothing is there, or the land is somebody else’s', () => {
    const s = world(), says = (about: PlaceId | null = null, stock = {}): string | undefined => why(run(s, goes('p:anwe', 'l:ford', 'feed', { about }, stock)));
    expect([says(), says('l:fort', { sheep: 5 })]).toEqual(['because.not-short', 'because.owes-nothing']);
    hunger(s, 'l:ford');
    for (const q of quartersOf(s, 'l:lake')) if (q.kind === 'house') q.herd = { sheep: 0, cattle: 0, horses: 90 };
    mirror(s);
    expect(says()).toBe('because.store-empty');
  });
});

describe('collecting', () => {
  const tenths = (facts: Fact[]): unknown[] => facts.flatMap((f) => (f.kind === 'tenth.paid' ? [[f.data, f.charges]] : []));
  const pressed = [{ fn: 'P', size: 2, sign: -1, mode: 'pressed', on: ['p:bala', 'p:sivra'], harm: true }];
  it('takes one animal in a hundred once a year, and nobody minds', () => {
    const s = world(), due = Math.floor(sheepIn(s, 'l:mead') / 100), facts = run(s, goes('p:anwe', 'l:mead', 'collect'));
    expect(due).toBeGreaterThan(3000);
    expect([kinds(facts), tenths(facts)]).toEqual([['stock.drawn', 'stock.drawn', 'tenth.paid', 'order.done'], [[{ to: 'w:you', sacks: due, due }, []]]]);
    expect(moves(facts)).toEqual([['l:mead', 'sheep', due - Math.floor((due * 30) / 1000), 'l:lake'], ['l:mead', 'sheep', Math.floor((due * 30) / 1000), null]]);
    expect(why(run(s, goes('p:anwe', 'l:mead', 'collect')))).toBe('because.paid-already');
    s.slices.time.now += YEAR;
    expect(kinds(run(s, goes('p:anwe', 'l:mead', 'collect')))).toContain('tenth.paid');
  });
  it('counts a horse as seven sheep, and is held against them above custom', () => {
    const s = world(), due = (): number => Math.floor(sheepIn(s, 'l:mead') / 100), first = due(), a = run(s, goes('p:anwe', 'l:mead', 'collect', { about: 's:horses' }, { horses: 300 })), then = due(), b = run(s, goes('p:anwe', 'l:mead', 'collect', { about: 'l:mead' }, { horses: 300 }));
    expect([tenths(a), tenths(b)]).toEqual([[[{ to: 'w:you', sacks: 2100, due: first }, []]], [[{ to: 'w:you', sacks: 2100, due: then }, pressed]]]);
  });
  it('never has arms by custom, and they are no part of what is due in animals', () => {
    const s = world(), due = Math.floor(sheepIn(s, 'l:mead') / 100), facts = run(s, goes('p:anwe', 'l:mead', 'collect', { about: 's:bows' }, { bows: 40 }));
    expect([moves(facts), tenths(facts)]).toEqual([[['l:mead', 'bows', 40, 'l:lake']], [[{ to: 'w:you', sacks: 140, due: 0 }, pressed]]]);
    expect(why(run(s, goes('p:anwe', 'l:mead', 'collect', { about: 's:bows' })))).toBe('because.owes-nothing');
    expect(tenths(run(s, goes('p:anwe', 'l:mead', 'collect')))).toEqual([[{ to: 'w:you', sacks: due, due }, []]]);
  });
  it('fetches the same from the seat of a ruler who stands under theirs, and no arms', () => {
    const s = world(), asks = (at: PlaceId, about: Ref | null = null, stock = {}): Fact[] => run(s, goes('p:orr', at, 'collect', { about }, stock));
    expect(why(asks('l:lake'))).toBe('because.owes-nothing');
    s.slices.rivals.powers['w:you']!.under = 'w:orr';
    expect([why(asks('l:mead')), why(asks('l:lake', 's:bows', { bows: 5 }))]).toEqual(['because.owes-nothing', 'because.owes-nothing']);
    const due = Math.floor(sheepIn(s, 'l:lake') / 100);
    expect(asks('l:lake').find((f) => f.kind === 'tenth.paid')).toMatchObject({ data: { to: 'w:orr', sacks: due, due }, charges: [] });
  });
  it('gives a reason if there is nothing to take', () => {
    const s = world();
    expect((['l:lake', 'l:ford', 'l:fort'] as const).map((id) => why(run(s, goes('p:anwe', id, 'collect'))))).toEqual(['because.already-there', 'because.owes-nothing', 'because.owes-nothing']);
    expect(why(run(s, goes('p:anwe', 'l:mead', 'collect', { about: 's:felt' }, { felt: 5 })))).toBe('because.store-empty');
  });
});

describe('buying from traders', () => {
  it('gets forty of iron for a horse where there is a market, into the store at home', () => {
    const s = world(), iron = have(s, 'l:lake', 'iron'), horses = have(s, 'l:lake', 'horses'), theirs = { ...placeOf(s, 'l:fort').stock };
    const facts = run(s, goes('p:anwe', 'l:fort', 'spend', { about: 's:iron' }, { horses: 30 }));
    expect([kinds(facts), moves(facts)]).toEqual([['stock.drawn', 'stock.drawn', 'order.done'], [['l:lake', 'horses', 30, null], ['l:fort/traders', 'iron', 1200, 'l:lake']]]);
    expect([have(s, 'l:lake', 'iron'), have(s, 'l:lake', 'horses'), placeOf(s, 'l:fort').stock]).toEqual([iron + 1200, horses - 30, theirs]);
    expect(facts[2]).toMatchObject({ where: 'l:fort', cause: [facts[0]!.id], act: { say: { left: [], about: 's:iron', means: { stock: { horses: 30 } } } } });
  });
  it('buys elsewhere only for two months after the traders came', () => {
    const s = world(), buys = (): string | undefined => why(run(s, goes('p:anwe', 'l:lake', 'spend', {}, { horses: 1 })));
    expect(buys()).toBe('because.no-traders');
    store(s, { kind: 'camp.traders', at: 200 * DAY, where: 'l:lake', by: null, who: [], act: null, data: { about: 'l:lake/camp', n: 900 }, charges: [], cause: [], seenBy: [] });
    s.slices.time.now = 260 * DAY;
    expect(buys()).toBe('because.want');
    s.slices.time.now = 261 * DAY;
    expect(buys()).toBe('because.no-traders');
  });
  it('buys what the smiths use in a year if nobody says how much, with silver first', () => {
    const s = world(), { camps } = s.slices.land.city!, lack = 2400 - have(s, 'l:lake', 'iron');
    placeOf(s, 'l:lake').stock.silver = 100;
    expect(moves(run(s, goes('p:anwe', 'l:fort', 'spend')))).toEqual([['l:lake', 'silver', 100, null], ['l:fort/traders', 'iron', 400, 'l:lake']]);
    expect(moves(run(s, goes('p:anwe', 'l:fort', 'spend')))[0]).toEqual(['l:lake', 'horses', Math.ceil((lack - 400) / 40), null]);
    expect(why(run(s, goes('p:anwe', 'l:fort', 'spend')))).toBe('because.not-short');
    // A hide buys two of iron, and nobody can pay with what they have not got.
    expect(moves(run(s, goes('p:anwe', 'l:fort', 'spend', {}, { hides: 10 })))[1]).toEqual(['l:fort/traders', 'iron', 20, 'l:lake']);
    expect(why(run(s, goes('p:anwe', 'l:fort', 'spend', {}, { silver: 10 })))).toBe('because.chest-empty');
    expect(camps['l:lake/camp']!.store!.iron).toBeGreaterThan(2400);
  });
  it('buys grain if it is named, for the hungry of the ruler’s land', () => {
    const s = world();
    expect(why(run(s, goes('p:anwe', 'l:fort', 'spend', { about: 's:grain' })))).toBe('because.not-short');
    const q = quartersOf(s, 'l:lake').find((x) => x.kind === 'widows')!;
    q.rung = 3;
    // Four sacks for each tent, and a horse buys forty.
    expect(moves(run(s, goes('p:anwe', 'l:fort', 'spend', { about: 's:grain' })))).toEqual([['l:lake', 'horses', Math.ceil(q.tents / 10), null], ['l:fort/traders', 'grain', 40 * Math.ceil(q.tents / 10), 'l:lake']]);
  });
});

describe('building', () => {
  it('builds on a wall that stands, and nothing among tents', () => {
    const s = world(), says = (at: PlaceId, about: Ref | null = null): string | undefined => why(run(s, goes('p:orr', at, 'build', { about })));
    placeOf(s, 'l:fort').stock.silver = 500;
    expect([says('l:ford'), says('l:ford', 'l:ford/stone-wall'), says('l:fort', 'l:fort/granary'), says('l:fort', 'l:fort/bridge')]).toEqual(Array(4).fill('because.nothing-to-build'));
    const facts = run(s, goes('p:orr', 'l:fort', 'build'));
    expect([kinds(facts), placeOf(s, 'l:fort').works]).toMatchObject([['stock.drawn', 'order.done'], [{ what: 'stone-wall', left: 5600, inCharge: 'p:orr' }]]);
    expect([placeOf(s, 'l:fort').stock.silver, says('l:fort')]).toEqual([100, 'because.nothing-to-build']);
  });
});

describe('forms', () => {
  const forms = (s: State, who: PersonId = 'p:you'): Form[] => can(who, ctxOf(s, kit)), give = (f: Form | undefined): Goal[] => f?.goals?.give ?? [];
  it('offer each land the least that counts there, and a person one horse or ten sheep', () => {
    const s = world();
    for (const who of ['p:you', 'p:anwe', 'p:orr'] as const) here(s, who, 'l:lake/camp/hall');
    const [lands, letter, people] = forms(s);
    // 800 tents here, 350 three days off, 1,200 of yours six days off, and 700 of somebody else ten days off.
    expect(give(lands)).toEqual([
      gets('l:lake', 'horses', 20), gets('l:lake', 'sheep', 80), gets('l:lake', 'bows', 30), gets('l:ford', 'horses', 5), gets('l:ford', 'sheep', 40), gets('l:ford', 'bows', 10),
      gets('l:mead', 'horses', 20), gets('l:mead', 'sheep', 120), gets('l:mead', 'bows', 40), gets('l:fort', 'horses', 10), gets('l:fort', 'sheep', 70), gets('l:fort', 'bows', 20),
    ]);
    // If only what is two days off counts as near, those who answer to you are left.
    const [near] = can('p:you', ctxOf(s, { ...kit, tune: tuneWith({ 'land.steppe.doorDays': 2 }) }));
    expect([...new Set(give(near).map((g) => g.who))]).toEqual(['l:lake', 'l:mead']);
    expect([letter!.venue, letter!.to, give(letter)]).toEqual(['letter', ['p:orr'], [gets('p:orr', 'horses', 10), gets('p:orr', 'sheep', 100), gets('p:orr', 'bows', 20)]]);
    expect([people!.to, people!.upTo, give(people)]).toEqual([['p:anwe', 'p:orr'], 2, [
      gets('p:anwe', 'horses', 1), gets('p:anwe', 'sheep', 10), gets('p:anwe', 'bows', 2), gets('p:orr', 'horses', 10), gets('p:orr', 'sheep', 100), gets('p:orr', 'bows', 20),
    ]]);
    expect([lands!.at, lands!.seenBy, lands!.costs, Object.keys(lands!.means!.stock)]).toEqual(['l:lake/camp/hall', ['p:anwe'], 0, ['horses', 'sheep', 'bows']]);
  });
  it('offer nothing that giving would not give', () => {
    const s = world();
    for (const who of ['p:you', 'p:anwe', 'p:teml'] as const) here(s, who, 'l:lake/camp');
    const list = forms(s).flatMap((f) => give(f).map((g) => ({ f, g })));
    expect(list).toHaveLength(21);
    for (const { f, g } of list) {
      const t = structuredClone(s), stock = g.what!.slice(2) as Stock, had = have(t, 'l:lake', stock), [shared, ...rest] = run(t, act({ at: f.at, venue: f.venue, to: f.to.slice(0, f.upTo ?? 1), before: f.seenBy, give: [g] }));
      expect(shared!.kind).toBe('shared');
      expect(had - have(t, 'l:lake', stock)).toBe(moves(rest).reduce((n, [, , x]) => n + x, 0));
      const came = shared!.act!.give[0]!.n!;
      if (g.who.startsWith('p:')) expect(came).toBe(g.n); else expect(came).toBeGreaterThanOrEqual(Math.floor((g.n! * 95) / 100));
    }
  });
  it('name the good there is most of beside what is needed', () => {
    const s = world(), { store: goods } = s.slices.land.city!.camps['l:lake/camp']!;
    here(s, 'p:you', 'l:lake');
    const third = (): Ref | null | undefined => give(forms(s)[0])[2]?.what;
    expect(third()).toBe('s:bows');
    goods!.iron = 99_999;
    mirror(s);
    expect([third(), give(forms(s)[0])[2]!.n]).toEqual(['s:iron', 480]);
  });
  it('let a ruler send what was promised, and as much arrives as was said', () => {
    const s = world();
    here(s, 'p:you', 'l:lake');
    const words = act({ verb: 'promise', to: ['p:bala', 'p:orr'], give: [gets('p:bala', 'cattle', 30), gets('p:orr', 'horses', 50), gets('p:bala', 'hands', 5)] });
    s.slices.court.vows['v:x'] = { id: 'v:x', kind: 'promise', by: 'p:you', to: ['p:bala', 'p:orr'], words, heard: [], due: 400 * DAY, state: 'open' };
    const letter = forms(s).find((f) => f.venue === 'letter')!;
    expect([letter.to, give(letter)]).toEqual([['p:bala', 'p:orr'], [gets('p:bala', 'cattle', 30), gets('p:orr', 'horses', 50), gets('p:orr', 'sheep', 100), gets('p:orr', 'bows', 20)]]);
    const facts = run(s, act({ venue: 'letter', to: ['p:orr'], give: [gets('p:orr', 'horses', 50)] }));
    expect([facts[0]!.act!.give[0]!.n, moves(facts)]).toEqual([50, [['l:lake', 'horses', 50, 'l:fort'], ['l:lake', 'horses', 2, null]]]);
    s.slices.court.vows['v:x'].state = 'kept';
    expect(give(forms(s).find((f) => f.venue === 'letter'))[0]).toEqual(gets('p:orr', 'horses', 10));
  });
  it('are for whoever holds the land or rules it, while they are there, and say why if nothing is left', () => {
    const s = world();
    expect(forms(s)).toEqual([]);
    for (const who of ['p:you', 'p:bala', 'p:sivra'] as const) here(s, who, 'l:mead');
    // Whoever runs the land is not offered what is theirs. No land answers to a chief, and he can give to those that lie near.
    expect([forms(s).map((f) => f.to), forms(s, 'p:bala').map((f) => f.to), forms(s, 'p:sivra')]).toEqual([[[], ['p:sivra']], [[], ['p:sivra', 'p:you']], []]);
    expect([...new Set(give(forms(s, 'p:bala')[0]).map((g) => g.who))]).toEqual(['l:mead', 'l:fort', 'l:lake', 'l:ford']);
    for (const q of quartersOf(s, 'l:mead')) q.herd = { sheep: 0, cattle: 9, horses: 0 };
    s.slices.land.city!.camps['l:mead']!.store = { bows: 0, arrows: 0, armour: 0 };
    mirror(s);
    expect(forms(s)).toMatchObject([{ verb: 'share', blocked: { key: 'blocked.store-empty', text: '(blocked.store-empty)' } }]);
  });
});
