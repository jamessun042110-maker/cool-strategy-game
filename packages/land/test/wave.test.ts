/** One loss followed through: docs/plan/land-and-rivals.md, section 8, day by day. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Fact, NewFact, PersonId, Place, PlaceId, PowerId, Road, State, TieKind } from '@holds/contracts';
import { holdWith, type Weights } from '../lab/mind.ts';
import { fresh, simOf, type Sim } from '../lab/sim.ts';
import { emptyState, kitWith, personOf, store, tuneWith } from '../lab/state.ts';
import { answers } from '../src/ties/index.ts';

const DAY = 1440, YEAR = 518400;
const usual: Record<TieKind, number> = { force: 1, need: 1, word: 1, office: 1, name: 1 };
/** First letters C, D, H, N wait 0, 1, 4 and 6 days. */
const MINDS: Record<PersonId, Weights> = {
  'p:pell': { tie: { ...usual, office: 3 }, first: 0, after: 6 * DAY },
  'p:sivra': { tie: usual, first: 2, after: 0 },
  'p:dorrim': { tie: { ...usual, need: 3 }, first: 0, after: 1 * DAY },
  'p:anwe': { tie: { ...usual, word: 3 }, first: 2, after: 4 * DAY },
  'p:teml': { tie: { ...usual, office: 3 }, first: 3, after: 6 * DAY },
};
const place = (id: PlaceId, holder: PersonId, voice: PersonId, answersTo: PowerId, households = 300): Place => ({
  id, name: id, people: 'n:river', x: 0, y: 0, kind: 'town', households, larder: households * 20, stock: { grain: 100, silver: 50, hands: households }, wall: 0, gift: null,
  holder, voice, answersTo, works: [],
});
const road = (a: PlaceId, b: PlaceId, days: number): Road => ({ id: `r:${a}-${b}`, a, b, kind: 'road', days: { summer: days, winter: days } });
const fact = (f: Partial<NewFact> & { kind: string }): NewFact => ({ at: 0, where: null, by: null, who: [], act: null, data: null, charges: [], cause: [], seenBy: [], ...f }) as unknown as NewFact;

