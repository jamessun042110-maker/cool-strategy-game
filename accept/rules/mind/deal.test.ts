/**
 * What is dealt and what shows of it: codes, the first circle, cards, what people claim, children, evenings, the leader's picture, manner and pose,
 * the cases that are decided once, and the mild person of `--stub=mind`. Sections 13 to 17, 19 and 22 of docs/plan/people.md.
 *
 * Which function stands in which place of a type is written in a table these tests do not read. They use the places that people.md names itself:
 * section 18 for LSI (L lead, S tool), SEE (F lead, L brake), EIE (E lead, I tool, R eye) and SEI (F eye), section 7 for LII and EII (F brake).
 * That two injuries need two repairs (section 19) stands in answers.test.ts, and that a room leaves you out (section 16) in years.test.ts.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type {
  Act, Bearing, Card, Casting, Charge, Code, Decision, Dice, Fact, FactData, Fn, Goal, Int, Json, Kit, Letter, Manner, MindApi, Person, PersonId, Place, PostId,
  Reading, Reason, Setting, SociType, Stance, State, Tie, TieKind, Venue, Verb,
} from '@holds/contracts';
import { part } from '@holds/whole';
import {
  act, charge, copy, ctx, day, DAY, dice, differ, exchange, fact, FNS, goal, happen, hear, HOUSE, kit, layers, LETTERS, live, mind, MONTH, pairKey, PLAIN,
  POSTS, postKind, proof, read, readAll, sample, sentence, share, stage, stanceOf, TOWN, TYPES, withStrain, withType, written, YEAR, YOU, waits,
} from './stage.ts';
import type { Layers, Mind, Somebody } from './stage.ts';

const BREDO: PersonId = 'p:bredo', MORL: PersonId = 'p:morl';
const SETTINGS: readonly Setting[] = ['town', 'farm', 'workshop', 'market', 'court', 'camp', 'temple', 'exiles'];
const upTo = (n: Int): Int[] => Array.from({ length: n }, (_, i) => i);
const tally = <T>(all: readonly T[]): Map<T, Int> => all.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<T, Int>());
/** Real dice that also write down every key they are asked for. */
function watched(seed: Int = 1): { dice: Dice; keys: string[][] } {
  const real = dice(seed), keys: string[][] = [], note = (key: string[]): string[] => { keys.push(key); return key; };
  return { keys, dice: {
    int: (low, high, ...key) => real.int(low, high, ...note(key)), chance: (perMille, ...key) => real.chance(perMille, ...note(key)), pick: (from, ...key) => real.pick(from, ...note(key)),
  } };
}

describe('The deal of a code', () => {
  // people.md 22: 1,000 deals for each setting. Ten people in each, because in 1,000 single rolls 3 points are no rare accident.
  let once: Record<Setting, Layers[]> | undefined;
  const dealt = (): Record<Setting, Layers[]> => (once ??= Object.fromEntries(SETTINGS.map((where) => [
    where, upTo(10_000).map((i) => layers(mind().api.drawCode(`p:${where}-${i % 10}`, where, dice(1 + Math.trunc(i / 10))))),
  ])) as Record<Setting, Layers[]>);
  const inHundred = <T>(all: readonly Layers[], of: (l: Layers) => T): Map<T, number> => new Map([...tally(all.map(of))].map(([x, n]) => [x, (100 * n) / all.length]));

  proof('gives about one person in eight a strained function, and nearly half of them LSI or EIE', () => {
    const all = SETTINGS.flatMap((where) => dealt()[where]); // layers() has thrown at anything that is no code
    const strained = share(all, (l) => l.strained !== null), types = [...inHundred(all, (l) => l.type)].sort((a, b) => b[1] - a[1]).slice(0, 2);
    expect([strained >= 9, strained <= 16], `${strained}`).toEqual([true, true]); // PLAN.md 2.4: "about one person in eight", 12 in 100
    expect(new Set(all.map((l) => l.strained)).size).toBe(9);
    // UNCLEAR: PLAN.md 1 says "nearly half belong to two of the sixteen types, LSI and EIE" without the mixture of settings; here all eight count alike.
    expect(types.map(([t]) => t).sort()).toEqual(['EIE', 'LSI']);
    expect(Math.abs(types[0]![1] + types[1]![1] - 46)).toBeLessThan(13);
  }, 60_000);

  proof('gives everybody a code of their own, in whatever order people are dealt, and another one in another campaign', () => {
    const { drawCode } = mind().api, who = upTo(1000).map((i): PersonId => `p:x${i}`), deal = (ids: PersonId[]): Code[] => ids.map((id) => drawCode(id, 'town', dice(7)));
    expect(deal([...who].reverse()).reverse()).toEqual(deal(who));
    // Without `who` in the key everybody has one code (the contracts, drawCode). A hundred different ones among a thousand are few.
    expect(new Set(deal(who)).size).toBeGreaterThan(100);
    expect(new Set(who.map((_, i) => drawCode(BREDO, 'town', dice(i)))).size).toBeGreaterThan(100);
  });

  proof('cannot see skill, honesty, courage, sex, people or family', () => {
    expectTypeOf<MindApi['drawCode']>().parameters.toEqualTypeOf<[who: PersonId, setting: Setting, dice: Dice]>();
    const shut = (): never => { throw new Error('Nobody is asked while a code is dealt.'); };
    const alone = mind({
      land: { travel: shut, ties: shut, burdens: shut, doors: shut, margins: shut }, war: { wouldCome: shut, strength: shut },
      court: { knows: shut, under: shut, post: shut }, voice: { text: shut, phrase: shut }, content: { peoples: [], placeNames: [], usages: [] },
    });
    for (const where of SETTINGS) for (const i of upTo(50)) {
      const roll = watched(i);
      expect(alone.api.drawCode(`p:x${i}`, where, roll.dice)).toBe(mind().api.drawCode(`p:x${i}`, where, dice(i))); // people.md 22: "independent of the code"
      expect(roll.keys.length).toBeGreaterThan(0);
      for (const key of roll.keys) expect(key).toEqual(expect.arrayContaining(['code', `p:x${i}`])); // people.md 20: keyed `code` and the person's id
    }
  });

  proof('has the shares of types and first letters of the table `odds`, to within 3 points in every setting', () => {
    const study = odds(), points = (n: number): number => Math.round(10 * n) / 10;
    expect(SETTINGS.filter((where) => !study[where]), 'odds() in this file finds no table for these').toEqual([]);
    const far = SETTINGS.flatMap((where) => ([['types', TYPES, (l: Layers) => l.type], ['first', LETTERS, (l: Layers) => l.letters[0]]] as const).flatMap(([row, names, of]) => {
      const is = inHundred<string>(dealt()[where], of), due = study[where]![row];
      return names.filter((x) => Math.abs((due[x] ?? 0) - (is.get(x) ?? 0)) > 3).map((x) => `${where} ${x}: ${points(is.get(x) ?? 0)}, not ${points(due[x] ?? 0)}`);
    }));
    expect(far).toEqual([]); // people.md 22
    const apart = TYPES.map((t) => SETTINGS.map((where) => inHundred(dealt()[where], (l) => l.type).get(t) ?? 0)).map((x) => Math.max(...x) - Math.min(...x));
    expect(Math.max(...apart)).toBeGreaterThan(3); // people.md 13: "by where somebody works". Chance alone makes 2 points at most
  }, 60_000);
});

type Shares = Record<string, number>;
/**
 * The shares in a hundred by setting, from the one table of the study that Mind commits (people.md 20). A setting it cannot read is missing.
 * UNCLEAR: people.md 22 says what the table holds, not in which form. This takes every number that stands under the name of a setting and of a type or a
 * letter, in whatever order. The letters may stand beside the types or under each of them.
 */
function odds(): Partial<Record<Setting, { types: Shares; first: Shares }>> {
  const root = new URL('../../../packages/mind/', import.meta.url), cells: { path: string[]; n: number }[] = [];
  const walk = (x: Json, path: string[]): void => {
    if (typeof x === 'number') cells.push({ path, n: x });
    else if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) walk(y, [...path, k]);
  };
  for (const name of readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((n) => n.endsWith('.json') && !n.includes('node_modules'))) {
    const text = readFileSync(new URL(name.replaceAll('\\', '/'), root), 'utf8');
    if (text.includes('"odds"')) walk((JSON.parse(text) as { [key: string]: Json })['odds'] ?? null, []);
  }
  return Object.fromEntries(SETTINGS.flatMap((where) => {
    const rows = cells.filter((c) => c.path.includes(where)).map(({ path, n }) => {
      const type = TYPES.find((t) => path.includes(t)), letter = LETTERS.find((l) => path.includes(l));
      return { n, type, letter, table: path.filter((x) => x !== where && x !== type && x !== letter).join('/') };
    });
    const beside = rows.filter((r) => !r.type && r.letter), under = rows.filter((r) => r.type && r.letter), alone = rows.filter((r) => r.type && !r.letter);
    if ([beside, under, alone].some((all) => new Set(all.map((r) => r.table)).size > 1)) return []; // two tables of one kind are never added up
    const part = (all: typeof rows, of: (r: typeof rows[number]) => boolean): number => all.filter(of).reduce((n, r) => n + r.n, 0) / (all.reduce((n, r) => n + r.n, 0) || 1);
    const types = Object.fromEntries(TYPES.map((t) => [t, 100 * part(alone.length > 0 ? alone : under, (r) => r.type === t)]));
    const first = Object.fromEntries(LETTERS.map((l) => [l, beside.length > 0 ? 100 * part(beside, (r) => r.letter === l)
      : TYPES.reduce((n, t) => n + types[t]! * part(under.filter((r) => r.type === t), (r) => r.letter === l), 0)]));
    return alone.length + under.length > 0 && beside.length + under.length > 0 ? [[where, { types, first }]] : [];
  }));
}

