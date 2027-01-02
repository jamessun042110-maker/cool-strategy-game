/** What the customs of a people change in Land: content/world/customs.md, the rows for tie, burden, door and draw. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { FactId, NewFact, PeopleId, PersonId, Place, PlaceId, PowerId, State } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { diceOf } from '../lab/dice.ts';
import { ctxOf, emptyState, kitWith, personOf, store } from '../lab/state.ts';
import { customs } from '../src/deal/customs.ts';
import { deeds, share } from '../src/deeds.ts';
import { monthStep, incomeStep } from '../src/month/index.ts';
import { answers } from '../src/ties/index.ts';

const DAY = 1440, MONTH = 30 * DAY, YEAR = 360 * DAY, YOU: PowerId = 'w:you', OTHER: PowerId = 'w:other', OURS: PeopleId = 'n:river';
/** Two of your towns and your seat, all of one people, a camp of yours, and somebody else's seat a week away. */
function world(id: string | null, more: Partial<Place> = {}) {
  const s: State = emptyState(1), kit = kitWith({ mind: { charge: () => [], hold: () => ({ margin: 2 }) } as never, voice: { text: () => '' } as never });
  s.slices.time.now = 3 * YEAR;
  if (id) s.slices.land.usages = [{ people: OURS, id }];
  const place = (at: PlaceId, holder: PersonId, voice: PersonId, of: PowerId, x: Partial<Place> = {}): void => {
    s.slices.land.places[at] = { id: at, name: at, people: OURS, x: 0, y: 0, kind: 'town', households: 400, larder: 20000, stock: { grain: 2000, silver: 300, hands: 400 }, wall: 0, gift: null, holder, voice, answersTo: of, works: [], ...x };
    for (const who of [holder, voice]) s.slices.court.people[who] ??= personOf({ id: who, as: 'holder', at, people: OURS }, 0);
  };
  place('l:seat', 'p:you', 'p:anwe', YOU); place('l:mill', 'p:pell', 'p:sivra', YOU, more); place('l:ford', 'p:teml', 'p:dorrim', YOU, { kind: 'camp' }); place('l:far', 'p:lord', 'p:far-voice', OTHER);
  s.slices.land.roads = [['seat', 'mill', 2], ['mill', 'ford', 1], ['ford', 'far', 7]].map(([a, b, n]) => ({ id: `r:${a as string}--${b as string}`, a: `l:${a as string}`, b: `l:${b as string}`, kind: 'road', days: { summer: n as number, winter: n as number } }));
  s.slices.rivals.powers = Object.fromEntries([[YOU, 'p:you', 'l:seat'], [OTHER, 'p:lord', 'l:far']].map(([w, head, seat]) => [w, { id: w, name: w, head, seat, council: [], heir: null, under: null, custom: 'custom.eldest' }])) as State['slices']['rivals']['powers'];
  const api = answers(kit), c = ctxOf(s, kit);
  /** Something that happened some days ago, and everybody in the mill town saw it. */
  const ago = (days: number, f: Partial<NewFact> & { kind: string }): FactId => store(s, { at: s.slices.time.now - days * DAY, where: 'l:mill', by: null, who: [], act: null, data: null, charges: [], cause: [], seenBy: ['p:pell', 'p:sivra', 'p:teml', 'p:dorrim'], ...f } as unknown as NewFact);
  const act = (more_: object): never => ({ by: 'p:you', verb: 'go', to: [], venue: 'road', at: 'l:mill', before: [], about: null, say: null, give: [], want: [], until: null, ...more_ }) as never;
  return { s, c, ago, act, burdens: (who: PersonId = 'p:pell') => api.burdens(who, YOU, s), ties: (who: PersonId = 'p:pell') => api.ties(who, YOU, s).map((t) => `${t.kind}${t.firm}`).join(' '), doors: () => api.doors('p:pell', s) };
}
type World = ReturnType<typeof world>;
/** What it is with the custom, and what it is without. */
const both = <T>(id: string, what: (w: World) => T, more?: Partial<Place>): [T, T] => [what(world(id, more)), what(world(null, more))];