let sim: Sim, s: State, left: { place: PlaceId; day: number; to: PowerId | null }[];
beforeEach(() => {
  s = emptyState(8);
  const places: Place[] = [
    { ...place('l:grey-stairs', 'p:ruvane', 'p:grey-voice', 'w:ruvane', 200), gift: 'crossing' }, place('l:nine-kilns', 'p:pell', 'p:sivra', 'w:you', 420),
    place('l:sallow-weir', 'p:dorrim', 'p:anwe', 'w:you', 350), place('l:oxwait', 'p:teml', 'p:teml', 'w:you', 300), place('l:home', 'p:you', 'p:home-voice', 'w:you', 700),
  ];
  s.slices.land.places = Object.fromEntries(places.map((p) => [p.id, p]));
  // Grey Stairs is the market, and every town has a way there that is nobody's. Home is far away behind it.
  s.slices.land.roads = [road('l:grey-stairs', 'l:nine-kilns', 3), road('l:nine-kilns', 'l:sallow-weir', 2), road('l:sallow-weir', 'l:oxwait', 2), road('l:grey-stairs', 'l:sallow-weir', 5), road('l:grey-stairs', 'l:oxwait', 6), road('l:home', 'l:grey-stairs', 9)];
  for (const p of places) for (const who of new Set([p.holder!, p.voice!])) s.slices.court.people[who] = personOf({ id: who, as: 'holder', at: p.id, people: 'n:river' }, 3);
  s.slices.rivals.powers = {
    'w:you': { id: 'w:you', name: 'you', head: 'p:you', seat: 'l:home', council: [], heir: null, under: null, custom: 'custom.eldest' },
    'w:ruvane': { id: 'w:ruvane', name: 'ruvane', head: 'p:ruvane', seat: 'l:grey-stairs', council: [], heir: null, under: null, custom: 'custom.eldest' },
    'w:orse': { id: 'w:orse', name: 'orse', head: 'p:orse', seat: 'l:nowhere', council: [], heir: null, under: null, custom: 'custom.eldest' },
  };
  s.slices.court.people['p:orse'] = personOf({ id: 'p:orse', as: 'head', at: 'l:grey-stairs', people: 'n:river' }, 3);
  left = [];
  sim = simOf(fresh(s), holdWith((who) => MINDS[who] ?? { tie: usual, first: 0, after: 6 * DAY }), {
    saw: (f: Fact) => { if (f.kind === 'place.left' && f.at >= 0) left.push({ place: f.where!, day: Math.floor(f.at / DAY), to: f.data.to }); },
  });

  const before: NewFact[] = [];
  const past = (years: number, f: Partial<NewFact> & { kind: string }): void => void before.push(fact({ at: -Math.round(years * YEAR), ...f }));
  // Every town left Orse for you, and Orse lives: one burden each. Ruvane has taken two places in.
  for (const at of ['l:nine-kilns', 'l:sallow-weir', 'l:oxwait'] as PlaceId[]) past(6, { kind: 'place.left', where: at, data: { from: 'w:orse', to: 'w:you' }, seenBy: [s.slices.land.places[at]!.holder!, s.slices.land.places[at]!.voice!] });
  for (const n of [5, 4]) past(n, { kind: 'place.left', where: 'l:grey-stairs', data: { from: 'w:orse', to: 'w:ruvane' }, seenBy: ['p:ruvane'] });
  // Men of all three towns were in the two fields you won.
  for (const n of [2, 1]) past(n, { kind: 'field.won', where: 'l:home', by: 'p:you', who: ['p:pell', 'p:sivra', 'p:dorrim', 'p:anwe', 'p:teml'], data: { of: 'w:you', over: 'w:orse', men: [300, 300], lost: 30 }, seenBy: ['p:you'] });
  // Sallow Weir was raided eighteen months ago, and Tovrel's band came. Dorrim has been called to arms twice this year.
  past(1.5, { kind: 'raid.done', where: 'l:sallow-weir', by: 'p:orse', data: { of: 'w:orse', took: {} }, seenBy: ['p:dorrim'] });
  past(1.49, { kind: 'band.arrived', where: 'l:sallow-weir', by: 'p:tovrel', data: { band: 'b:tovrel', of: 'w:you', men: 100 }, seenBy: ['p:dorrim'] });
  past(1.4, { kind: 'band.left', where: 'l:sallow-weir', by: 'p:tovrel', data: { band: 'b:tovrel', of: 'w:you', men: 100 }, seenBy: ['p:dorrim'] });
  for (const n of [0.7, 0.4]) past(n, { kind: 'war.called', where: 'l:home', by: 'p:you', who: ['p:dorrim'], seenBy: ['p:dorrim'] });
  // You swore Anwe's shrine its winter grain, four years ago, and Teml has been your judge for as long.
  s.slices.court.vows['v:grain'] = {
    id: 'v:grain', kind: 'oath', by: 'p:you', to: ['p:anwe'], heard: [], due: -2 * YEAR, state: 'open',
    words: { by: 'p:you', verb: 'swear', to: ['p:anwe'], venue: 'table', at: 'l:sallow-weir', before: [], about: null, say: null, give: [{ that: 'gets', who: 'l:sallow-weir', what: 's:grain', n: 100 }], want: [], until: null },
  };
  past(4, { kind: 'vow.made', where: 'l:sallow-weir', by: 'p:you', who: ['p:anwe'], data: { vow: 'v:grain' }, seenBy: ['p:anwe'] });
  s.slices.court.posts['j:judge@l:oxwait'] = { id: 'j:judge@l:oxwait', of: 'w:you', at: ['l:oxwait'], job: 'judge', who: 'p:teml', since: -4 * YEAR, givenBy: 'p:you', handedOver: -4 * YEAR, unpaid: 0 };
  for (const f of before.sort((a, b) => a.at - b.at)) {
    const id = store(s, f);
    if (f.kind === 'place.left') (s.slices.land.kept[f.where!] ??= []).push(id);
  }
});

const lose = (): void => { sim.emit(fact({ kind: 'field.lost', at: s.slices.time.now, where: 'l:grey-stairs', by: 'p:you', who: ['p:tovrel'], data: { of: 'w:you', to: 'w:ruvane', men: [400, 500], lost: 60 }, seenBy: ['p:you', 'p:ruvane'] })); };
/** You keep a watch open in the market on some day, or leave it. */
const stand = (at: PlaceId, day: number): void => {
  sim.run(day * DAY);
  sim.emit(fact({ kind: 'waited', at: day * DAY, where: at, by: 'p:you', seenBy: [s.slices.land.places[at]!.holder!, s.slices.land.places[at]!.voice!] }));
};
const leave = (at: PlaceId, day: number): void => {
  sim.run(day * DAY);
  sim.emit(fact({ kind: 'set-out', at: day * DAY, where: at, by: 'p:you', data: { to: 'l:home', due: 0 } }));
};
const margin = (who: PersonId, at: PlaceId): number | undefined => sim.land.reckon({ s, mine: s.slices.land } as never, who, s.slices.land.places[at]!, null)?.margin;