describe('The first circle', () => {
  // UNCLEAR: nobody says what `settings` stand for; here the first is that of the first person, and so on, one for each.
  const MIXED: Setting[] = ['court', 'camp', 'town', 'market', 'temple', 'workshop', 'court', 'farm', 'town', 'exiles', 'camp', 'court'];
  const circles = (n: Int, settings: Setting[]): Code[][] => upTo(60).map((seed) => mind().api.drawCircle(dice(seed), n, settings.slice(0, n)));

  proof('holds as many codes as asked for, no type more than a third, all four first letters in the first seven, and nobody twice', () => {
    for (const n of [7, 10, 12]) for (const settings of [MIXED, MIXED.map((): Setting => 'camp'), MIXED.map((): Setting => 'temple')]) for (const c of circles(n, settings)) {
      const all = c.map(layers), firsts = all.map((l) => l.letters[0]), most = Math.max(...tally(all.map((l) => l.type)).values());
      // people.md 13: "Nobody in it shares both the type and the first letter with another, and no type fills more than a third."
      expect([c.length, new Set(all.map((l, i) => l.type + firsts[i])).size, 3 * most <= n, new Set(firsts.slice(0, 7)).size], c.join(' ')).toEqual([n, n, true, 4]);
    }
  }, 60_000);

  proof('is the same for the same seed, and another for another seed and for other settings', () => {
    const [mixed, again, camp, temple] = [MIXED, MIXED, MIXED.map((): Setting => 'camp'), MIXED.map((): Setting => 'temple')].map((x) => circles(10, x).map((c) => c.join(' ')));
    expect(again).toEqual(mixed);
    expect(new Set(mixed).size).toBeGreaterThan(45);
    expect(share(camp!, (x, i) => x !== temple![i])).toBeGreaterThan(75); // people.md 13: "by where somebody works"
  });
});

/** Forty lives at the moment of the deal: couples, children, neighbours, the eighteen posts, debts, and a second place with a holder and a voice. */
function lives(code: (i: Int) => Code = () => PLAIN): State {
  const id = (i: Int): PersonId => `p:n${i}`;
  const who = upTo(40).map((i): [PersonId, Somebody] => [id(i), {
    code: code(i), card: null, age: 18 + i, home: i < 5 ? HOUSE : i < 25 ? `l:town/${i}` : `l:ford/${i % 7}`, at: i < 25 ? TOWN : 'l:ford',
    kin: i % 4 === 0 ? { [id(i + 1)]: 'spouse' } : i % 4 === 2 ? { [id(i + 1)]: 'sibling' } : {}, ...(POSTS[i] ? { post: { job: POSTS[i].id, since: -YEAR } } : {}),
    toward: i % 3 === 0 ? { [id((i + 7) % 40)]: { owes: [{ fact: `f:debt-${i}`, size: 2 }] } } : {},
  }]);
  return stage(Object.fromEntries(who), { now: 0, places: { 'l:ford': { holder: id(30), voice: id(31), kind: 'fort' } } });
}
const people = (s: State): Person[] => Object.values(s.slices.court.people).filter((p) => p.id !== YOU);