describe('ties', () => {
  const sworn = (at: string, venue: string) => (w: World): string => {
    const words = w.act({ verb: 'swear', to: ['p:pell'], at, venue, give: [{ that: 'gets', who: 'l:mill', what: 's:grain', n: 50 }] });
    w.s.slices.court.vows['v:x'] = { id: 'v:x', kind: 'oath', by: 'p:you', to: ['p:pell'], words, heard: [], due: w.s.slices.time.now + 100 * DAY, state: 'open' };
    w.ago(30, { kind: 'vow.made', by: 'p:you', who: ['p:pell'], act: words, data: { vow: 'v:x' } });
    return w.ties();
  };
  it('counts an oath in full only over running water, and one by letter not at all', () => {
    expect([both('running-water', sworn('l:mill/bridge', 'road')), both('running-water', sworn('l:mill', 'table')), both('running-water', sworn('l:mill', 'letter'))]).toEqual([['word2', 'word2'], ['word1', 'word2'], ['', 'word1']]);
  });
  it('lets a post tie for a year after whoever had it has died, if there is somebody in the house', () => {
    const post = (left: PersonId[], days: number) => (w: World): string => {
      w.s.slices.court.people['p:clerk'] = { ...personOf({ id: 'p:clerk', as: 'household', at: 'l:mill', people: OURS }, 0), dead: w.s.slices.time.now - days * DAY, kin: left.map((who) => ({ who, as: 'child' as const })) };
      w.ago(8 * 360, { kind: 'post.given', by: 'p:you', who: ['p:clerk'], data: { post: 'j:clerk@l:mill', faceToFace: true } });
      return w.ties();
    };
    expect([both('widows-year', post(['p:sivra'], 100)), both('widows-year', post(['p:sivra'], 400)), both('widows-year', post([], 100))]).toEqual([['office1', ''], ['', ''], ['', '']]);
  });
  it('makes neighbours of men who have wintered there: no burden, and half as many', () => {
    const guard = (w: World): [string, number] => {
      w.s.slices.war.bands['b:g'] = { id: 'b:g', of: YOU, captain: 'p:cap', from: null, men: 60, mounted: false, at: 'l:mill', homeBy: null, food: 0, unpaid: 0 };
      w.ago(500, { kind: 'band.arrived', by: 'p:cap', data: { band: 'b:g', of: YOU, men: 60 } });
      return [w.ties(), w.burdens().length];
    };
    expect(both('wintered-men', guard)).toEqual([['', 0], ['force2', 1]]);
  });
});

describe('burdens', () => {
  it('weigh twice for strangers in a town that opened its gate', () => {
    const guard = (w: World): number => {
      w.ago(900, { kind: 'gate.opened', data: null });
      w.ago(400, { kind: 'band.arrived', by: 'p:cap', data: { band: 'b:g', of: YOU, men: 60 } });
      w.s.slices.war.bands['b:g'] = { id: 'b:g', of: YOU, captain: 'p:cap', from: null, men: 60, mounted: false, at: 'l:mill', homeBy: null, food: 0, unpaid: 0 };
      return w.burdens().length;
    };
    expect(both('open-gate', guard)).toEqual([2, 1]);
  });
  it('come from a collection nobody had announced, in every place of the people', () => {
    const fetched = (told: boolean) => (w: World): number => {
      if (told) w.ago(20, { kind: 'said', by: 'p:you', who: ['p:pell'], act: w.act({ verb: 'tell', venue: 'letter', to: ['p:pell'], about: 's:grain' }) });
      w.ago(10, { kind: 'tenth.paid', by: 'p:clerk', act: w.act({ by: 'p:clerk', say: { aim: 'collect' } }), data: { to: YOU, sacks: 100, due: 200 } });
      return w.burdens('p:teml').length;
    };
    expect([both('notice', fetched(false)), both('notice', fetched(true))]).toEqual([[1, 0], [0, 0]]);
  });
  it('come from counting heads, for the voice alone', () => {
    const counted = (w: World): [number, number] => {
      w.ago(10, { kind: 'order.done', by: 'p:you', act: w.act({ say: { aim: 'count', about: 's:hands' } }), data: { aim: 'count' } });
      return [w.burdens('p:sivra').length, w.burdens('p:pell').length];
    };
    expect(both('count-smokes', counted)).toEqual([[1, 0], [0, 0]]);
  });
  it('come from touching a place in its forty days, for everybody who looks at it', () => {
    const touched = (after: number) => (w: World): number => {
      const died = w.ago(100, { kind: 'person.died', who: ['p:old'], data: { of: 'age' } });
      w.s.slices.land.kept['l:mill'] = [died];
      w.ago(100 - after, { kind: 'post.given', by: 'p:you', who: ['p:sivra'], data: { post: 'j:clerk@l:mill', faceToFace: true } });
      return w.burdens('p:teml').length;
    };
    expect([both('forty-days', touched(10)), both('forty-days', touched(50))]).toEqual([[1, 0], [0, 0]]);
  });
  it('come from a band at a camp that nobody was asked about', () => {
    const camped = (asked: boolean) => (w: World): number => {
      if (asked) w.ago(12, { kind: 'asked', by: 'p:you', who: ['p:teml'], act: w.act({ verb: 'ask', to: ['p:teml'], venue: 'letter' }) });
      w.ago(10, { kind: 'band.arrived', where: 'l:ford', by: 'p:cap', data: { band: 'b:g', of: YOU, men: 60 } });
      return w.burdens().length;
    };
    expect([both('asked-water', camped(false)), both('asked-water', camped(true))]).toEqual([[1, 0], [0, 0]]);
  });
  it('come from walking in among one’s own armed men', () => {
    const came = (men: boolean) => (w: World): number => {
      if (men) w.ago(30, { kind: 'band.arrived', by: 'p:cap', data: { band: 'b:g', of: YOU, men: 60 } });
      w.ago(10, { kind: 'came', by: 'p:you', data: { from: 'l:seat' } });
      return w.burdens().length;
    };
    expect([both('iron-outside', came(true)), both('iron-outside', came(false))]).toEqual([[1, 0], [0, 0]]);
  });
});

