/** One loss followed through: docs/plan/land-and-rivals.md, section 8, day by day. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Act, Band, Charge, Fact, FactId, MindApi, NewFact, PersonId, Place, PlaceId, PowerId, Road, State, TieKind } from '@holds/contracts';
import { holdWith, type Weights } from '../lab/mind.ts';
import { fresh, simOf, type Sim } from '../lab/sim.ts';
import { emptyState, kitWith, personOf, store, tell, tuneWith } from '../lab/state.ts';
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

it.each<[PowerId | null, string[]]>([['w:you', ['place.left', 'place.joined']], [null, ['place.joined']]])('comes in by an oath, and whoever had it before (%s) has lost it first', (from, kinds) => {
  const at: PlaceId = 'l:nine-kilns', saw: Fact[] = [], hold = ((who: PersonId, to: PowerId): unknown => ({ who, to, margin: to === 'w:ruvane' ? 2 : 0, after: 0, because: [{ kind: 'tie', weight: 1, fact: null, fn: null, line: 'x' }] })) as MindApi['hold'];
  const calm = simOf(fresh(s), hold, { saw: (f) => void saw.push(f) }), act: Act = { by: 'p:ruvane', verb: 'swear', to: ['p:sivra'], venue: 'letter', at, before: [], about: null, say: null, give: [], want: [{ that: 'gets', who: 'w:ruvane', what: at }], until: null };
  s.slices.land.places[at]!.answersTo = from;
  // An envoy brought the oath, and it is the voice who says yes to it.
  const said = calm.emit(fact({ kind: 'answered', where: at, by: 'p:sivra', who: ['p:envoy'], act, data: { does: 'as-you-would', asksFor: null }, seenBy: ['p:sivra'] }));
  const came = saw.slice(1), left = came.find((f) => f.kind === 'place.left');
  expect(came.map((f) => [f.kind, f.where, f.by, f.data])).toEqual(kinds.map((kind) => [kind, at, 'p:sivra', { from, to: 'w:ruvane' }]));
  expect(s.slices.land.places[at]!.answersTo).toBe('w:ruvane');
  // The kernel turns the number into an id. The lab keeps only the ids, so the cause is asked of Land itself.
  s.slices.land.places[at]!.answersTo = from;
  expect(calm.land.hear(s.facts[said]!, { s, mine: s.slices.land } as never).facts.map((f) => f.cause)).toEqual(left ? [[said], [0, said]] : [[said]]);
});

describe('a wrong from before the game', () => {
  const CHIEF: PersonId = 'p:barkak', VOICE: PersonId = 'p:alak', SMALL: PowerId = 'w:small', LORD: PowerId = 'w:lord', PINES: PlaceId = 'l:pines', FAR: PlaceId = 'l:far';
  /** A chief with one land, the one his people listen to, his nephew and a herder, and a ruler above him. */
  function camp() {
    const t: State = emptyState(3), person = (id: PersonId, at: PlaceId): void => { t.slices.court.people[id] = personOf({ id, as: 'household', at, people: 'n:river' }, 3); };
    for (const id of [CHIEF, VOICE, 'p:nephew', 'p:herder'] as const) person(id, PINES);
    for (const id of ['p:lord', 'p:foe'] as const) person(id, FAR);
    t.slices.land.places = { [PINES]: place(PINES, CHIEF, VOICE, SMALL, 250), [FAR]: place(FAR, 'p:lord', 'p:foe', LORD, 800) };
    // The ruler above has nothing himself, so nobody blames him for the hunger.
    t.slices.land.places[FAR]!.stock.grain = 0;
    t.slices.land.roads = [road(PINES, FAR, 9)];
    const power = (id: PowerId, head: PersonId, seat: PlaceId, under: PowerId | null): void => { t.slices.rivals.powers[id] = { id, name: id, head, seat, council: [], heir: null, under, custom: 'custom.eldest' }; };
    power(SMALL, CHIEF, PINES, LORD); power(LORD, 'p:lord', FAR, null);
    const hurt = (on: PersonId = VOICE): Charge[] => [{ fn: 'S', size: 2, sign: -1, mode: 'pressed', on: [on], harm: true }];
    const add = (at: number, kind: Fact['kind'], f: Partial<NewFact> = {}): FactId => store(t, fact({ kind, at, where: PINES, by: CHIEF, seenBy: [VOICE], ...f } as Partial<NewFact> & { kind: string }));
    const against = (who: PersonId = VOICE, to: PowerId = SMALL): FactId[] => answers(kitWith()).burdens(who, to, t);
    return { t, add, hurt, against, now: (at: number): void => { t.slices.time.now = at; } };
  }
  type Camp = ReturnType<typeof camp>;
  const words = (verb: Act['verb'], to: PersonId, about: Act['about'] = null): Act => ({ by: CHIEF, verb, to: [to], venue: 'hall', at: PINES, before: [], about, say: null, give: [], want: [], until: null });
  /** What each of the six leaves behind as facts, and the one it is counted by. */
  const SIX: Record<string, (w: Camp) => FactId> = {
    'he gave half the lambs to the ruler above, and forty tents went hungry': ({ add, hurt }) => {
      const lambs = add(-280 * DAY, 'stock.drawn', { charges: hurt(), data: { from: PINES, stock: 'sheep', n: 1500, to: FAR } } as Partial<NewFact>);
      add(-60 * DAY, 'store.short', { by: null, charges: hurt(), data: { sacks: 40 }, cause: [lambs] } as Partial<NewFact>);
      return lambs;
    },
    'three families lost their sons on a raid, and he kept the spoils': ({ add, hurt }) => add(-200 * DAY, 'raid.done', { where: FAR, who: [VOICE], charges: hurt(), data: { of: SMALL, took: { horses: 60 } } } as Partial<NewFact>),
    'his nephew killed a herder and was let go without a price': ({ add, hurt }) => {
      const death = add(-150 * DAY, 'person.died', { by: 'p:nephew', who: ['p:herder'], data: { of: 'violence' } } as Partial<NewFact>);
      return add(-148 * DAY, 'judged', { who: ['p:nephew'], act: words('judge', 'p:nephew', death), charges: hurt(), cause: [death] });
    },
    'he took the best winter grass for himself': ({ add, hurt }) => add(-140 * DAY, 'camp.grass-given', { charges: hurt(), data: { about: PINES, n: 40, word: 'own' } } as Partial<NewFact>),
    'he broke a promise': ({ add, hurt }) => {
      const made = add(-400 * DAY, 'vow.made', { who: [VOICE], act: words('promise', VOICE), data: { vow: 'v:horses' } } as Partial<NewFact>);
      return add(-200 * DAY, 'vow.broken', { who: [VOICE], act: words('promise', VOICE), charges: hurt(), data: { vow: 'v:horses' }, cause: [made] } as Partial<NewFact>);
    },
    'he rode away from a fight and left the wounded': ({ add, hurt }) => add(-500 * DAY, 'field.lost', { where: FAR, who: [VOICE], charges: hurt(), data: { of: SMALL, to: LORD, men: [80, 160], lost: 20 } } as Partial<NewFact>),
  };
  it.each(Object.keys(SIX))('weighs once: %s', (what) => {
    const w = camp(), wrong = SIX[what]!(w);
    expect(w.against()).toEqual([wrong]);
    w.now(200 * DAY);
    expect(w.against()).toEqual([wrong]);
    // It is nobody else's, and nobody else is to blame.
    expect([w.against('p:herder'), w.against(VOICE, LORD)]).toEqual([[], []]);
  });
  it('weighs beside the others, and all six make six', () => {
    const w = camp(), all = Object.values(SIX).map((make) => make(w));
    for (const ids of Object.values(w.t.about)) ids!.sort((a, b) => w.t.facts[a]!.at - w.t.facts[b]!.at);
    expect([...w.against()].sort()).toEqual([...all].sort());
  });
  it('is forgotten after five years, and weighs only for somebody who knows of it', () => {
    const w = camp(), { hurt } = w;
    w.add(-5 * YEAR - 1, 'camp.grass-given', { charges: hurt() });
    const old = w.add(-5 * YEAR, 'camp.grass-given', { charges: hurt() });
    const secret = w.add(-DAY, 'camp.grass-given', { charges: hurt(), seenBy: [CHIEF] });
    w.add(-DAY, 'camp.grass-given', { charges: hurt('p:herder') });
    w.add(-DAY, 'camp.grass-given', { charges: hurt(), by: 'p:nephew' });
    w.add(-DAY, 'camp.grass-given', { charges: [{ ...hurt()[0]!, harm: undefined } as unknown as Charge] });
    expect(w.against()).toEqual([old]);
    tell(w.t, VOICE, secret);
    w.now(DAY);
    expect(w.against()).toEqual([secret]);
    // What happens from the first minute on is for Mind to read.
    w.add(DAY, 'camp.grass-given', { charges: hurt() });
    expect(w.against()).toEqual([secret]);
  });
  it('is made good by what the same ruler judges, gives or keeps for it', () => {
    const NEPHEW = 'his nephew killed a herder and was let go without a price', GRASS = 'he took the best winter grass for himself';
    const after = (what: string, f: (wrong: FactId, w: Camp) => void): number => { const w = camp(), wrong = SIX[what]!(w); w.now(20 * DAY); f(wrong, w); return w.against().length; };
    expect([
      after(GRASS, (wrong, w) => w.add(10 * DAY, 'shared', { cause: [wrong] })), after(GRASS, (wrong, w) => w.add(10 * DAY, 'shared', { who: [VOICE], act: words('share', VOICE, wrong) })),
      after('he broke a promise', (wrong, w) => w.add(10 * DAY, 'vow.kept', { who: [VOICE], cause: [wrong], data: { vow: 'v:again' } } as Partial<NewFact>)), after(NEPHEW, (_, w) => w.add(10 * DAY, 'judged', { who: ['p:nephew'] })),
      // Whoever gives back the lambs has also made good the hunger that came of it.
      after('he gave half the lambs to the ruler above, and forty tents went hungry', (wrong, w) => w.add(10 * DAY, 'shared', { cause: [wrong] })),
    ]).toEqual([0, 0, 0, 0, 0]);
    expect([
      after(GRASS, (_, w) => w.add(10 * DAY, 'shared')), after(GRASS, (_, w) => w.add(10 * DAY, 'judged', { who: ['p:nephew'] })), after(GRASS, (wrong, w) => w.add(10 * DAY, 'shared', { by: 'p:nephew', cause: [wrong] })),
      after(GRASS, (wrong, w) => w.add(10 * DAY, 'camp.grass-given', { cause: [wrong] })), after(NEPHEW, (_, w) => w.add(10 * DAY, 'judged', { who: ['p:herder'] })), after(NEPHEW, (_, w) => w.add(10 * DAY, 'shared', { who: ['p:nephew'] })),
      after(GRASS, (wrong, w) => w.add(10 * DAY, 'shared', { cause: [wrong], where: PINES, seenBy: [CHIEF] })),
    ]).toEqual([1, 1, 1, 1, 1, 1, 1]);
  });
  it('does not weigh twice if another rule or Mind has counted it already', () => {
    const felt = camp(), { hurt } = felt, grass = felt.add(-DAY, 'camp.grass-given', { charges: hurt() });
    const injury = { fact: grass, repairedBy: null as FactId | null };
    felt.t.slices.mind.stances[VOICE] = [{ about: CHIEF, injuries: [injury] } as never];
    expect(felt.against()).toEqual([grass]);
    injury.repairedBy = grass;
    expect(felt.against()).toEqual([]);
    // Now the same under a ruler who lives elsewhere: a tenth above custom, a host that ate there, and hunger while the ruler's store was full.
    const w = camp(), paid = (at: number, sacks: number): FactId => w.add(at, 'tenth.paid', { charges: hurt(), data: { to: LORD, sacks, due: 100 }, by: 'p:lord' } as Partial<NewFact>);
    Object.assign(w.t.slices.land.places[PINES]!, { holder: 'p:nephew', answersTo: LORD });
    const first = paid(-90 * DAY, 120), second = paid(-80 * DAY, 30);
    expect([w.against(VOICE, LORD), first]).toEqual([[second], first]);
    w.t.slices.war.bands['b:lord'] = { id: 'b:lord', of: LORD, captain: 'p:lord', from: null, men: 200, mounted: true, at: FAR, homeBy: null, food: 0, unpaid: 0 } satisfies Band;
    const ate = w.add(-70 * DAY, 'stock.drawn', { by: 'p:lord', charges: hurt(), data: { from: PINES, stock: 'grain', n: 90, to: null } } as Partial<NewFact>);
    w.t.slices.land.places[FAR]!.stock.grain = 500;
    const short = w.add(-DAY, 'store.short', { by: 'p:lord', charges: hurt(), data: { sacks: 20 } } as Partial<NewFact>);
    expect([...w.against(VOICE, LORD)].sort()).toEqual([second, ate, short].sort());
  });
});