describe('A card', () => {
  proof('is the same whenever it is made, whatever has happened since the deal', () => {
    const early = lives(), who = people(early), cards = (s: State): string[] => who.map((p) => JSON.stringify(mind().api.makeCard(p, s, dice(3)))), due = cards(early);
    const SINCE: Record<string, (s: State) => void> = { // each alone, so that the message names what a card must not look at
      'three years': () => {},
      'load, injuries and debts of theirs': (s) => { for (const p of who) {
        const f = fact(s, 'said', { at: YEAR, by: YOU, who: [p.id], data: { claims: null } }).id;
        s.slices.mind.inner[p.id]!.load = 9;
        s.slices.mind.stances[p.id] = [{ ...stanceOf(s, p.id), injuries: [{ fact: f, repairedBy: null }], owes: [{ fact: f, size: 3 }] }];
      } },
      'an empty store': (s) => { s.slices.land.places[TOWN]!.stock = { grain: 0, silver: 3, hands: 90 }; },
      'an empty larder': (s) => { s.slices.land.places[TOWN]!.larder = 0; },
      'posts given after the deal': (s) => who.forEach((p, i) => {
        const id: PostId = `j:judge@l:town/${i}`;
        s.slices.court.posts[id] = { id, of: 'w:you', at: [TOWN], job: 'judge', who: p.id, since: YEAR, givenBy: YOU, handedOver: YEAR, unpaid: 0 };
      }),
      'deaths': (s) => { for (const p of who.slice(20)) s.slices.court.people[p.id]!.dead = YEAR; },
    };
    // people.md 13: "Use only what the deal fixed, so that a card made late equals one made early." Who holds a place is the one exception. How many of the forty cards are another one:
    expect(Object.fromEntries(Object.entries(SINCE).map(([what, change]) => {
      const late = copy(early);
      late.slices.time.now = 3 * YEAR;
      change(late);
      return [what, cards(late).filter((c, i) => c !== due[i]).length];
    }))).toEqual(Object.fromEntries(Object.keys(SINCE).map((what) => [what, 0])));
  }, 30_000);

  proof('rests on the person and the type, never on the letters or the strained function, and names only people there are', () => {
    const { makeCard } = mind().api, s = lives(), known = new Set<string>(Object.keys(s.slices.court.people));
    for (const p of people(s)) {
      const roll = watched(3), with_ = (code: Code): Card => makeCard({ ...p, code }, s, roll.dice);
      for (const code of ['SEE-NHDC', 'SEE-CDHN', 'SEE-CDHN-T']) expect(with_(code)).toEqual(with_('SEE-DNCH-L')); // people.md 13: "never to the whole code"
      expect(roll.keys.length).toBeGreaterThan(0);
      for (const key of roll.keys) expect([key.includes('card') && key.includes(p.id), /NHDC|CDHN|DNCH/.test(key.join(' '))], key.join(' ')).toEqual([true, false]); // people.md 20
      const { rolls, goodLeader, cannotRespect } = with_('SEE-NHDC');
      // The contracts, `Card.rolls`: 0 to 99, 0 to 99, 0 to 9.
      for (const [n, most] of [[rolls.pro, 99], [rolls.con, 99], [rolls.silence, 9], [goodLeader, 99], [cannotRespect, 99]] as const) expect(upTo(most + 1)).toContain(n);
      expect((JSON.stringify(with_('SEE-NHDC')).match(/p:[^"]*/g) ?? []).filter((id) => !known.has(id)), p.id).toEqual([]);
    }
    const all = people(s).flatMap((p) => TYPES.map((t) => JSON.stringify(makeCard({ ...p, code: withType(PLAIN, t) }, s, dice(3)))));
    expect(share(people(s), (_, i) => new Set(all.slice(16 * i, 16 * i + 16)).size > 1)).toBeGreaterThan(50); // the type does count
  }, 30_000);

  proof('gives no type a kind of want more than twice as often as all types together', () => {
    // The same 480 lives for every type, so whatever differs comes from the type. Kinds under 5 in 100 are left out: there chance alone may double.
    const wants = TYPES.map((t) => {
      const s = lives(() => withType(PLAIN, t));
      return tally(upTo(12).flatMap((seed) => people(s).map((p) => mind().api.makeCard(p, s, dice(seed)).want.that)));
    });
    for (const kind of new Set(wants.flatMap((w) => [...w.keys()]))) {
      const each = wants.map((w) => w.get(kind) ?? 0), mean = each.reduce((a, b) => a + b, 0) / 16;
      if (mean >= 24) expect(Math.max(...each), kind).toBeLessThanOrEqual(2 * mean); // people.md 22
    }
  }, 60_000);

  proof('is there from the start for everybody in your house, whose pairs are one to six years old and keep the hardships of that time', () => {
    const house: PersonId[] = ['p:radda', BREDO, 'p:corrow', 'p:teske'], both = house.slice(0, 2), turns: boolean[] = [], shared = new Set<string>();
    for (const seed of upTo(200)) {
      const s = stage(Object.fromEntries(house.map((id, i) => [id, { code: 'LII-NHDC', home: HOUSE, seat: (i + 1) as 1, age: 30 + i }])), { now: 0, seed });
      s.slices.mind = { cards: {}, stances: {}, silences: {}, inner: {}, landed: {}, pairs: {} };
      // Force pressed at the brake of LII weighs 3 on each of the first two (people.md 2 and 10). It is younger than every pair.
      const army = fact(s, 'enemy-in-sight', { at: -300 * DAY, who: both, charges: [charge('F-3 pressed', both)], data: { of: null, men: 300 } });
      const cast = house.map((id): Casting => ({ id, as: 'household', at: TOWN, people: 'n:river' }));
      const mine = mind().system.begin({ first: true, lastNight: [], rivals: 0 }, ctx(s), cast).mine;
      for (const [i, a] of house.entries()) {
        expect(mine.cards[a]).toEqual(mind().api.makeCard(s.slices.court.people[a]!, s, dice(seed)));
        expect(mine.pairs[pairKey(YOU, a)]?.since ?? 0).toBe(0); // people.md 13: "With you, everybody begins on day 0."
        for (const b of house.slice(i + 1)) {
          const pair = mine.pairs[pairKey(a, b)]!;
          // people.md 13: "one to six years". people.md 10: "between months 30 and 54", and `parts` "0 to 9"
          expect([pair.since >= -6 * YEAR, pair.since <= -YEAR, pair.flipsAt >= 30, pair.flipsAt <= 54, upTo(10).includes(pair.parts)], JSON.stringify(pair)).toEqual(Array(5).fill(true));
          shared.add(`${a} and ${b}: ${pair.hardship === army.id ? 'the army' : pair.hardship}`);
          const turn = pair.since + pair.flipsAt * MONTH;
          turns.push(turn >= 0 && turn < 2 * YEAR);
        }
      }
    }
    expect(share(turns, Boolean)).toBeGreaterThanOrEqual(28); // people.md 13: "about four in ten" begin their turn within two years
    expect(share(turns, Boolean)).toBeLessThanOrEqual(52);
    // people.md 13: "where a dealt fact of that time put a load on two of them, it is their `hardship`"
    const pairs = house.flatMap((a, i) => house.slice(i + 1).map((b) => `${a} and ${b}: ${both.includes(a) && both.includes(b) ? 'the army' : null}`));
    expect([...shared].sort(), 'whatever stood as the hardship of a pair in any of the deals').toEqual(pairs.sort());
  }, 30_000);
});

describe('What people claim', () => {
  const one = stage({ [BREDO]: {} }).slices.court.people[BREDO]!;
  const says = (code: Code, post: string, skill: Int = 2): Int => mind().api.fit({ ...one, code, skill: { [postKind(post).skill]: skill } }, postKind(post)).says;

  proof('is their skill, up to two steps more or less by their code, and less for lead and brake than for the eye', () => {
    const all = sample(384).flatMap((code) => POSTS.map((kind) => says(code, kind.id)));
    expect(all.filter((n) => ![-2, -1, 0, 1, 2].includes(n))).toEqual([]); // people.md 14: "never beyond −2 and 2"
    expect(new Set(all.map(Math.sign)).size).toBe(3);
    // UNCLEAR: "the sum stays between 0 and 5" (people.md 14), and nobody says whether `fit` or whoever adds sees to it. With skill 2 or 3 it always does.
    for (const code of sample(64)) for (const post of ['judge', 'side_captain', 'factor', 'priest']) expect(says(code, post, 3), code).toBe(says(code, post, 2));
    const sum = (type: SociType): Int => sample(384).filter((c) => layers(c).type === type).reduce((n, c) => n + says(c, 'watch_captain'), 0);
    expect(sum('SEE')).toBeLessThanOrEqual(0); // people.md 14, audience. The post needs F3 L1, and SEE has F as lead and L as brake
    expect(sum('SEI')).toBeGreaterThan(sum('SEE')); // F is the eye of SEI, and an eye is overstated
  }, 30_000);
});

describe('A child', () => {
  const KID: PersonId = 'p:kid';
  const kid = (code: Code, years: Int, inner: Int = 3, more: Somebody = {}): State => stage({ [KID]: { code, born: day(400) - years * YEAR, near: [YOU], inner, ...more } });
  const hears = (code: Code, years: Int, charges: Charge[], venue: Venue): Reading => {
    const s = kid(code, years);
    return read(s, KID, happen(s, act('tell', { to: KID, venue }), { charges, cause: [], ...(venue === 'letter' ? { seenBy: [KID] } : {}) }));
  };
  const EACH = FNS.flatMap((fn) => [charge(`${fn}+2 gave`, [KID]), charge(`${fn}+2 asked`, [KID]), charge(`${fn}-2 pressed`, [KID])]);
  /** Whatever two children take otherwise, in the words of the charge. */
  const sees = (one: Code, other: Code, years: Int, venues: Venue[] = ['hall', 'table', 'road', 'letter']): string[] => venues.flatMap((v) =>
    EACH.filter((c) => differ(hears(one, years, [c], v), hears(other, years, [c], v))).map((c) => `${one} or ${other} at ${years}, ${v}: ${written(c)}`));

  proof('under thirteen has no type and no second letter yet, at whatever distance', () => {
    for (const age of [4, 12]) for (const letters of ['DNCH', 'CDHN', 'NHDC', 'HCND']) { // people.md 15
      for (const type of ['SEE', 'LSI', 'EIE', 'SEI', 'LII']) expect(sees(`ILE-${letters}`, `${type}-${letters}`, age)).toEqual([]);
      for (const place of [3, 4] as const) expect(sees(`SEE-${letters}`, exchange(`SEE-${letters}`, 2, place), age)).toEqual([]);
    }
  }, 60_000);

  proof('under thirteen likes what its first letter is made of, and is hurt when that is pressed', () => {
    const MAIN: Record<Letter, string> = { C: 'EI', H: 'RT', N: 'SL', D: 'FP' }, BORROWS: Record<Letter, Fn> = { C: 'F', H: 'S', N: 'R', D: 'E' }; // people.md 3
    for (const age of [5, 12]) for (const venue of ['hall', 'table'] as const) for (const code of ['LSI-DNCH', 'LSI-CDHN', 'LSI-NHDC', 'LSI-HCND']) {
      const [first] = layers(code).letters, step = (c: Charge): Int => hears(code, age, [c], venue).step;
      for (const fn of FNS.filter((f) => f !== BORROWS[first])) {
        expect([step(charge(`${fn}+2 gave`, [KID])), step(charge(`${fn}-2 pressed`, [KID])) + 0], `${code} ${fn}`).toEqual(MAIN[first].includes(fn) ? [1, -1] : [0, 0]); // people.md 15
      }
    }
  }, 30_000);

  proof('under thirteen has an ear for its first letter and the strained function, and no better one for any place', () => {
    // people.md 15 and 3: 1, 2 more for a main function of the letter, 1 for a borrowed one, 3 if strained. So F and P have 3, E 2, S 4 and the others 1.
    // It is only shown to the child, so it counts from loudness 4, and moves the picture by one step, by two at size 3 (people.md 3 and 5).
    const DUE = { F: '012', S: '112', E: '012', R: '000', I: '000', T: '000', P: '012', L: '000' };
    for (const [venue, side] of [['hall', 'far'], ['table', 'near']] as const) expect(Object.fromEntries(FNS.map((fn) => [fn, ([1, 2, 3] as const).map((n) => {
      const s = kid('LSI-DNCH-S', 9), f = happen(s, act('tell', { to: MORL, before: [KID], venue }), { charges: [charge(`${fn}+${n} gave`, [MORL])] });
      return read(s, KID, f).stance.picture[side][fn];
    }).join('')])), venue).toEqual(DUE);
  });

  proof('gets its type at thirteen and its second letter at sixteen', () => {
    const second = (type: SociType, years: Int): string[] => sees(`${type}-CNHD`, `${type}-CHND`, years, ['table']);
    expect(TYPES.some((type) => sees('ILE-CNHD', `${type}-CNHD`, 13, ['table']).length > 0)).toBe(true); // people.md 15
    expect(TYPES.some((type) => second(type, 16).length > 0)).toBe(true);
    expect(TYPES.flatMap((type) => second(type, 15))).toEqual([]);
  }, 30_000);

  proof('speaks with the first letter at your table too, until the day of the sixteenth birthday', () => {
    const letter = (years: Int, days: Int): Letter | null => mind().api.manner(KID, 'table', kid('SEE-CNHD', 0, 3, { born: day(400) - years * YEAR + days * DAY })).letter;
    expect([letter(8, 0), letter(13, 0), letter(16, 1), letter(16, 0)]).toEqual(['C', 'C', 'C', 'N']); // people.md 15
  });

  proof('never carries more than load 6', () => {
    for (const code of ['LII-DNCH', 'SEE-CDHN-F', 'EII-NHDC-R', 'LSI-HCND']) {
      const s = kid(code, 9, 5), loads = (['F-3 pressed', 'R-3 pressed', 'E-3 pressed', 'S-3 pressed', 'T-3 pressed'] as const).map((text) => {
        s.slices.time.now += DAY;
        return read(s, KID, happen(s, act('tell', { to: KID }), { charges: [charge(text, [KID], { harm: true })], cause: [] })).inner.load;
      });
      expect([Math.max(...loads), loads.at(-1)], code).toEqual([6, 6]); // people.md 15
    }
  });
});

proof('Sixty days without an evening, and whoever wants one no longer comes to you unasked, and nobody else stops', () => {
  const SPOUSE: PersonId = 'p:teske', PRIEST: PersonId = 'p:oshenne', WANT: PersonId[] = [SPOUSE, BREDO, MORL];
  /**
   * On which rung your spouse, somebody at your table, a holder and a priest keep an empty store that day. `supper`: you had an evening with each of the
   * first three, the first then, one a week. The priest wants none: no seat, no place, and silver of yours would serve him, so he is no friend (people.md 15).
   */
  const rungs = (type: SociType, days: Int, supper: Int | null = null): (Int | null)[] => {
    const code = `${type}-NHDC`, s = stage({
      [SPOUSE]: { code, home: HOUSE, kin: { [YOU]: 'spouse' } }, [BREDO]: { code, seat: 2 }, [MORL]: { code, post: { job: 'governor', at: ['l:ford'] } },
      [PRIEST]: { code, post: 'priest', card: { want: goal('gets', PRIEST, 's:silver') } },
    }, { now: 0, places: { 'l:ford': { holder: MORL } } });
    WANT.forEach((who, i) => {
      if (supper === null) return;
      live(s, supper + 7 * i - Math.trunc(s.slices.time.now / DAY));
      news(s, who, happen(s, act('see', { to: who, at: HOUSE, venue: 'table' })));
    });
    live(s, days - Math.trunc(s.slices.time.now / DAY));
    return [...WANT, PRIEST].map((who) => {
      const f = fact(s, 'store.short', { where: who === MORL ? 'l:ford' : TOWN, who: [who], charges: [charge('S-3 pressed', [who])], data: { sacks: 0 } });
      s.slices.mind = mind().system.hear(f, ctx(s)).mine;
      news(s, who, f);
      return s.slices.mind.silences[who]?.find((x) => x.fact === f.id)?.rung ?? null;
    });
  };
  // people.md 11: with some codes it starts at 1. UNCLEAR: which news is unwelcome to whom is not written, so the test asks only those who keep this back.
  const open = TYPES.filter((type) => rungs(type, 30).includes(1));
  expect(open).not.toEqual([]);
  for (const type of open) {
    expect(rungs(type, 95, 60), type).toEqual(rungs(type, 30));
    expect(rungs(type, 95), type).toEqual(rungs(type, 30).map((r, i) => (r === 1 && i < WANT.length ? 2 : r))); // people.md 15: "they stop at rung 2 with you until they have had one"
  }
}, 60_000);

describe('The picture of the leader', () => {
  const FORCE = { F: 3, E: 2 }, RULE = { L: 3, S: 2 };
  /** After three months only with a hardship behind them, because without one a dual pair stays at its first value (people.md 10). */
  const takes = (code: Code, far: Stance['picture']['far'] | object, near: object, days: Int): Int => {
    const s = stage({ [BREDO]: { code, stance: { far, near }, pair: { [YOU]: { since: day(400) - days * DAY } }, near: days > 90 ? [YOU] : [] } });
    return mind().api.contact(BREDO, YOU, s);
  };

  proof('decides how people take to the leader, the public one for three months and the close one after that', () => {
    const other = (days: Int, one: [object, object], two: [object, object]): Code[] => sample(32).filter((code) => takes(code, ...one, days) !== takes(code, ...two, days));
    expect(sample(32).filter((code) => Math.abs(takes(code, FORCE, RULE, 200)) > 8)).toEqual([]); // people.md 10
    for (const days of [60, 200]) expect(other(days, [FORCE, FORCE], [RULE, RULE])).not.toEqual([]);
    expect(other(60, [FORCE, FORCE], [FORCE, RULE]), 'the close picture counts within three months').toEqual([]); // people.md 16 and 10
    expect(other(200, [FORCE, FORCE], [RULE, FORCE]), 'the public picture still counts after three months').toEqual([]);
  });

  proof('is one-sided: you take to everybody alike', () => {
    const ids = sample(16).map((_, i): PersonId => `p:n${i}`), s = stage(Object.fromEntries(ids.map((id, i) => [id, { code: sample(16)[i]!, stance: { far: FORCE, near: RULE } }])));
    expect(ids.filter((id) => mind().api.contact(YOU, id, s) !== 0)).toEqual([]); // people.md 16: "How you take to them, `contact(leader, person)`, is 0"
  });

  proof('begins for a stranger as half of what the person has who tells them of you', () => {
    // UNCLEAR: people.md 16 says "their informant". Here that is whoever brings the first news of you.
    const s = stage({ [MORL]: { stance: { far: { F: 3, L: -2, P: 1 } } }, [BREDO]: {} }), f = happen(s, act('tell', { to: MORL }), { charges: [charge('S+2 gave', [MORL])] });
    s.slices.mind.stances[BREDO] = [];
    hear(s, BREDO, f, { from: MORL });
    news(s, BREDO, f);
    expect(stanceOf(s, BREDO).picture.far).toMatchObject({ F: 1, L: -1, P: 0 }); // people.md 16, and 19: every division rounds towards 0
  });

  const seen = (far: Partial<Record<Fn, Int>>, near: Partial<Record<Fn, Int>> = far): Stance['picture'] => stanceOf(stage({ [BREDO]: { stance: { far, near } } }), BREDO).picture;

  proof('is added up over everybody who comes, never divided and in no order, and gives no code where nobody has seen anything', () => {
    expect([[], [seen({}), seen({})]].map((all) => mind().api.nearestCode(all))).toEqual([null, null]); // the contracts, nearestCode: "Null if nobody has seen anything."
    const { nearestCode } = mind().api, one = seen({ F: 3, R: -2, E: 1 }, { F: 1, P: 2 }), blank = upTo(30).map(() => seen({}));
    expect(() => layers(nearestCode([one])!)).not.toThrow();
    expect(nearestCode([...blank, one])).toBe(nearestCode([one])); // people.md 16: an average would round this to 0
    expect(nearestCode([seen({ F: 1, R: -1 }), seen({ F: 1 }), seen({ F: 1, R: -1, E: 1 })])).toBe(nearestCode([seen({ F: 3, R: -2, E: 1 })]));
    const some = FNS.map((fn, i) => seen({ [fn]: 3, [FNS[(i + 3) % 8]!]: -2 }));
    expect(nearestCode([...some].reverse())).toBe(nearestCode(some));
    expect(new Set(some.map((p) => nearestCode([p]))).size).toBeGreaterThan(3);
  });
});

describe('Manner', () => {
  const manner = (code: Code, venue: Venue, load: Int = 0, close = true): Manner => mind().api.manner(BREDO, venue, stage({ [BREDO]: { code, inner: load, near: close ? [YOU] : [] } }));

  proof('takes the first letter in the hall and among strangers, the second up close, and none in a letter or from load 7', () => {
    const at = (code: Code, close: boolean) => (['hall', 'table', 'road', 'letter'] as const).map((v) => manner(code, v, 0, close).letter);
    for (const code of sample(48)) { // people.md 3 and 17
      const [first, second] = layers(code).letters;
      expect([at(code, true), at(code, false)], code).toEqual([[first, second, second, null], [first, first, first, null]]);
      for (const venue of ['hall', 'table', 'road'] as const) expect([6, 7, 9, 10].map((load) => manner(code, venue, load).letter === null)).toEqual([false, true, true, true]);
    }
    // The contracts: "`to` is whom they are with. Left out: the leader."
    const s = stage({ [BREDO]: { code: 'LSI-NCDH', near: [MORL] } });
    expect([mind().api.manner(BREDO, 'table', s).letter, mind().api.manner(BREDO, 'table', s, MORL).letter]).toEqual(['N', 'C']);
  });

  proof('turns to the second letter while a stranger talks with you', () => {
    // UNCLEAR: whether `Meeting.breath` counts from 0 or 1 is not written. Breath 0 is before the second breath in both, breath 3 after it.
    const at = (breath: Int): Letter | null => mind().api.manner(BREDO, 'table', stage({ [BREDO]: { code: 'LSI-NCDH' } }, { meeting: { who: [YOU, BREDO], breath } })).letter;
    expect([at(0), at(3)]).toEqual(['N', 'C']); // people.md 3: "It turns to `table` or `road` at the second breath"
  });

  proof('has the state that the load gives, whatever the code and wherever they are', () => {
    const DUE = upTo(11).map((n) => (n < 4 ? 'steady' : n < 7 ? 'flaring' : n < 10 ? 'bare' : 'broken')); // people.md 9: 0 to 3, 4 to 6, 7 to 9, 10
    for (const code of sample(16)) for (const venue of ['hall', 'table', 'road'] as const) expect(upTo(11).map((load) => manner(code, venue, load).state), code).toEqual(DUE);
  });

  proof('keeps the bounds of the letter in use', () => {
    const DUE = { // people.md 17: words, directness, questions in ten lines
      D: { words: [5, 16], directness: 3, asks: 1 }, C: { words: [8, 28], directness: 1, asks: 3 }, N: { words: [3, 18], directness: 2, asks: 2 }, H: { words: [8, 22], directness: 1, asks: 6 },
    };
    for (const code of sample(64)) for (const load of [0, 5]) {
      const [first, second] = layers(code).letters;
      expect([manner(code, 'hall', load).speaks, manner(code, 'table', load).speaks], code).toMatchObject([DUE[first], DUE[second]]);
      expect(manner(code, 'letter', load).speaks.words, code).toEqual([8, 28]); // people.md 17: "in a letter"
      for (const venue of ['hall', 'road'] as const) expect(manner(code, venue, 8).speaks, code).toMatchObject({ words: [1, 8], directness: 3 }); // when `bare`
    }
  });

  proof('reaches for the strained function or the tool, from load 7 for own ground, and never for the brake', () => {
    const at = (type: SociType, load = 0): Manner => manner(`${type}-NHDC`, 'hall', load);
    expect([at('SEE'), at('LII'), at('EII')].map((m) => m.speaks.never)).toEqual(['L', 'F', 'F']); // people.md 18 and 7
    expect([at('LSI'), at('EIE')].map((m) => [m.fn, [...m.speaks.reachesFor].sort()])).toEqual([['S', ['L', 'S']], ['I', ['E', 'I']]]); // people.md 17: lead and tool
    for (const code of sample(64)) {
      const calm = manner(code, 'hall'), spent = [7, 8, 9, 10].map((load) => manner(code, 'hall', load).fn), four = new Set([...calm.speaks.reachesFor, calm.speaks.never, spent[0]!]);
      expect([calm.pull, calm.speaks.reachesFor.includes(calm.fn), four.size, new Set(spent).size], code).toEqual([null, true, 4, 1]); // four different places
      const { never, reachesFor } = at(layers(code).type).speaks;
      expect([calm.speaks.never, calm.speaks.reachesFor], code).toEqual([never, reachesFor]); // people.md 2: the places come from the type
      for (const strained of FNS.map((fn) => withStrain(code, fn))) {
        const pull = layers(strained).strained!;
        expect([manner(strained, 'table'), manner(strained, 'hall', 8)], strained).toMatchObject([{ fn: pull, pull }, { fn: spent[0], pull }]); // people.md 17
      }
    }
  });
});

describe('Bearing', () => {
  type Pose = Bearing['pose'];
  /** What was read last: its charge, on whom, and how it landed. 'fear' and 'loved' are scenes of their own. */
  type Last = 'good' | 'bad' | 'fear' | 'loved' | Parameters<typeof charge>[0];
  interface Moment { code?: Code; load?: Int; rung?: 2 | 3 | 4; injury?: 'open' | 'mended'; last?: Last; dead?: Int; breath?: Int; patience?: Int; stranger?: true }

  function bearing(venue: Venue, m: Moment): Bearing {
    const talk = m.breath !== undefined || m.patience !== undefined || m.last === 'loved', dead = m.dead === undefined ? null : day(400) - m.dead * DAY;
    const s = stage({
      [BREDO]: {
        code: m.code ?? 'LSI-NHDC-L', inner: m.load ?? 0, near: m.stranger ? [] : [YOU], kin: { 'p:teske': 'sibling' }, silences: m.rung ? [{ fact: 'f:spears', rung: m.rung }] : [],
        card: { fear: goal('gets', MORL, 't:seat'), caresFor: m.last === 'loved' ? [MORL] : [] },
        stance: { injuries: m.injury ? [{ fact: 'f:shame', repairedBy: m.injury === 'mended' ? 'f:meal' : null }] : [] },
      },
      'p:teske': { dead }, [MORL]: {},
    }, talk ? { meeting: { venue, who: [YOU, BREDO, MORL], breath: m.breath ?? 3, patience: { [BREDO]: m.patience ?? 3, [MORL]: 3 } } } : {});
    const mourning = [charge('R-3 pressed', [BREDO]), charge('T-2 pressed', [BREDO])]; // people.md 4: a death near them
    if (dead !== null) fact(s, 'person.died', { at: dead, who: ['p:teske'], seenBy: [BREDO], charges: mourning, data: { of: 'illness' } });
    if (m.last) {
      // `landed` is all the State keeps of a reading. The step follows from people.md 2 and 18: L+ shown is own half for the lead of LSI, L- the other.
      const shown = { to: MORL, venue, before: [BREDO] }, SEAT = goal('gets', MORL, 't:seat');
      const [a, charges, step]: [Act, Charge[], -1 | 0 | 1] = m.last === 'good' ? [act('tell', shown), [charge('L+2 gave', [MORL])], 1]
        : m.last === 'bad' ? [act('tell', shown), [charge('L-2 pressed', [MORL])], -1]
        : m.last === 'fear' ? [act('promise', { ...shown, give: [SEAT] }), [charge('L+1 gave', [MORL]), charge('R+1 gave', [MORL])], 0]
        : m.last === 'loved' ? [act('judge', { ...shown, want: [goal('loses', MORL, 's:grain')] }), [charge('S-2 pressed', [MORL], { harm: true })], 0]
        : [act('ask', { to: BREDO, venue }), [charge(m.last, [BREDO])], 0];
      s.slices.mind.landed[BREDO] = { fact: happen(s, a, { charges }).id, step };
    }
    return mind().api.bearing(BREDO, venue, s);
  }

  /** In the hall `temper()` may make these three `still` (people.md 17), so there both are right. */
  const HARD: Pose[] = ['jaw-set', 'still'], FEAR: Pose[] = ['nodding-fast', 'still'];
  /** In the order of people.md 17. Every moment also holds things that stand further down the list, so only the first match is right. Then the hall, then the table and the road. */
  const LIST: [what: string, Moment, hall: Pose[], close: Pose][] = [
    ['one breath of patience', { patience: 1, load: 10, dead: 3, injury: 'open', last: 'good', rung: 3 }, ['looking-at-door'], 'looking-at-door'],
    ['one breath of patience for a stranger', { patience: 1, breath: 2, stranger: true, last: 'bad' }, ['looking-at-door'], 'looking-at-door'],
    // UNCLEAR: which number the second breath has is not written; here 2, as on the stage.
    ['the talk turns', { breath: 2, stranger: true, load: 10, injury: 'open', last: 'good', rung: 3 }, HARD, 'moved-closer'],
    ['the talk turns after a worse reading', { breath: 2, stranger: true, load: 7, last: 'bad', rung: 3 }, HARD, 'turned-away'],
    ['load 10', { load: 10, injury: 'open', last: 'good', rung: 3 }, HARD, 'face-in-hands'],
    ['a death near them three days ago', { dead: 3, load: 7, injury: 'open', last: 'good', rung: 3 }, HARD, 'face-in-hands'],
    ['load 7', { load: 7, injury: 'open', last: 'good', rung: 3 }, HARD, 'slumped'],
    ['load 9', { load: 9, injury: 'open', last: 'bad' }, HARD, 'slumped'],
    ['an open injury from you', { injury: 'open', last: 'good', rung: 3 }, HARD, 'turned-away'],
    ['C up close and a good last reading', { code: 'LSI-NCDH-L', last: 'good', rung: 3 }, ['looking-down'], 'laughing'],
    ['C in the hall and a good last reading', { code: 'LSI-CNDH-L', last: 'good', rung: 3 }, ['amused'], 'moved-closer'],
    ['any other good last reading', { last: 'good', rung: 3 }, ['looking-down'], 'moved-closer'],
    // The letters D and C hear neither L nor R at size 1 (people.md 3), so nothing but the life part is left.
    ['what they fear comes nearer', { code: 'LSI-DCNH', last: 'fear', rung: 3 }, FEAR, 'nodding-fast'],
    ['somebody they care for is hurt beside them', { last: 'loved', rung: 3 }, ['looking-at', 'still'], 'looking-at'],
    ['a worse last reading', { last: 'bad', rung: 3 }, HARD, 'jaw-set'],
    ['pressure on the lead of SEE', { code: 'SEE-CDHN', last: 'F+1 pressed', rung: 3 }, HARD, 'jaw-set'],
    ['pressure on the lead of LSI', { last: 'L+1 pressed', rung: 3 }, HARD, 'jaw-set'],
    ['pressure on the lead of EIE', { code: 'EIE-HNCD', last: 'E+1 pressed', rung: 3 }, HARD, 'jaw-set'],
    ['the brake of SEE is touched', { code: 'SEE-CDHN', last: 'L+1 gave', rung: 3 }, ['eyes-shut'], 'eyes-shut'],
    ['the brake of LII is touched', { code: 'LII-NHDC', last: 'F+1 gave', rung: 3 }, ['eyes-shut'], 'eyes-shut'],
    ['the eye of SEI is asked', { code: 'SEI-HNCD', last: 'F+1 asked', rung: 3 }, ['eyes-shut'], 'eyes-shut'],
    ['the eye of EIE is asked', { code: 'EIE-CNHD', last: 'R+1 asked', rung: 3 }, ['eyes-shut'], 'eyes-shut'],
    ['the tool of LSI is pressed', { last: 'S+1 pressed', rung: 3 }, ['leaning-in'], 'leaning-in'],
    ['the tool of EIE is pressed', { code: 'EIE-CNHD', last: 'I+1 pressed', rung: 4 }, ['leaning-in'], 'leaning-in'],
    ['a silence at rung 3', { rung: 3 }, ['looking-down'], 'looking-down'],
    ['a silence at rung 4', { rung: 4, injury: 'mended', dead: 10 }, ['looking-down'], 'looking-down'],
    // UNCLEAR: "else `still`, or `hands-busy` at the table and on the road" is read as: always the second one there.
    ['a silence at rung 2', { rung: 2, patience: 2 }, ['still'], 'hands-busy'],
    ['nothing', {}, ['still'], 'hands-busy'],
    ['the second breath with somebody who was near before', { breath: 2 }, ['still'], 'hands-busy'], // people.md 3: a talk turns only "between others"
  ];

  for (const [what, m, hall, close] of LIST) proof(`shows ${close} at a table and on the road, and ${hall.join(' or ')} in the hall: ${what}`, () => {
    expect(hall).toContain(bearing('hall', m).pose);
    expect(['table', 'road'].map((v) => bearing(v as Venue, m).pose)).toEqual([close, close]);
  });

  proof('looks at the door only when patience ends, and shows nothing private in the hall', () => {
    const PRIVATE: Pose[] = ['slumped', 'laughing', 'face-in-hands', 'turned-away', 'moved-closer', 'hands-busy']; // the contracts, Bearing: the last six
    for (const code of sample(64)) for (const [what, m] of LIST) {
      const { pose } = bearing('hall', { ...m, code });
      expect(PRIVATE, `${code}, ${what}`).not.toContain(pose);
      expect(pose === 'looking-at-door', `${code}, ${what}`).toBe(m.patience === 1);
    }
  }, 60_000);

  proof('shows fear, a loved one and a set jaw in the hall on some people, and hides them on others at most as still', () => {
    // UNCLEAR: whose face hides it stands only in the study's temper(). Here it is enough that not everybody's does.
    for (const [last, pose, letters] of [['fear', 'nodding-fast', 'DCNH'], ['loved', 'looking-at', 'CDHN'], [undefined, 'jaw-set', 'NHDC']] as const) {
      const all = TYPES.map((t) => bearing('hall', { code: `${t}-${letters}`, ...(last ? { last } : { injury: 'open' }) }));
      expect([...new Set(all.map((b) => b.pose))].filter((p) => p !== 'still')).toEqual([pose]);
      if (last === 'loved') expect(all.filter((b) => b.pose === pose).every((b) => b.at === MORL)).toBe(true); // people.md 17: "is somebody present"
    }
  });

  proof('looks tired only when the letter in use shows the load, and has the hands of the strained function', () => {
    const DUE: Record<Letter, string> = { D: '00001112223', C: '00001112223', H: '00000112223', N: '00000000223' }; // people.md 17: loads 0 to 10
    // UNCLEAR: from load 7 no letter is in use, and people.md 17 draws with the first then. "N from 8" sounds as if the second still held. So load 7 is left out at the table.
    const but7 = (x: string): string => x.slice(0, 7) + x.slice(8);
    for (const code of ['SEE-DHCN-T', 'LSI-CNHD', 'EII-NDCH-P', 'ILE-HCND']) {
      const { letters: [first, second], strained } = layers(code), tired = (venue: Venue): string => upTo(11).map((load) => bearing(venue, { code, load }).tired).join('');
      expect([tired('hall'), but7(tired('table'))], code).toEqual([DUE[first], but7(DUE[second])]);
      expect(bearing('hall', { code }).hands).toBe(strained && `gesture.${strained}`); // people.md 17
    }
  });

  proof('holds itself, if at all, by the first letter in the hall and with strangers, and by the second up close', () => {
    // The contracts, Bearing.habit: the first four in the hall, the last four near to somebody, or none. look-sound-words.md 6 has them by letter.
    const HABIT = { D: ['square', 'good-seat'], C: ['sideways', 'feet-up'], N: ['upright', 'sleeves-up'], H: ['set-back', 'cup-in-hands'] } as const;
    for (const code of sample(24)) {
      const { letters: [first, second] } = layers(code), at = [bearing('hall', { code }), bearing('table', { code, stranger: true }), bearing('table', { code })].map((b) => b.habit);
      expect(at.map((x, i) => x === undefined || x === [HABIT[first][0], HABIT[first][0], HABIT[second][1]][i]), `${code}: ${at}`).toEqual([true, true, true]);
    }
  });
});

/** News reaches somebody the way the kernel brings it, and Mind writes down what follows. A system may have no `news` (the contracts, System). */
function news(s: State, who: PersonId, f: Fact, m: Mind = mind()): void {
  s.slices.mind = m.system.news?.(who, m.kit.ask.court.knows(who, f.id, s)!, ctx(s, m)).mine ?? s.slices.mind;
}

describe('Cases decided once', () => {
  proof('A deed of nobody moves load and mood, and leaves the stance about the leader as it was', () => {
    const DEEDS = [ // people.md 4, last list
      ['fire', BREDO, null, [charge('F+3 asked', [BREDO], { act: 'crisis' })]], ['store.short', BREDO, { sacks: 0 }, [charge('S-3 pressed', [BREDO])]],
      ['person.died', 'p:teske', { of: 'illness' }, [charge('R-3 pressed', [BREDO]), charge('T-2 pressed', [BREDO])]],
      ['enemy-in-sight', BREDO, { of: null, men: 300 }, [charge('F-3 pressed', [BREDO])]],
    ] as const;
    for (const type of TYPES) for (const [kind, whom, data, charges] of DEEDS) {
      const s = stage({ [BREDO]: { code: `${type}-NHDC`, inner: 3, kin: { 'p:teske': 'sibling' }, stance: { sentence: 'bad', far: { L: 2 }, injuries: ['f:shame'] } } }), was = stanceOf(s, BREDO);
      const f = fact(s, kind as 'fire', { who: [whom], seenBy: [BREDO], charges: [...charges], data: data as null }), r = read(s, BREDO, f);
      expect([r.as, r.stance], `${type} ${kind}`).toEqual(['nothing', was]); // people.md 19
      // UNCLEAR: whether what moves nothing in somebody, such as hunger pressed on the lead, still sets their mood.
      if (r.step !== 0 || r.inner.load !== 3) expect(charges.map((c) => c.fn), `${type} ${kind}`).toContain(r.inner.mood);
      if (type === 'LII' && kind === 'enemy-in-sight') expect(r.inner.load).toBe(6); // people.md 2 and 5: the brake pressed at size 3 costs 4, and one deed at most 3
    }
  });

  proof('Hearsay and facts without an act are read at the distance of the hall, however near you are', () => {
    const texts = ['E+2 gave', 'F+2 gave', 'L-2 pressed', 'R+2 gave', 'I+2 gave', 'S-2 gave'] as const;
    const reads = (code: Code, close: boolean, how: 'seen' | 'heard' | 'waited', text: typeof texts[number] = 'E+2 gave'): Reading => {
      const s = stage({ [BREDO]: { code, near: close ? [YOU] : [], inner: 3 } });
      if (how === 'waited') {
        const demand = fact(s, 'asked', { by: BREDO, who: [YOU] }).id, data: FactData['unattended'] = { demand, waited: 3 * DAY, sent: null, word: null, toldWhy: null };
        return read(s, BREDO, fact(s, 'unattended', { by: YOU, who: [BREDO], charges: [charge('T+2 asked', [BREDO], { harm: true, act: 'kept_waiting' })], data }));
      }
      const f = happen(s, act('tell', { to: MORL, venue: 'table', before: how === 'seen' ? [BREDO] : [] }), { charges: [charge(text, [MORL])] });
      if (how === 'heard') hear(s, BREDO, f, { from: MORL });
      return read(s, BREDO, f);
    };
    const nearer = (code: Code, how: 'seen' | 'heard' | 'waited'): boolean => texts.some((t) => differ(reads(code, true, how, t), reads(code, false, how, t)));
    expect(sample(64).filter((code) => nearer(code, 'heard') || nearer(code, 'waited'))).toEqual([]); // people.md 19
    expect(share(sample(64), (code) => nearer(code, 'seen'))).toBeGreaterThanOrEqual(25); // what they see themselves is read by nearness (people.md 3)
  }, 30_000);

  proof('Hearsay is read from what they heard, never from the truth', () => {
    const left = (truth: 'silence' | 'reason', told: 'silence' | 'reason') => {
      const s = stage({ [BREDO]: { code: 'LSI-NHDC', inner: 3 } });
      const demand = fact(s, 'asked', { by: BREDO, who: [YOU] }).id, letter = happen(s, act('tell', { to: BREDO, venue: 'letter' }), { charges: [] }).id;
      const data = (x: 'silence' | 'reason', word = x === 'reason' ? letter : null): FactData['unattended'] => ({ demand, waited: 3 * DAY, sent: null, word, toldWhy: word });
      const f = fact(s, 'unattended', { by: YOU, who: [BREDO], seenBy: [], charges: [charge('T+2 asked', [BREDO], { act: 'kept_waiting' })], data: data(truth) });
      hear(s, BREDO, f, { from: MORL, as: data(told) });
      news(s, BREDO, f);
      return { stance: stanceOf(s, BREDO), inner: s.slices.mind.inner[BREDO], landed: s.slices.mind.landed[BREDO] };
    };
    expect(left('silence', 'reason')).toEqual(left('reason', 'reason')); // people.md 19
    expect(left('reason', 'silence')).toEqual(left('silence', 'silence'));
    expect(left('silence', 'silence').stance.sentence).not.toEqual(left('silence', 'reason').stance.sentence); // people.md 5: -2 without a word, 0 with a reason
  });

  proof('Several acts in one breath add 3 load at most together', () => {
    const s = stage({ [BREDO]: { code: 'LII-NHDC', inner: 2 } });
    const push = (): Fact => happen(s, act('tell', { to: BREDO }), { charges: [charge('F-2 pressed', [BREDO])] });
    for (const f of [push(), push(), push()]) news(s, BREDO, f);
    expect(s.slices.mind.inner[BREDO]!.load).toBe(5); // people.md 19. The brake pressed costs 3 each time (people.md 2)
    s.slices.time.now += DAY;
    news(s, BREDO, push());
    expect(s.slices.mind.inner[BREDO]!.load).toBeGreaterThan(5);
  });

  proof('An act done on orders counts in full against the doer, and by half against you, but only where the order is known', () => {
    const FEAR = goal('gets', MORL, 't:seat');
    // Rule on the lead of LSI moves nothing, given or pressed (people.md 2), so only the life part counts: -2 for what they fear, and half of it for you (people.md 5 and 19).
    for (const [how, seen] of [['L-1 pressed', -1], ['L+1 gave', 1]] as const) for (const known of [true, false]) {
      const s = stage({ [BREDO]: { code: 'LSI-NHDC', card: { fear: FEAR } } }), was = stanceOf(s, BREDO);
      const order = happen(s, act('order', { to: MORL, say: sentence('promise') }), { charges: [], seenBy: [YOU, MORL, ...(known ? [BREDO] : [])] });
      const deed = happen(s, act('promise', { by: MORL, to: BREDO, give: [FEAR], cause: [order.id] }), { charges: [charge(how, [BREDO])] });
      news(s, BREDO, deed);
      // For you -1 is about the same as expected, and then "only the picture moves".
      expect(stanceOf(s, BREDO), `${how}, ${known}`).toEqual({ ...was, picture: { ...was.picture, far: { ...was.picture.far, L: known ? seen : 0 } } });
      expect(stanceOf(s, BREDO, MORL).injuries.map((i) => i.fact), `${how}: -2 is worse, on them and alone, and that leaves an injury, unless it was only given`).toEqual(how === 'L-1 pressed' ? [deed.id] : []); // people.md 5, 4
    }
  });

  proof('The dead keep their stances, while the living forget a little at midwinter', () => {
    const holds: Somebody = { code: 'EIE-CNHD', seat: 2, stance: { sentence: 'bad', far: { F: 3, L: -2 }, injuries: ['f:shame'] } };
    const s = stage({ [MORL]: { ...holds, seat: 1 }, [BREDO]: holds }, { now: 0 }), was = copy(s).slices.mind.stances[MORL];
    s.slices.court.people[MORL]!.dead = 0;
    s.slices.mind = mind().system.hear(fact(s, 'person.died', { who: [MORL], seenBy: [BREDO, YOU], data: { of: 'illness' } }), ctx(s)).mine;
    live(s, 700); // past two midwinters, so that one whole year lies between them
    expect(s.slices.mind.stances[MORL]).toEqual(was); // people.md 19
    const { F, L } = stanceOf(s, BREDO).picture.far;
    // people.md 5: "At midwinter a function nobody saw all year loses one step." UNCLEAR: whether the 315 days before the first midwinter are a year.
    expect([[2, -1], [1, 0]], `F ${F} and L ${L}, from 3 and -2, which nobody saw for two years`).toContainEqual([F, L]);
  }, 60_000);
});

describe('The mild person', () => {
  const its: Kit = kit({}, () => own.api);
  let own: Mind;
  const mild = (): Mind => (own ??= { ...part('mind', ['mind'])(its), kit: its });
  const deed = (code: Code, one: Charge): Reading => {
    const s = stage({ [BREDO]: { code, inner: 4 } });
    return read(s, BREDO, happen(s, act('tell', { to: MORL, before: [BREDO] }), { charges: [one] }, mild()), mild());
  };

  proof('is the same whatever the code, moved by nothing and tired by nothing', () => {
    for (const fn of FNS) for (const c of [charge(`${fn}+2 gave`, [BREDO]), charge(`${fn}-3 pressed`, [BREDO], { harm: true }), charge(`${fn}+2 gave`, [MORL])]) {
      const plain = deed(PLAIN, c);
      expect([plain.step, plain.inner.load], fn).toEqual([0, 4]); // people.md 19: step and load 0
      for (const code of ['SEE-CDHN-L', 'LII-DNCH', 'EIE-HCND-F']) expect(deed(code, c), code).toEqual(plain); // PLAN.md 3.5: "everybody is the same mild person"
    }
  });

  waits('has ear 2: a bystander notices size 2 and not size 1', () => {
    // people.md 3: a bystander notices loudness 4. people.md 5: the picture moves by one step, by two for size 3.
    const moved = (fn: Fn): Int[] => ([1, 2, 3] as const).map((n) => deed(PLAIN, charge(`${fn}+${n} gave`, [MORL])).stance.picture.far[fn]);
    expect(FNS.map(moved)).toEqual(FNS.map(() => [0, 1, 2]));
  });

  waits('takes to everybody alike, fits every post and weighs every tie plainly', () => {
    const codes = sample(16), ids = codes.map((_, i): PersonId => `p:n${i}`), s = stage(Object.fromEntries(ids.map((id, i) => [id, { code: codes[i]! }])));
    s.slices.mind.stances['p:n1'] = [{ ...stanceOf(s, 'p:n1'), injuries: [{ fact: fact(s, 'said', { by: YOU, data: { claims: null } }).id, repairedBy: null }] }];
    const taxes = upTo(2).map(() => fact(s, 'tenth.paid', { data: { to: 'w:you', sacks: 9, due: 6 } }).id);
    const tie = (kind: TieKind, firm: 1 | 2): Tie => ({ kind, to: 'w:you', carrier: YOU, firm, rests: [taxes[0]!], ending: null });
    for (const [i, id] of ids.entries()) {
      for (const to of ids) expect(mild().api.contact(id, to, s)).toBe(0); // people.md 19
      for (const kind of POSTS) expect(mild().api.fit(s.slices.court.people[id]!, kind).loadPerSeason).toBe(0);
      const hold = (ties: Tie[], burdens: Int) => mild().api.hold(id, 'w:you', ties, taxes.slice(0, burdens), [], [], s), hurt = i === 1 ? 2 : 0;
      // people.md 12: a firm tie 2, a thin one 1, a burden takes 1 and an open injury 2
      for (const kind of ['force', 'need', 'word', 'office', 'name'] as const) expect([hold([tie(kind, 2)], 0).margin, hold([tie(kind, 1)], 0).margin]).toEqual([2 - hurt, 1 - hurt]);
      expect(hold([tie('force', 2), tie('word', 1)], 2)).toMatchObject({ who: id, to: 'w:you', margin: 1 - hurt, after: 0 });
    }
  });

  waits('counts every reason once', () => {
    const WANT = goal('gets', BREDO, 'b:riders');
    const does = (stance: Somebody['stance'] & object, give: Goal[], code: Code, roll: Int): Decision => {
      const s = stage({ [BREDO]: { code, card: { want: WANT, rolls: { pro: roll, con: roll, silence: 5 } }, stance } }, { bands: { 'b:riders': { captain: MORL } } });
      const order = act('order', { to: BREDO, give, say: sentence('count', { about: TOWN }) }); // something they can do without any men
      read(s, BREDO, happen(s, order, {}, mild()), mild());
      return mild().api.decide(BREDO, order, s);
    };
    for (const code of ['SEE-CDHN-F', 'LSI-NHDC-L', 'LIE-DCHN-P']) for (const roll of [0, 50, 99]) {
      expect(does({}, [WANT], code, roll).does).toBe('own-way'); // people.md 6: 1
      expect(does({ sentence: 'good' }, [WANT], code, roll).does).toBe('as-you-would'); // 2
      const no = does({ sentence: 'bad', injuries: ['f:shame'] }, [], code, roll);
      expect([no.does, ...no.because.map((r) => r.weight)]).toEqual(['refuses', -1, -1]); // -2 with courage 3
    }
  });

  waits('keeps bad news on rung 2 out of fear, and is dealt a code like anybody', () => {
    const m = mild(), s = stage({ [BREDO]: { post: ['steward', 'governor'], home: HOUSE }, [MORL]: {} }, { places: { [TOWN]: { holder: BREDO } } });
    const bad = [
      ['store.short', { sacks: 0 }, [charge('S-3 pressed', [BREDO])]], ['order.bent', { aim: 'feed' }, []], ['stock.drawn', { from: TOWN, stock: 'grain', n: 900, to: null }, []],
      ['raid.done', { of: null, took: { grain: 300 } }, [charge('P-2 pressed', [BREDO], { harm: true })]], ['fire', null, [charge('F+3 asked', [BREDO], { act: 'crisis' })]],
    ] as const; // people.md 4, last list
    for (const [kind, data, charges] of bad) {
      const f = fact(s, kind as 'fire', { who: [BREDO], by: charges.length > 0 ? null : BREDO, charges: [...charges], data: data as null });
      s.slices.mind = m.system.hear(f, ctx(s, m)).mine;
      news(s, BREDO, f, m);
    }
    // UNCLEAR: which facts are unwelcome is not written. Among these five at least one should be, for whoever holds the town and its stores.
    const kept = s.slices.mind.silences[BREDO] ?? [];
    expect(kept, 'nothing is ever kept back').not.toEqual([]);
    for (const x of kept) expect(x).toMatchObject({ rung: 2, because: 'fear', about: YOU }); // people.md 19
    expect(() => [m.api.drawCode(BREDO, 'town', dice()), ...m.api.drawCircle(dice(), 10, upTo(10).map(() => 'town'))].map(layers)).not.toThrow();
  });
});

describe('Whatever Mind returns', () => {
  /** One of nearly everything it can be asked, on a stage where much has happened. */
  function everything(): unknown[] {
    const { api } = mind(), s = stage({
      'p:radda': { code: 'SEE-CDHN', post: 'side_captain', seat: 1, near: [YOU], stance: { sentence: 'bad', injuries: ['f:shame'] }, card: { caresFor: [MORL], fear: goal('is-shamed', MORL) }, silences: [{ fact: 'f:spears', rung: 3 }] },
      [BREDO]: { code: 'LSI-NHDC-L', post: 'quartermaster', seat: 2, home: HOUSE, stance: { sentence: 'good', owes: [{ fact: 'f:meal', size: 2 }] }, silences: [{ fact: 'f:short' }] },
      'p:oshenne': { code: 'EIE-CNHD', post: 'priest', seat: 3, inner: 8 }, 'p:corrow': { code: 'SEI-HNCD', post: 'doorkeeper', courage: 1, inner: 5 }, [MORL]: { code: 'SLE-DHCN-F' },
    }, { now: 0, bands: { 'b:riders': { captain: MORL } }, places: { 'l:ford': {} }, powers: { 'w:hill': {} } });
    const out: unknown[] = [live(s, 100)], who = people(s).map((p) => p.id), all: Verb[] = [
      'go', 'wait', 'see', 'ask', 'tell', 'show', 'order', 'offer', 'promise', 'swear', 'threaten', 'refuse', 'appoint', 'dismiss', 'seat', 'judge', 'share', 'name', 'call', 'yield', 'stand', 'ride', 'send-rider', 'loose', 'shout', 'break-off',
    ];
    const ABOUT: Partial<Record<Verb, Act['about']>> = { ask: 'l:ford', tell: 'l:ford', show: 'b:riders', refuse: 'l:ford', appoint: 'j:judge@l:town', dismiss: 'j:side_captain@l:town', seat: 'j:seat-5', name: 'l:ford' };
    const say = sentence('hold', { about: 'l:ford', doNot: { aim: 'cross', about: null }, left: ['at', 'by', 'means', 'ifThen', 'tellMe', 'why'] });
    for (const verb of all) for (const venue of ['hall', 'table'] as const) {
      const to: PersonId = who[(all.indexOf(verb) + (venue === 'hall' ? 0 : 1)) % who.length]!, before = venue === 'hall' ? who.filter((p) => p !== to) : [];
      const a = act(verb, { to, venue, before, about: ABOUT[verb] ?? null, want: verb === 'judge' && venue === 'hall' ? [goal('loses', to, 'b:riders')] : [], ...(['order', 'send-rider'].includes(verb) ? { say } : {}), give: ['offer', 'promise', 'swear', 'share'].includes(verb) ? [goal('gets', to, 's:grain', { n: 40 })] : [] });
      const f = happen(s, a);
      out.push(f.charges, ...Object.values(readAll(s, f)));
      if (['ask', 'order', 'offer'].includes(verb)) { const d = api.decide(to, a, s); out.push(d, a.say && api.fill(to, a.say, s, d)); }
      s.slices.time.now += 45 * 60;
    }
    const tie: Tie = { kind: 'word', to: 'w:you', carrier: YOU, firm: 2, rests: ['f:meal'], ending: null };
    for (const p of who) {
      const person = s.slices.court.people[p]!;
      out.push(api.own(p, s, [act('see', { by: p, to: YOU }), act('tell', { by: p, to: MORL })]), api.hold(p, 'w:you', [tie], ['f:short'], ['w:hill'], [], s), api.when(p, s.slices.time.now + 20 * DAY, s));
      out.push(api.wake(p, { fact: 'f:short', as: { claims: null }, from: null, at: s.slices.time.now, how: 'told' }, [], s), api.makeCard(person, s, dice()), POSTS.map((k) => api.fit(person, k)));
      for (const venue of ['hall', 'table', 'road', 'letter'] as const) out.push(api.manner(p, venue, s), api.bearing(p, venue, s));
      out.push(who.filter((q) => q !== p).map((q) => [api.contact(p, q, s), api.pace(p, q, s)]));
    }
    out.push(api.room(who, s), api.drawCircle(dice(), 7, upTo(7).map(() => 'town')), api.nearestCode(who.map((p) => stanceOf(s, p).picture)));
    return [...out, s.slices.mind];
  }
  const inside = (x: unknown): unknown[] => [x, ...(x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => [k, ...inside(v)]) : [])];
  let kept: unknown[] | undefined;
  const parts = (): unknown[] => (kept ??= inside(everything()));

  proof('is made of keys and ids, never of prose, and of whole numbers', () => {
    expect([...new Set(parts().filter((x) => typeof x === 'string' && !/^[\w:.|/@$+-]*$/.test(x)))]).toEqual([]); // the contracts, LineKey: "Rules never contain a sentence"
    expect(parts().filter((x) => typeof x === 'number' && !Number.isInteger(x))).toEqual([]); // people.md 19: every division rounds towards 0
  }, 60_000);

  proof('gives one to three reasons, the heaviest first, each with a line from a family that Voice knows', () => {
    const why = parts().flatMap((x) => (x && typeof x === 'object' && 'because' in x && Array.isArray(x.because) ? [x.because as Reason[]] : []));
    expect(why.length).toBeGreaterThan(100);
    expect(why.filter((b) => b.length < 1 || b.length > 3 || b.some((r, i) => i > 0 && Math.abs(r.weight) > Math.abs(b[i - 1]!.weight)))).toEqual([]); // people.md 17
    // people.md 17: a row has "rule, function, place, number, fact", and `because` holds rows, so <Fn> is the reason's own `fn`.
    // UNCLEAR: what stands in the place of <Fn><place> when a reason has no function, so there any word will do.
    const family = (r: Reason): RegExp => new RegExp([
      r.fn ? `^because\\.${r.kind}\\.${r.fn}[1-8]$` : `^because\\.${r.kind}(\\.\\w+)?$`, '^answer\\.[a-z-]+\\.[a-z-]+$', `^sentence\\.${r.fn ?? '[FSERITPL]'}[1-8]\\.(good|bad)$`,
      '^quiet\\.[a-z]+\\.[FSERITPL]$', '^(done|bent)\\.[a-z-]+$', '^room\\.(heat|closure|hearing)\\.(high|low)$',
    ].join('|'));
    expect([...new Set(why.flat().filter((r) => !family(r).test(r.line)).map((r) => `${r.kind} ${r.fn} ${r.line}`))]).toEqual([]); // people.md 17
  }, 60_000);
});