describe('doors', () => {
  it('open for whoever the holder has eaten with, a week away', () => {
    const ate = (who: PersonId[], evening = true) => (w: World): PowerId[] => { w.ago(60, { kind: 'met', where: 'l:far', by: 'p:lord', who, data: { evening }, seenBy: who }); return w.doors(); };
    expect([both('salt-passes', ate(['p:pell'])), both('salt-passes', ate(['p:sivra', 'p:pell'])), both('salt-passes', ate(['p:pell'], false))]).toEqual([[[OTHER], []], [[], []], [[], []]]);
  });
  it('are shut by a debt that cannot be paid back', () => {
    const owes = (size: 1 | 2) => (w: World): PowerId[] => {
      const x = w.ago(200, { kind: 'place.left', where: 'l:ford', data: { from: YOU, to: OTHER } });
      w.s.slices.land.kept['l:ford'] = [x];
      w.s.slices.land.roads[2]!.days = { summer: 1, winter: 1 };
      w.s.slices.mind.stances['p:sivra'] = [{ about: 'p:lord', sentence: { line: 'x', from: [] }, owes: [{ fact: x, size }], injuries: [], seenDoneToOthers: [], picture: {} as never, pleased: {} }];
      return w.doors();
    };
    expect([both('owing-shuts', owes(2)), both('owing-shuts', owes(1))]).toEqual([[[], [OTHER]], [[OTHER], [OTHER]]]);
  });
});

describe('a bridge', () => {
  const works = [{ what: 'bridge' as const, since: -5 * YEAR, left: 0, inCharge: 'p:teml' as PersonId }];
  const mended = (w: World): [number, number, number] => {
    // The camp two days on has no other market than the crossing, and somebody else's man has mended the bridge there.
    w.s.slices.land.places['l:mill']!.households = 1000;
    w.ago(100, { kind: 'work.done', by: 'p:far-voice', data: { what: 'bridge' } });
    const before = w.s.slices.land.places['l:far']!.stock.silver;
    const need = answers(w.c as never), firm = need.ties('p:teml', OTHER, w.s).find((t) => t.kind === 'need')?.firm ?? 0, ours = need.ties('p:teml', YOU, w.s).find((t) => t.kind === 'need')?.firm ?? 0;
    const at = 3 * YEAR + 29 * DAY;
    w.s.slices.time.now = at;
    incomeStep(w.c, at, { tenths: () => 0 });
    return [firm, ours, w.s.slices.land.places['l:far']!.stock.silver - before];
  };
  it('ties to whoever mended it, and half of what it brings goes there', () => {
    const [with_, without] = both('menders-toll', mended, { gift: 'crossing', works });
    expect([with_[0] > without[0], with_[1] < without[1], with_[2] - without[2]]).toEqual([true, true, expect.any(Number)]);
    expect(with_[2]).toBeGreaterThan(without[2]);
  });
  it('can be mended by anybody after three years, for a quarter of the hands and no silver', () => {
    const mend = (w: World): [string, number, number] => {
      const out = deeds.build(w.act({ by: 'p:far-voice', say: { aim: 'build', about: 'l:mill/bridge', means: { stock: {}, bands: [], people: [] } } }), w.c), m = w.s.slices.land.places['l:mill']!;
      return [out.facts.map((f) => f.kind).join(' '), m.works.length, m.works.at(-1)!.left];
    };
    const [with_, without] = both('menders-toll', mend, { gift: 'crossing', works: [...works] });
    expect([with_[0], with_[1], without[0]]).toEqual(['order.done', 2, 'order.bent']);
    expect(with_[2] * 4).toBe(kitWith({} as never).tune('land.bridgeHands'));
  });
  it('is no second bridge when it has been mended', () => {
    const w = world('menders-toll', { gift: 'crossing', works: [...works, { what: 'bridge', since: 3 * YEAR, left: 1, inCharge: 'p:teml' }] }), roads = JSON.stringify(w.s.slices.land.roads), end = 3 * YEAR + 2 * MONTH - 1;
    w.s.slices.time.now = end;
    const out = monthStep(w.c, end, { tenths: () => 0 } as never);
    expect([out.facts.filter((f) => f.kind === 'work.done').length, w.s.slices.land.places['l:mill']!.works.length, JSON.stringify(w.s.slices.land.roads) === roads]).toEqual([1, 1, true]);
  });
});