describe('one loss', () => {
  it('begins with towns that follow you for two won fields', () => {
    expect([margin('p:pell', 'l:nine-kilns'), margin('p:sivra', 'l:nine-kilns')]).toEqual([1, 1]);
    expect([margin('p:dorrim', 'l:sallow-weir'), margin('p:anwe', 'l:sallow-weir'), margin('p:teml', 'l:oxwait')]).toEqual([2, 3, 3]);
  });
  it('takes three towns if you go home: on day 4, day 8 and day 17', () => {
    lose();
    sim.run(40 * DAY);
    expect(left).toEqual([{ place: 'l:nine-kilns', day: 4, to: 'w:ruvane' }, { place: 'l:sallow-weir', day: 8, to: 'w:ruvane' }, { place: 'l:oxwait', day: 17, to: 'w:ruvane' }]);
  });
  it('counts a town as yours for as long as nobody here has heard that it went', () => {
    // Your seat lies out of sight of Oxwait, and your realm is large, so whoever can watch only one town takes it for all of them. On day 9 Oxwait has heard of
    // Nine Kilns, and not of Sallow Weir, which went the day before.
    s.slices.land.roads = s.slices.land.roads.filter((r) => r.a !== 'l:home');
    for (const id of ['l:far-one', 'l:far-two', 'l:far-three'] as PlaceId[]) s.slices.land.places[id] = place(id, 'p:x', 'p:x', 'w:you', 200);
    lose();
    sim.run(40 * DAY);
    expect(left.map((l) => [l.place, l.day])).toEqual([['l:nine-kilns', 4], ['l:sallow-weir', 8], ['l:oxwait', 17]]);
  });
  it('takes one if you ride to Sallow Weir and stay', () => {
    lose();
    stand('l:sallow-weir', 2);
    sim.run(40 * DAY);
    expect(left.map((l) => l.place)).toEqual(['l:nine-kilns']);
  });
  it('lets both reckon without you ten days after you have left', () => {
    lose();
    stand('l:sallow-weir', 2);
    leave('l:sallow-weir', 3);
    sim.run(13 * DAY - 1);
    expect(left).toHaveLength(1);
    sim.run(40 * DAY);
    expect(left.map((l) => l.place)).toContain('l:sallow-weir');
  });
  it('takes none if you ride to Nine Kilns and stay', () => {
    lose();
    stand('l:nine-kilns', 1);
    sim.run(40 * DAY);
    expect(left).toEqual([]);
  });
  it('is not held up by a visit made before the news set out', () => {
    stand('l:nine-kilns', 0);
    sim.run(DAY);
    lose();
    sim.run(60 * DAY);
    expect(left.length).toBeGreaterThan(0);
  });
  it('never takes a place whose people have heard nothing', () => {
    lose();
    sim.run(4 * DAY - 1);
    expect(left).toEqual([]);
  });
});
it('holds a voice by the child that grows up in the ruler’s house, under a roof of its own or not', () => {
  const word = (home: PlaceId): string[] => {
    const { people } = s.slices.court, child: PersonId = 'p:little';
    people['p:you'] = personOf({ id: 'p:you', as: 'head', at: 'l:home', people: 'n:river' }, 3);
    people[child] = { ...personOf({ id: child, as: 'household', at: 'l:home', people: 'n:river' }, 3), home, kin: [{ who: 'p:sivra', as: 'parent' }, { who: 'p:you', as: 'foster' }] };
    people['p:sivra']!.kin = [{ who: child, as: 'child' }];
    return answers(kitWith()).ties('p:sivra', 'w:you', s).filter((t) => t.kind === 'word').map((t) => t.carrier);
  };
  expect([word('l:home'), word('l:home/upper-house'), word('l:oxwait')]).toEqual([['p:little'], ['p:little'], []]);
});
it('uses the numbers of tuning/', () => expect(tuneWith()('land.presenceDays')).toBe(10));