describe('stores', () => {
  const tenths = (w: World): number => Object.values(w.s.facts).reduce((n, f) => n + (f?.kind === 'tenth.paid' && f.where === 'l:mill' ? f.data.sacks : 0), 0);
  const seventh = (there: boolean) => (w: World): [number, number] => {
    const lean = { tenths: () => 10 }, end = 3 * YEAR + 7 * MONTH - 1, run = (o: { facts: readonly NewFact[] }): void => { const ids: FactId[] = []; for (const f of o.facts) ids.push(store(w.s, { ...f, cause: f.cause.map((x) => (typeof x === 'number' ? ids[x]! : x)) } as NewFact)); };
    if (there) w.s.slices.time.bodies['p:you'] = { at: 'l:mill', doing: null, paused: null } as never;
    w.s.slices.time.now = end;
    run(monthStep(w.c, end, lean) as never);
    const field = tenths(w);
    w.s.slices.time.now = end + 1 + 29 * DAY;
    run(incomeStep(w.c, end + 1 + 29 * DAY, lean) as never);
    return [field > 0 ? 1 : 0, tenths(w) > field ? 1 : 0];
  };
  it('give up the tenth only in the field, to somebody who is there', () => {
    expect([both('field-tenth', seventh(true)), both('field-tenth', seventh(false))]).toEqual([[[1, 0], [0, 1]], [[0, 0], [0, 1]]]);
  });
  it('lose less to a stranger’s hand where the scales are theirs', () => {
    const fetched = (stranger: boolean) => (w: World): number => {
      if (stranger) w.s.slices.court.people['p:anwe']!.people = 'n:salt';
      const out = deeds.collect(w.act({ by: 'p:anwe', say: { aim: 'collect', about: null, means: { stock: { grain: 100 }, bands: [], people: [] } } }), w.c);
      return out.facts.reduce((n, f) => n + (f.kind === 'stock.drawn' ? f.data.n : 0), 0);
    };
    expect([both('own-scales', fetched(true)), both('own-scales', fetched(false))]).toEqual([[80, 100], [100, 100]]);
  });
  it('keep the last sack of every household, unless somebody names it', () => {
    const shared = (about: string | null) => (w: World): number => {
      const out = share(w.act({ by: 'p:pell', verb: 'share', venue: 'hall', about, give: [{ that: 'gets', who: 'l:mill', what: 's:grain', n: 5000 }] }), w.c), before = 2000;
      return out.facts.length > 0 ? before - w.s.slices.land.places['l:mill']!.stock.grain : 0;
    };
    expect([both('seed-jar', shared(null)), both('seed-jar', shared('l:mill/jar'))]).toEqual([[1600, 2000], [2000, 2000]]);
  });
});

describe('the deal', () => {
  const country = { settled: ['n:river', 'n:hill'] as [PeopleId, PeopleId], moving: [{ people: 'n:walkers' as PeopleId, stops: [] as never }, { people: 'n:boats' as PeopleId, stops: [] as never }] }, { usages } = content;
  it('gives ten customs to those who can have them, and nobody two of one set', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const got = customs(usages, country, 10, (low, high, ...key) => diceOf(seed).int(low, high, ...key));
      expect([got.length, new Set(got.map((g) => g.id)).size]).toEqual([10, 10]);
      const sets = got.flatMap((g) => { const u = usages.find((x) => x.id === g.id)!; expect(u.of === 'all' ? g.people === null : u.of === 'settled' ? country.settled.includes(g.people!) : u.of !== 'moving' || !country.settled.includes(g.people!)).toBe(true); return u.set ? [`${g.people} ${u.set}`] : []; });
      expect(new Set(sets).size).toBe(sets.length);
    }
  });
  it('gives no custom that nobody plays: what is told has to happen', () => {
    const code = ['court', 'land', 'mind', 'rivals', 'war'].flatMap((name) => ['src', 'usages'].map((dir) => path.join(import.meta.dirname, '../..', name, dir))).filter((dir) => existsSync(dir))
      .flatMap((dir) => readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && f !== path.join('deal', 'customs.ts')).map((f) => readFileSync(path.join(dir, f), 'utf8'))).join('\n');
    const dealt = new Set(Array.from({ length: 200 }, (_, seed) => customs(usages, country, 10, (low, high, ...key) => diceOf(seed).int(low, high, ...key)).map((g) => g.id)).flat());
    expect(dealt.size).toBeGreaterThan(25);
    expect([...dealt].filter((id) => !code.includes(`'${id}'`))).toEqual([]);
  });
});
