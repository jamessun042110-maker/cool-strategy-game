/**
 * How a deed lands: which layer of a code answers, how loud, what it does to somebody, what they make of it and what stays.
 * Numbers in brackets are sections of docs/plan/people.md. The deeds carry charges written here as (4) writes them, so nothing hangs on `charge()`,
 * except in the last two tests, in which people answer.
 */
import { describe, expect } from 'vitest';
import type { Act, Aim, Charge, Code, Decision, Fact, FactId, Fn, Int, Letter, PersonId, Reading, SociType, State, Venue, Verb } from '@holds/contracts';
import {
  act, answer, answersDiffer, charge, day, DAY, dice, differ, exchange, fact, FNS, GAPS, goal, happen, hear, HOUSE, LETTERS, live, mind, ORDERS, proof,
  read, RESTED, sample, sentence, share, stage, stanceOf, trace, TYPES, withStrain, withType, YOU,
} from './stage.ts';
import type { Somebody, World } from './stage.ts';

const WHO: PersonId = 'p:reader', OTHER: PersonId = 'p:other', CROWD: PersonId[] = ['p:one', 'p:two', 'p:three'];
const WANT = goal('gets', WHO, 's:grain', { n: 20 }), SETTLES = goal('gets', WHO, 's:silver', { n: 5 }), STAY = goal('stays', WHO), WHY = goal('gets', YOU, 's:grain', { n: 10 });
const BAD: readonly Reading['as'][] = ['insult', 'wrong', 'ownership', 'warning'];
type Written = Parameters<typeof charge>[0];
type Marks = NonNullable<Parameters<typeof charge>[2]>;
type Mode = Charge['mode'];
type Half = '+' | '-';
const MODES: readonly Mode[] = ['gave', 'asked', 'pressed'], SIZES = [1, 2, 3] as const, HALVES: readonly Half[] = ['+', '-'];
const written = (fn: Fn, half: Half, size: Int, mode: Mode): Written => `${fn}${half}${size} ${mode}` as Written;

/** (3): the functions a letter hears best, which adds 2 to the ear, and the one it borrows, which adds 1. */
const MAIN: Record<Letter, string> = { C: 'EI', H: 'RT', N: 'SL', D: 'FP' }, BORROWS: Record<Letter, string> = { C: 'F', H: 'S', N: 'R', D: 'E' };
const adds = (letter: Letter, fn: Fn): Int => (MAIN[letter].includes(fn) ? 2 : BORROWS[letter].includes(fn) ? 1 : 0);
const listener = (fn: Fn): Letter => LETTERS.find((l) => MAIN[l].includes(fn))!;
const coded = (type: SociType, first: Letter, second?: Letter): Code => `${type}-${ORDERS.find((o) => o[0] === first && (!second || o[1] === second))}`;
/** With that letter in the place that answers: the first, or among people who are near the second. */
const answering = (type: SociType, letter: Letter, near: boolean): Code => (near ? coded(type, letter === 'D' ? 'C' : 'D', letter) : coded(type, letter));

interface More { world?: World; before?: (s: State) => void; a?: Act }
/**
 * You do something, and the reader stands by unless a charge is on them. Without `a` there is no act in the hall (19) and an idle word elsewhere.
 * In this file the reader always has a seat, because further out people read the loudest charge only (13).
 */
function deed(who: Somebody, charges: Charge[], venue: Venue = 'hall', { world, before, a }: More = {}): { r: Reading; f: Fact; s: State } {
  const s = stage({ [WHO]: { code: 'LSI-NHDC', seat: 1, ...who }, [OTHER]: {} }, world), on = charges.some((c) => c.on.includes(WHO));
  before?.(s);
  const f = venue === 'hall' && !a
    ? fact(s, 'said', { by: YOU, who: [on ? WHO : OTHER], seenBy: [YOU, WHO, OTHER], charges, data: { claims: null } })
    : happen(s, a ?? act('tell', { to: on ? WHO : OTHER, before: on ? [] : [WHO], venue }), { charges });
  return { r: read(s, WHO, f), f, s };
}
const START = 3;
/** Step, and what is added to the load. Readers begin at 3, so that they can be both relieved and burdened. */
function landed({ inner, ...who }: Somebody, charges: Charge[], venue: Venue = 'hall', load: Int = START): [Int, Int] {
  const { r } = deed({ ...who, inner: { load, ...(typeof inner === 'object' ? inner : {}) } }, charges, venue);
  return [r.step, r.inner.load - load];
}
/** Which functions the reader has noticed, seen in the two pictures. */
function noticed(who: Somebody, charges: Charge[], venue: Venue, more?: More): { far: Fn[]; near: Fn[] } {
  const { far, near } = deed(who, charges, venue, more).r.stance.picture;
  return { far: FNS.filter((fn) => far[fn] !== 0), near: FNS.filter((fn) => near[fn] !== 0) };
}

// ------------------------------------------------------------------ the landing table (2)

type Cell = [step: Int, load: Int];
type Place = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
const PLACES: readonly Place[] = [1, 2, 3, 4, 5, 6, 7, 8];
/** Step and load, in the half the type has there (`own`) or the other. No reading adds more than 3 (5). */
function table(place: Place, mode: Mode | 'shown', size: Int, own: boolean, near: boolean): Cell {
  const more = size - 2; // For places 3, 7 and 8: a small demand is lighter by 1, a large one heavier by 1.
  const rows: Record<Place, Record<Mode | 'shown', Cell>> = {
    1: { gave: [0, 0], asked: [0, -1], pressed: [0, 0], shown: [own ? 1 : -1, 0] },
    2: { gave: [0, 0], asked: [own ? 1 : 0, 0], pressed: [0, 1], shown: [own ? 1 : 0, 0] },
    3: { gave: [0, 0], asked: [0, 1 + more], pressed: [0, 2 + more], shown: [0, 0] },
    4: { gave: near ? [0, -1] : [1, 0], asked: [0, 2], pressed: [1, 1], shown: [0, 0] },
    5: { gave: [0, 0], asked: near ? [1, 0] : [0, 1], pressed: [-1, 1], shown: [near ? -1 : 0, 0] },
    // UNCLEAR: "own half" stands behind the whole entry of place 6; here the other half gives neither a step nor relief.
    6: { gave: own ? [1, -size] : [0, 0], asked: [0, 1], pressed: [1, 0], shown: own ? [1, -1] : [0, 0] },
    7: { gave: [0, 1], asked: [-1, 2 + more], pressed: [-1, 3 + more], shown: [-1, 1] },
    8: { gave: [1, size === 3 ? -2 : -1], asked: [0, 2 + more], pressed: [-1, 3 + more], shown: [0, 1] },
  };
  const [step, load] = rows[place][mode];
  return [step, Math.min(3, load)];
}
/**
 * UNCLEAR: "`land()` knows this and more exceptions" (2), and no plan lists them. In these cells of the table another landing is let through as well,
 * but what is given at the starter must please in one half at least, and what is given at the brake must weigh where neither letter hears it.
 * The readers in this file stay clear of two more: at load 0 half of the codes hardly feel a blow at the brake, and C feels a push at L, and H one at F, E or P, by 1 more.
 */
function also(place: Place, mode: Mode | 'shown', size: Int, near: boolean): Cell | null {
  if (mode === 'pressed' && place === 4 && (near || size === 3)) return [-1, 3]; // What the table says of somebody who is not idle.
  if (mode === 'pressed' && size === 3 && (place === 5 || place === 6)) return place === 5 ? [-1, 2] : [0, 1];
  if (mode === 'gave' && place === 4 && !near) return [0, 0];
  return mode === 'gave' && place === 7 ? (size === 3 ? [-1, 2] : [0, 0]) : null;
}
/** The other landing only where it is what came. */
const either = (cell: Cell, other: Cell | null, got?: Cell): Cell => (`${other}` === `${got}` ? other! : cell);
/** One function in every mode and both halves, done to the reader and then only shown. At size 1 a bystander may not notice, so nothing is shown. */
const every = (size: Int, one: (mode: Mode | 'shown', half: Half, i: Int) => Cell): Cell[] =>
  [...MODES, ...(size > 1 ? ['shown' as const] : [])].flatMap((mode, m) => HALVES.map((half, h) => one(mode, half, 2 * m + h)));
const expected = (place: Place, its: Half, size: Int, near: boolean, got: Cell[]): Cell[] =>
  every(size, (mode, half, i) => {
    const cell = table(place, mode, size, half === its, near), neither = place === 4 && mode === 'gave' && `${got[i ^ 1]}` !== `${cell}`; // `i ^ 1`: the other half.
    return either(cell, neither ? null : also(place, mode, size, near), got[i]);
  });
const landings = (type: SociType, fn: Fn, size: Int, near: boolean) => every(size, (mode, half) => {
  const who: Somebody = { code: answering(type, listener(fn), near), near: near ? [YOU] : [] }, venue = near ? 'table' : 'hall';
  // Nothing only shown lifts load above 3, so whoever stands by begins at 2.
  return mode === 'shown' ? landed(who, [charge(written(fn, half, size, 'gave'))], venue, 2) : landed(who, [charge(written(fn, half, size, mode), [WHO])], venue);
});
type Places = Record<Place, { fn: Fn; half: Half }>;
const known = new Map<SociType, Places>();
/** Which function a type has in which place, and in which half: learned from how the eight land in the hall at size 2, because no plan prints that table. */
function places(type: SociType): Places {
  const its = known.get(type) ?? ({} as Places);
  if (!known.has(type)) for (const fn of FNS) {
    // The row it comes nearest to, so that one wrong cell fails the first test and not the whole file.
    const got = landings(type, fn, 2, false), off = (p: Place, half: Half): Int => expected(p, half, 2, false, got).filter((x, i) => `${x}` !== `${got[i]}`).length;
    const [place, half] = PLACES.flatMap((p) => HALVES.map((h) => [p, h] as const)).sort((a, b) => off(...a) - off(...b))[0]!;
    if (its[place]) throw new Error(`${fn} and ${its[place].fn} both land on ${type} as in row ${place}.`);
    its[place] = { fn, half };
  }
  known.set(type, its);
  return its;
}
/** A charge in that place of a type, in the half it has there. */
const at = (type: SociType, place: Place, size: Int, mode: Mode, on: PersonId[] = [WHO], marks: Marks = {}): Charge =>
  charge(written(places(type)[place].fn, places(type)[place].half, size, mode), on, marks);

describe('How it lands', () => {
  const lands = (type: SociType, size: Int, near: boolean): void => {
    for (const place of PLACES) {
      const { fn, half } = places(type)[place], got = landings(type, fn, size, near);
      expect(got, `${fn}, place ${place} of ${type}, size ${size}${near ? ', near' : ''}`).toEqual(expected(place, half, size, near, got));
    }
  };
  proof('Eight functions of every type land as in the eight rows of the table, each in one', () => {
    for (const type of TYPES) lands(type, 2, false);
    // (18) names these, and (7) says whose brake is F. LSI is pleased by L+ and S-, EIE by E-.
    expect(places('LSI')).toMatchObject({ 1: { fn: 'L', half: '+' }, 2: { fn: 'S', half: '-' } });
    expect(places('EIE')).toMatchObject({ 1: { fn: 'E', half: '-' }, 2: { fn: 'I' }, 8: { fn: 'R' } });
    expect(places('SEE')).toMatchObject({ 1: { fn: 'F' }, 7: { fn: 'L' } });
    expect([places('SEI')[8].fn, places('LII')[7].fn, places('EII')[7].fn]).toEqual(['F', 'F', 'F']);
  }, 60_000);

  proof('Size counts at mask, hunger, brake and eye, and nearness changes the starter and own ground', () => {
    for (const type of TYPES) for (const [size, near] of [[1, false], [3, false], [2, true]] as const) lands(type, size, near);
  }, 60_000);

  proof('What is given at the brake weighs 1 on everybody neither of whose first two letters hears it', () => {
    for (const type of TYPES) for (const size of [1, 2]) {
      const { fn } = places(type)[7], [first, second] = LETTERS.filter((l) => l !== listener(fn)) as [Letter, Letter];
      const got = HALVES.map((half) => landed({ code: coded(type, first, second) }, [charge(written(fn, half, size, 'gave'), [WHO])]));
      expect(got, `${fn}, the brake of ${type}, size ${size}`).toEqual(HALVES.map((half) => table(7, 'gave', size, half === '+', false)));
    }
  });

  proof('Speech reaches for lead and tool, never for the brake, and from load 7 for own ground', () => { // (17)
    for (const type of TYPES) {
      const its = places(type), manner = (inner: Int) => mind().api.manner(WHO, 'hall', stage({ [WHO]: { code: coded(type, 'D'), inner } })), { fn, speaks } = manner(0);
      expect([fn, [...speaks.reachesFor].sort(), speaks.never, manner(7).fn], type).toEqual([its[2].fn, [its[1].fn, its[2].fn].sort(), its[7].fn, its[5].fn]);
    }
  });

  proof('Harm neither pleases nor eases and costs 1 at least, a sacrifice neither offends nor weighs, and a will used on them never pleases', () => {
    const marked: [Marks, Mode[], (step: Int, load: Int) => Cell][] = [
      [{ harm: true }, ['asked', 'pressed'], (step, load) => [Math.min(0, step), Math.max(1, load)]],
      [{ good: true }, ['gave'], (step, load) => [Math.max(0, step), Math.min(0, load)]],
      [{ flat: true }, ['gave'], (step, load) => [Math.min(0, step), Math.max(0, load)]],
    ];
    for (const type of TYPES) for (const place of PLACES) for (const [marks, modes, changed] of marked) for (const mode of modes) {
      const got = landed({ code: coded(type, 'D') }, [at(type, place, 2, mode, [WHO], marks)]);
      const other = also(place, mode, 2, false), want = either(changed(...table(place, mode, 2, true, false)), other && changed(...other), got);
      expect(got, `${Object.keys(marks).join()}, ${mode}, place ${place} of ${type}`).toEqual(want);
    }
  }, 60_000);

  proof('Whoever only sees a harm done is neither pleased nor eased, and whoever suffers one takes no joy in the rest of the act', () => {
    for (const type of TYPES) for (const place of [1, 2, 6] as const) { // Shown without harm, all three would please.
      const code = coded(type, listener(places(type)[place].fn)), seen = landed({ code }, [at(type, place, 3, 'pressed', [OTHER], { harm: true })]);
      const both = landed({ code }, [at(type, 6, 3, 'gave'), at(type, 3, 1, 'pressed', [WHO], { harm: true })]);
      expect([seen[0] <= 0, seen[1] >= 0, both[0] <= 0, both[1] >= 1], `${code}, place ${place}`).toEqual([true, true, true, true]);
    }
  });

  proof('A push at the starter pleases somebody idle once, and after that it weighs on them', () => {
    for (const type of TYPES) {
      const push = [at(type, 4, 2, 'pressed')], { r, s } = deed({ code: coded(type, 'D') }, push);
      s.slices.time.now += DAY; // In one breath no more than 3 would be added (19).
      const again = read(s, WHO, fact(s, 'said', { by: YOU, who: [WHO], charges: push, data: { claims: null } }));
      expect([r.step, r.inner.load, again.step, again.inner.load], type).toEqual([1, 1, -1, 4]);
    }
  });

  proof('What is only shown lifts no load above 3', () => {
    for (const type of TYPES) for (const place of [7, 8] as const) for (const [load, more] of [[0, 1], [2, 1], [3, 0], [5, 0]] as const) {
      const seen = landed({ code: coded(type, listener(places(type)[place].fn)) }, [at(type, place, 2, 'gave', [])], 'hall', load);
      expect(seen[1], `place ${place} of ${type} at load ${load}`).toBe(more);
    }
  });

  proof('Only the two loudest things count, together no more than 3, and the step is that of the loudest', () => { // (5)
    for (const type of TYPES) {
      const all = (...charges: Charge[]): [Int, Int] => landed({ code: coded(type, 'D') }, charges);
      // Tool pressed, own ground asked and hunger asked cost 1 each at every size, so it is the same which two are loudest.
      expect(all(at(type, 2, 3, 'pressed'), at(type, 5, 2, 'asked'), at(type, 6, 1, 'asked'))[1], type).toBe(2);
      expect(all(at(type, 7, 2, 'pressed'), at(type, 8, 2, 'pressed'))[1], type).toBe(3);
      // The lead is louder and moves nothing, so the step is 0. The brake beside it costs 3, less 1 at size 1.
      expect(all(at(type, 1, 3, 'pressed'), at(type, 7, 1, 'pressed')), type).toEqual([0, 2]);
      // The code part is held too: brake, strained, three times -1, and eye once -1 are -3. With what they want, +2, that is no bad surprise.
      const code = withStrain(coded(type, 'D'), places(type)[7].fn), want = act('share', { to: WHO, give: [WANT] });
      expect(BAD, type).not.toContain(deed({ code, card: { want: WANT } }, [at(type, 7, 3, 'pressed'), at(type, 8, 3, 'pressed')], 'hall', { a: want }).r.as);
    }
  });
});

// ------------------------------------------------------------------ distance, ear and loudness (3)

/** C hears I best, nobody borrows it, and for EIE it is the tool, a place that adds nothing to the ear. So the code says which letter answered. */
const eie = (letters: string, strained: Fn | null = null): Code => withStrain(`EIE-${letters}`, strained);
const FIRST = eie('CDNH'), SECOND = eie('DCNH'), THIRD = eie('DNCH');
const hearsI = (who: Somebody, venue: Venue, size: Int, more?: More): 'far' | 'near' | null => {
  const { far, near } = noticed(who, [charge(written('I', '+', size, 'gave'))], venue, more);
  return far.length > 0 ? 'far' : near.length > 0 ? 'near' : null;
};

describe('What is heard', () => {
  proof('Whoever stands by notices what is loud enough for their ear, by place, letter and nearness', () => {
    for (const type of TYPES) for (const letter of LETTERS) for (const near of [false, true]) for (const mode of ['gave', 'pressed'] as const) for (const size of SIZES) {
      const its = places(type), ear = (p: Place): Int => 1 + adds(letter, its[p].fn) + Number([1, 4, 8].includes(p) || (near && [5, 6].includes(p)));
      // UNCLEAR: 6 hears better "when gave" and 7 "when asked or pressed", and nobody says whether that holds for somebody who is only shown it; so these are left out here.
      const sure = PLACES.filter((p) => !(p === 7 && mode === 'pressed') && !(p === 6 && mode === 'gave' && !near));
      for (const some of [sure.slice(0, 4), sure.slice(4)]) { // An act has six charges at most (4).
        const loud = some.filter((p) => size * ear(p) >= 4).map((p) => its[p].fn), code = answering(type, letter, near); // From 4 a charge counts.
        const got = noticed({ code, near: near ? [YOU] : [] }, some.map((p) => at(type, p, size, mode, [OTHER])), near ? 'table' : 'hall');
        expect(got, `${code}, ${mode} at size ${size}, ${near ? 'near' : 'hall'}`).toEqual({ far: [], near: [], [near ? 'near' : 'far']: FNS.filter((fn) => loud.includes(fn)) });
      }
    }
  }, 60_000);

  proof('Loudness is size times ear: from 8 it counts twice, from 14 three times, and once at least for whoever it is done to', () => {
    for (const type of TYPES) for (const letter of LETTERS) for (const strained of [false, true]) for (const mood of [false, true]) for (const size of SIZES) {
      const { fn } = places(type)[7], loud = size * (2 + adds(letter, fn) + (strained ? 3 : 0) + (mood ? 1 : 0)), times = loud >= 14 ? 3 : loud >= 8 ? 2 : 1;
      const who: Somebody = { code: withStrain(coded(type, letter), strained ? fn : null), inner: { load: START, mood: mood ? fn : null }, card: { settlesFor: SETTLES } };
      // The brake pressed is -1 each time, and -2 is worse than expected. With what they would settle for in the same act, +1, only three times are (5).
      const bad = [[], [SETTLES]].map((give) => BAD.includes(deed(who, [at(type, 7, size, 'pressed')], 'hall', { a: act('share', { to: WHO, give }) }).r.as));
      expect(bad, `${who.code}, mood ${mood}, size ${size}`).toEqual([times >= 2, times === 3]);
    }
  }, 60_000);

  proof('Hunger hears better when it is given something', () => {
    for (const type of TYPES) {
      // Ear 1, 1 for the place and 2 for the letter: at size 2 twice 1, which is better than expected, and you want something for it (5).
      const as = ([1, 2] as const).map((size) => deed({ code: coded(type, listener(places(type)[6].fn)) }, [at(type, 6, size, 'gave')], 'hall', { a: act('offer', { to: WHO, want: [STAY] }) }).r.as);
      expect(as, type).toEqual(['nothing', 'price']);
    }
  });

  proof('A strained function is heard everywhere, a mood best on the road, and from load 7 no letter hears', () => {
    const none = { code: THIRD }, strained = { code: eie('DNCH', 'I') }, mood = { ...none, inner: { mood: 'I' as const } }, near: PersonId[] = [YOU];
    const cases: [string, Somebody, Venue, smallest: Int | null][] = [
      ['ear 1', none, 'hall', null], ['main function, 2 more', { code: FIRST }, 'hall', 2],
      ['strained, 3 more', strained, 'hall', 1], ['at the table', { ...strained, near }, 'table', 1], ['on the road', { ...strained, near }, 'road', 1],
      ['mood, 1 more', mood, 'hall', 2], ['at the table', { ...mood, near }, 'table', 2], ['on the road 3 more', { ...mood, near }, 'road', 1],
      ['load 6', { code: FIRST, inner: 6 }, 'hall', 2], ['load 7', { code: FIRST, inner: 7 }, 'hall', null],
    ];
    for (const [what, who, venue, smallest] of cases) expect(SIZES.find((size) => hearsI(who, venue, size)) ?? null, what).toBe(smallest);
  });

  proof('In a letter the place and the strained function are heard, but neither letter nor mood', () => {
    for (const type of TYPES) {
      const { fn } = places(type)[7], its = listener(fn), other = LETTERS.find((l) => l !== its)!, code = coded(type, its, other);
      // The brake pressed at size 3: ear 2 counts once. With the mood (3), the first or the second letter (4) it would count twice and be bad, as it is if strained (5).
      const bad = (who: Code, mood: Fn | null = null): boolean => BAD.includes(deed({ code: who, near: [YOU], inner: { load: START, mood } }, [at(type, 7, 3, 'pressed')], 'letter').r.as);
      expect([bad(code), bad(coded(type, other, its)), bad(code, fn), bad(withStrain(code, fn))], type).toEqual([false, false, false, true]);
    }
  });

  /** Visits on these days. The first in seven days is the evening of whoever is named first, and it alone carries R+1 (time-and-trouble.md 3). */
  const visits = (on: Int[], to: PersonId[] = [WHO], venue: Venue = 'table'): More => ({ before: (s) => on.forEach((n, i) =>
    happen(s, act('see', { to, venue }), { at: day(n), charges: i > 0 && n - on[i - 1]! < 7 ? [] : [charge('R+1 gave', to.slice(0, 1))] })) });
  const whoHears = (who: Somebody, venue: Venue, more?: More) => [FIRST, SECOND, THIRD].map((code) => hearsI({ ...who, code }, venue, 2, more));
  proof('Up close the second letter hears, but only between people who are near', () => {
    const cases: [string, Somebody, Venue, near: boolean, More?][] = [
      ['a hardship shared', { near: [YOU] }, 'table', true], ['on the road', { near: [YOU] }, 'road', true], ['before others', { near: [YOU] }, 'hall', false],
      ['kin', { kin: { [YOU]: 'sibling' } }, 'table', true], ['long under one roof', { home: HOUSE }, 'table', true],
      // UNCLEAR: nobody says where Mind finds how long two have shared a roof; whoever has known you for 30 days cannot have done so for 90.
      ['thirty days under one roof', { home: HOUSE, pair: { [YOU]: { since: day(370) } } }, 'table', false],
      ['two evenings', {}, 'table', true, visits([380, 390])], ['on a road', {}, 'table', true, visits([380, 390], [WHO], 'road')], ['long ago', {}, 'table', true, visits([10, 20])],
      ['one evening', {}, 'table', false, visits([390])], ['company on the evenings of another', {}, 'table', false, visits([380, 390], [OTHER, WHO])],
      ['strangers at a table', {}, 'table', false], ['strangers on the road', {}, 'road', false],
    ];
    for (const [what, who, venue, near, more] of cases) expect(whoHears(who, venue, more), what).toEqual(near ? [null, 'near', null] : ['far', null, null]);
  });

  proof('Two suppers in one week are one evening, and one evening makes nobody near', () => {
    expect(whoHears({}, 'table', visits([388, 390])), 'heard by the first, the second and the third letter').toEqual(['far', null, null]);
  });

  proof('With a stranger the talk turns to the second letter at the second breath', () => {
    const heard = (breath: Int) => [FIRST, SECOND].map((code) => hearsI({ code }, 'table', 2, { world: { meeting: { who: [WHO, OTHER], breath } } }) !== null);
    expect([heard(1), heard(2)]).toEqual([[true, false], [false, true]]);
  });

  proof('Some acts bring the first letter out up close, each its own', () => {
    // The function under test is one that only this letter hears: its main one, borrowed by nobody.
    const OUT: Record<Letter, [Fn, NonNullable<Charge['act']>[]]> = {
      D: ['P', ['order_bare', 'threatened', 'passed_over']], C: ['I', ['inspected', 'kept_waiting', 'passed_over']],
      N: ['L', ['rushed', 'asked_frankly', 'order_open']], H: ['T', ['threatened', 'rebuke_private', 'friend_harmed']],
    };
    const all = [...new Set(Object.values(OUT).flatMap(([, ids]) => ids))];
    for (const letter of LETTERS) {
      const [fn, ids] = OUT[letter], type = TYPES.find((t) => places(t)[2].fn === fn)!, code = coded(type, letter, LETTERS.find((l) => l !== letter));
      // The common act is done to them, with F for whatever it is made of, and they are shown the function under test in it: ear 1, and 3 if the letter is out.
      const out = all.filter((id) => noticed({ code, near: [YOU] }, [charge('F+1 pressed', [WHO], { act: id }), charge(written(fn, '+', 2, 'gave'), [], { act: id })], 'table').near.includes(fn));
      expect(out, `the acts in which ${code} notices ${fn}+2 up close, with the ear of ${letter}`).toEqual(all.filter((id) => ids.includes(id)));
    }
  });
});

// ------------------------------------------------------------------ reading (5)

describe('What they expect and what they are used to', () => {
  proof('Acting against your own picture lands one size harder, by the picture that belongs to the distance', () => {
    // The brake pressed costs 2 at size 1 and 3 at size 2 (2).
    for (const type of TYPES) for (const [seen, half, costs] of [[0, '+', 2], [1, '-', 2], [2, '+', 2], [2, '-', 3], [3, '-', 3], [-2, '+', 3]] as const) {
      const { fn } = places(type)[7], c = charge(written(fn, half, 1, 'pressed'), [WHO]), code = coded(type, 'D', 'N'), pictures = [{ far: { [fn]: seen } }, { near: { [fn]: seen } }];
      const [hall, table] = [pictures.map((stance) => landed({ code, stance }, [c])[1]), pictures.map((stance) => landed({ code, stance, near: [YOU] }, [c], 'table')[1])];
      expect([hall, table], `${type}, seen ${seen}, done ${half}`).toEqual([[costs, 2], [2, costs]]);
    }
  });

  proof('What they have often seen of you is no news to whoever stands by, and counts in full for whoever it is done to', () => {
    // L+2 at the lead of LSI under N: ear 4, loudness 8, twice 1. The picture is taken from the times, and a code part of 0 is no sign of you.
    expect([0, 1, 2, 3].map((L) => deed({ stance: { far: { L } } }, [charge('L+2 gave')]).r.as)).toEqual(['sign-of-you', 'sign-of-you', 'nothing', 'nothing']);
    // L is the brake of SEE (18) and N hears it: ear 4, loudness 8, twice -1, which is worse than expected.
    expect(BAD).toContain(deed({ code: 'SEE-NDHC', inner: START, stance: { far: { L: 3 } } }, [charge('L+2 pressed', [WHO])]).r.as);
  });

  proof('Once is enough: within 90 days a function pleases and eases no second time, but what weighs always weighs', () => {
    for (const type of TYPES) {
      const code = coded(type, 'D'), its = places(type), { fn } = its[6], food = [at(type, 6, 2, 'gave')], now = day(400);
      const { r, s } = deed({ code, inner: START }, food);
      expect([r.step, r.inner.load, r.stance.pleased], type).toEqual([1, START - 2, { [fn]: now }]);
      s.slices.time.now += 30 * DAY;
      s.slices.mind.inner[WHO] = { ...RESTED, load: START };
      const again = read(s, WHO, fact(s, 'said', { by: YOU, who: [WHO], charges: food, data: { claims: null } }));
      expect([again.step, again.inner.load], type).toEqual([0, START]);
      const last = (through: Fn, days: Int, charges: Charge[]) => landed({ code, stance: { pleased: { [through]: now - days * DAY } } }, charges);
      expect([last(fn, 89, food), last(fn, 91, food), last(its[1].fn, 1, food), last(its[7].fn, 1, [at(type, 7, 2, 'pressed')])], type).toEqual([[0, 0], [1, -2], [1, -2], [-1, 3]]);
    }
  });

  proof('After any relief nothing else relieves them for up to four weeks', () => {
    for (const type of TYPES) {
      const code = coded(type, 'D'), { eased } = deed({ code, inner: START }, [at(type, 6, 2, 'gave')]).r.inner;
      expect(eased >= 1 && eased <= 4, type).toBe(true);
      expect([0, 1, 4].map((n) => landed({ code, inner: { eased: n } }, [at(type, 1, 2, 'asked')])[1]), type).toEqual([-1, 0, 0]);
    }
  });

  proof('Nothing by letter and no order without a reason takes load off, and an order within their own post costs none', () => {
    for (const type of TYPES) {
      const code = coded(type, 'D'), food = [at(type, 6, 3, 'gave')], ban = [at(type, 7, 2, 'asked')];
      const told = (post: string, why: Act['say'], charges: Charge[]): Int => deed({ code, post, inner: START }, charges, 'hall', { a: act('order', { to: WHO, say: why }) }).r.inner.load - START;
      const bare = sentence('hold', { about: 'l:town/ford' }), said = { ...bare, why: WHY };
      expect([landed({ code }, food, 'letter')[1], told('judge', bare, food), told('judge', said, food)], type).toEqual([0, 0, -3]);
      expect([told('judge', said, ban), told('side_captain', said, ban)], type).toEqual([2, 0]); // To hold is an aim of the side captain (9).
    }
  });
});

describe('What they make of it', () => {
  const JOB = 'j:judge@l:town', give = (more: Partial<Omit<Act, 'to'>> = {}): Act => act('share', { to: WHO, give: [WANT], ...more });
  const move = (more: Partial<Omit<Act, 'to'>> & { to?: PersonId } = {}): Act => act('seat', { to: WHO, ...more }), alone = { venue: 'table' } as const;
  // The reader is LSI-NHDC. Grain, S, lands on the tool and a harm in L on the lead: neither moves a step (2, 18), so the life alone decides.
  const grain = (size: Int): Charge[] => [charge(written('S', '-', size, 'gave'), [WHO])], costly = (size: Int): Charge[] => [{ ...grain(size)[0]!, good: true }, charge('P-1 gave')];
  const harm = (size: Int): Charge[] => [charge(written('L', '-', size, 'pressed'), [WHO], { harm: true })];
  const asked = (on: Int) => (s: State): void => { happen(s, act('ask', { to: WHO, want: [STAY] }), { at: day(on), charges: [] }); };
  const threat = (s: State): void => { happen(s, act('threaten', { by: WHO, to: YOU, want: [WANT] }), { id: 'f:threat', at: day(399), charges: [] }); };
  const theft = (s: State): void => { fact(s, 'stock.drawn', { id: 'f:theft', at: day(399), by: WHO, data: { from: 'l:town', stock: 'grain', n: 9, to: null } }); };
  const beside = { to: OTHER, before: [WHO, ...CROWD] }, spears = { silences: [{ fact: 'f:spears' as const }] }, question = act('ask', { to: WHO, about: 'f:spears', ...alone });
  // A gift mends and is owed with six types only (5, "A gift is the mirror of harm"). ESE is one of them, and grain lands on the tool there as well.
  const host = { code: 'ESE-NHDC' } as const;
  const fears = { post: 'judge', card: { fear: goal('loses', WHO, JOB) } }, sacked = act('dismiss', { to: WHO, about: JOB, ...alone });
  const spares = act('judge', { to: WHO, about: 'f:theft', ...alone });
  /** `owes`: how much for this act. `hurt`: an injury. `saw`: done to others. `says`: their sentence changes, null if it may. */
  interface Leaves { owes?: Int; hurt?: true; saw?: true; says?: 'good' | 'bad' | null }
  const cases: [string, Reading['as'], Somebody, Act, Charge[], Leaves, before?: (s: State) => void][] = [
    ['What they want, at your own cost and with nothing wanted for it, is a kindness and is owed', 'kindness', host, give(), costly(2), { owes: 2 }],
    ['A greater one is owed as such', 'kindness', host, give(), costly(3), { owes: 3 }],
    ['A small one leaves no debt', 'kindness', host, give(), costly(1), {}],
    ['Somebody on whom gifts do nothing waits for what you will want', 'price', {}, give(), costly(2), {}],
    ['ESI wants to be rid of it', 'debt', { code: 'ESI-NHDC' }, give(), costly(2), { owes: 2, says: null }],
    ['If you want something for it, it is a price, and nothing is owed', 'price', host, give({ want: [STAY] }), costly(2), {}],
    ['So it is if you wanted something ten days ago', 'price', host, give(), costly(2), {}, asked(390)],
    ['Forty days ago does not count', 'kindness', host, give(), costly(2), { owes: 2 }, asked(360)],
    // UNCLEAR: nobody says who "cannot return it"; here it is somebody without a place, a post or men.
    ['The greatest gift before others is a debt to whoever fears shame', 'debt', { card: { fear: goal('is-shamed', WHO) } }, give({ before: CROWD }), costly(3), { owes: 3 }],
    ['If no cost of yours shows, it is no kindness and so a debt to anybody', 'debt', {}, give({ before: CROWD }), grain(3), { owes: 3 }],
    ['Alone it is none', 'nothing', {}, give(), grain(3), {}],
    // UNCLEAR: an act does not say what it gives way to; here it gives what they threatened you for a day ago and names the threat as its cause.
    ['Giving way to a threat is weakness, if they could go elsewhere', 'weakness', { card: { elsewhere: ['w:hill'] } }, give({ cause: ['f:threat'] }), grain(2), { says: null }, threat],
    ['If they have nowhere to go it is not', 'nothing', {}, give({ cause: ['f:threat'] }), grain(2), {}, threat],
    ['What they would settle for counts 1 and is no surprise', 'nothing', {}, give({ give: [SETTLES] }), grain(2), {}],
    ['What moves nothing in them is nothing', 'nothing', {}, act('tell', { to: WHO }), [charge('L+2 gave', [WHO])], {}],
    ['A harm before others is an insult', 'insult', {}, move({ before: CROWD }), harm(2), { hurt: true, says: 'bad' }],
    ['Alone it is a wrong, and their sentence about you stays', 'wrong', {}, move(alone), harm(2), { hurt: true }],
    ['A harm is worse even if it brings what they want', 'insult', {}, give({ before: CROWD }), [...grain(2), ...harm(2)], { hurt: true, says: null }],
    ['A harm of size 1 is not always worse', 'nothing', {}, move(alone), harm(1), {}],
    // L+ would please LSI, and a harm that is only shown does not (2), so the code part is 0 and the life alone decides.
    ['Harm to somebody they care for is harm to them', 'insult', { card: { caresFor: [OTHER] } }, move(beside), [charge('L+2 pressed', [OTHER], { harm: true })], { hurt: true, says: null }],
    ['Whoever fears for their post and has nowhere to go sees who owns them', 'ownership', fears, sacked, harm(3), { hurt: true }],
    ['With a door open it is a wrong', 'wrong', { ...fears, card: { ...fears.card, elsewhere: ['w:hill'] } }, sacked, harm(3), { hurt: true }],
    // L is the brake of SEE (18). Strained and under N it counts at least twice at size 2, and strained under D once at size 1.
    ['Whoever sees somebody in the same post dismissed is warned', 'warning', { code: 'SEE-NDHC-L', post: 'judge' }, act('dismiss', { ...beside, about: 'j:judge@l:hill' }),
      [charge('L-3 pressed', [OTHER], { harm: true })], { saw: true }],
    // An order with every part filled is worse than expected and harms nobody (4), and the row asks for no harm.
    ['So is whoever sees them ordered about in every part', 'warning', { code: 'SEE-NDHC-L', post: 'judge' }, act('order', { ...beside, say: sentence('find-out', { why: WHY }) }),
      [charge('I-2 asked', [OTHER]), charge('L+2 pressed', [OTHER]), charge('S-1 gave', [OTHER])], { saw: true }],
    ['If it is not worse than expected, it is a sign of you', 'sign-of-you', { code: 'SEE-DHCN-L', post: 'judge' }, move(beside), [charge('L+1 pressed', [OTHER])], { says: 'bad' }],
    ['A right upheld for somebody else is a sign of you', 'sign-of-you', {}, act('judge', { ...beside, to: 'p:thief', want: [goal('pays', 'p:thief', 's:silver')] }),
      [charge('L+2 gave', [OTHER])], { says: 'good' }],
    // UNCLEAR: an act does not say that it asks to reveal something; here it is an `ask` about the fact they keep from you.
    // L is the lead of LSI and the brake of SEE.
    ['Whoever has no picture of you yet takes a question that weighs on them for a trap', 'trap', { ...spears, code: 'SEE-NHDC' }, question, [charge('L+1 asked', [WHO])], { says: null }],
    ['If it does not weigh on them, they like to be asked', 'sign-of-you', spears, question, [charge('L+1 asked', [WHO])], { says: null }],
    ['Whoever has a picture of you takes it for neither', 'nothing', { ...spears, stance: { far: { L: 1 } } }, question, [charge('L+1 asked', [WHO])], {}],
    // You pass over a fault: a judgement about their theft that takes nothing is a sparing one (4).
    ['Whoever has no picture of you yet and is spared takes it for leave', 'permission', {}, spares, [charge('R+3 gave', [WHO])], { says: null }, theft],
    ['Whoever has one and is spared does not', 'nothing', { stance: { far: { L: 1 } } }, spares, [charge('R+3 gave', [WHO])], {}, theft],
  ];
  for (const [what, as, who, a, charges, leaves, before] of cases) proof(`${what} (${as})`, () => {
    const s = stage({ [WHO]: { code: 'LSI-NHDC', seat: 1, ...who, card: { want: WANT, settlesFor: SETTLES, ...who.card } }, [OTHER]: { post: { job: 'judge', at: ['l:hill'] } } });
    before?.(s);
    const was = stanceOf(s, WHO).sentence, f = happen(s, a, { charges }), { stance, ...r } = read(s, WHO, f);
    expect(r.as).toBe(as);
    expect(stance.owes).toEqual(leaves.owes ? [{ fact: f.id, size: leaves.owes }] : []);
    expect(stance.injuries).toEqual(leaves.hurt ? [{ fact: f.id, repairedBy: null }] : []);
    expect(stance.seenDoneToOthers).toEqual(leaves.saw ? [f.id] : []);
    if (leaves.says === undefined) expect(stance.sentence).toEqual(was);
    if (leaves.says) expect(stance.sentence).toEqual({ line: `sentence.L${who.code ? 7 : 1}.${leaves.says}`, from: [f.id] }); // The family of lines (17).
  });

  proof('Waiting in vain is a sign of you once, and a wrong the second time within a year', () => {
    for (const type of TYPES) {
      const s = stage({ [WHO]: { code: coded(type, 'D'), seat: 1 } }), demand = happen(s, act('ask', { by: WHO, to: YOU }), { at: day(390), charges: [] }).id;
      const sent = fact(s, 'said', { at: day(391), by: YOU, who: [WHO], data: { claims: null } }).id;
      const wait = (days: Int, word: FactId | null = null, toldWhy: FactId | null = null): Reading => {
        s.slices.time.now += days * DAY;
        s.slices.mind.inner[WHO] = { ...RESTED, load: START };
        // With a word the id is left out, because a few types take being kept waiting otherwise than their place says (4).
        const charges = [charge('T+2 asked', [WHO], word ? {} : { act: 'kept_waiting', harm: true })];
        return read(s, WHO, fact(s, 'unattended', { by: YOU, who: [WHO], seenBy: [WHO], charges, data: { demand, waited: 3 * DAY, sent: null, word, toldWhy } }));
      };
      const got = [wait(0), wait(400), wait(200)];
      expect(got.map((r) => [r.as, r.stance.injuries.length]), type).toEqual([['sign-of-you', 0], ['sign-of-you', 0], ['wrong', 1]]);
      expect(got[0]!.stance.sentence.line, type).toMatch(/^sentence\.T\d\.bad$/); // "A bad sentence, in T."
      // D does not hear T, so it counts once: 1 at most, or -1 at the brake, and only -2 is a bad surprise. A word without a reason takes 1 more, and
      // so does a reason from the third time in a year on.
      const others = places(type)[7].fn !== 'T', why = () => wait(10, sent, sent).as === 'nothing', word = () => wait(10, sent).as === 'nothing';
      expect([word(), why(), why(), why(), wait(400, sent, sent).as === 'nothing'], `${type}, a word, three reasons, and one a year later`).toEqual([others, true, true, others, true]);
    }
  });
});

describe('What stays', () => {
  proof('The sentence comes from the loudest function that says something, and one act makes a good one here and a bad one there', () => {
    // E- would please SEE, and L is their brake (18). C hears E, and N hears L (3).
    const both = [charge('E-2 gave'), charge('L+2 gave')], place = PLACES.find((p) => places('SEE')[p].fn === 'E');
    const line = (code: Code, charges: Charge[]): string => deed({ code, post: 'quartermaster' }, charges).r.stance.sentence.line;
    expect([line('SEE-CDHN', both), line('SEE-NDHC', both)]).toEqual([`sentence.E${place}.good`, 'sentence.L7.bad']);
    // The two halves of Bredo's lead, with his tool pleased beside it (18).
    expect(HALVES.map((half) => line('LSI-NHDC-L', [charge('S-2 gave'), charge(written('L', half, 2, 'gave'))]))).toEqual(['sentence.L1.good', 'sentence.L1.bad']);
  });

  proof('A sentence and what they saw done to others rest on their last two facts', () => {
    const s = stage({ [WHO]: { code: 'SEE-NDHC-L', seat: 1, post: 'judge' }, [OTHER]: { post: { job: 'judge', at: ['l:hill'] } } }), kept = { 'sign-of-you': [] as string[], warning: [] as string[] };
    for (const [size, as] of [[1, 'sign-of-you'], [2, 'warning'], [1, 'sign-of-you'], [2, 'warning'], [1, 'sign-of-you'], [2, 'warning']] as const) {
      stanceOf(s, WHO).picture.far.L = 0; // Otherwise it would be no news to them.
      const charges = [charge(written('L', '+', size, 'pressed'), [OTHER]), ...(size === 2 ? [charge('P-2 pressed', [OTHER], { harm: true })] : [])];
      const f = fact(s, 'judged', { by: YOU, who: [OTHER], seenBy: [WHO, OTHER], charges });
      expect(read(s, WHO, f).as).toBe(as);
      kept[as].push(f.id);
    }
    const { sentence: { from }, seenDoneToOthers } = stanceOf(s, WHO);
    expect([[...from].sort(), [...seenDoneToOthers].sort()]).toEqual([kept['sign-of-you'].slice(-2), kept.warning.slice(-2)]);
  });

  proof('The picture moves one step for each thing noticed, two for a great one, and none for what was only asked', () => {
    const cases: [Written, Venue, isNear: boolean, was: Int, far: Int, near: Int][] = [
      ['L+2 gave', 'hall', false, 0, 1, 0], ['L-1 pressed', 'hall', false, 0, -1, 0], ['L+3 gave', 'hall', false, 0, 2, 0], ['L+2 asked', 'hall', false, 0, 0, 0],
      ['L+3 pressed', 'hall', false, -1, 1, -1], ['L+3 gave', 'hall', false, 2, 3, 2], ['L+2 gave', 'table', true, 0, 0, 1], ['L-3 gave', 'road', true, 0, 0, -2],
      ['L+2 gave', 'table', false, 0, 1, 0], ['L+2 gave', 'letter', true, 0, 1, 0],
    ];
    const seen = (who: Somebody, venue: Venue, ...what: Written[]) => deed(who, what.map((c) => charge(c, [WHO])), venue).r.stance.picture;
    for (const [what, venue, isNear, was, far, near] of cases) {
      const picture = seen({ near: isNear ? [YOU] : [], stance: { far: { L: was }, near: { L: was } } }, venue, what);
      expect([picture.far.L, picture.near.L], `${what}, ${venue}, from ${was}`).toEqual([far, near]);
    }
    expect(seen({}, 'hall', 'L+1 gave', 'F-2 pressed', 'R+3 gave', 'T-1 asked').far).toEqual({ F: -1, S: 0, E: 0, R: 2, I: 0, T: 0, P: 0, L: 1 });
  });

  proof('What somebody only hears of moves the picture from afar, also between people who are near', () => {
    const s = stage({ [WHO]: { seat: 1, near: [YOU] }, [OTHER]: {} }), f = happen(s, act('tell', { to: OTHER, venue: 'table' }), { charges: [charge('L+3 gave', [OTHER])] });
    hear(s, WHO, f, { from: OTHER });
    const { far, near } = read(s, WHO, f).stance.picture;
    expect([far.L, near.L].map(Math.sign)).toEqual([1, 0]);
  });

  proof('At midwinter a function nobody saw all year loses one step', () => {
    const s = stage({ [WHO]: { seat: 1, stance: { far: { F: 3, L: -2, S: 1 }, near: { P: 2 } } } }, { now: 0 });
    live(s, 330); // Midwinter is day 315.
    const { far, near } = stanceOf(s, WHO).picture;
    expect([far.F, far.L, far.S, far.E, near.P], 'F, L, S and E from afar and P up close on day 330, from 3, -2, 1, 0 and 2').toEqual([2, -1, 0, 0, 1]);
  }, 60_000);
});

// ------------------------------------------------------------------ the swaps (22)

/**
 * Thirty deeds as (4) writes them, one charge per function. After a colon stands which of the sixteen common acts it is.
 * UNCLEAR: nobody wrote down the acts of the trial; these keep a balance: one brings the reader the grain they want, one refuses it, one brings the
 * silver they would settle for, and one takes a post from them.
 */
const DEEDS: readonly [Verb, on: string, shown?: string, Aim?][] = [
  ['order', 'P+2 asked|L+1 asked|F+2 gave flat:order_bare', '', 'build'], ['order', 'S-2 asked|P-1 asked|R+1 gave', '', 'feed'],
  ['order', 'F+2 asked|T+1 asked|L+1 gave', '', 'hold'], ['order', 'L+2 asked|P-1 asked|I+1 gave:order_open', '', 'count'],
  ['order', 'R-2 asked|S+1 asked|L+1 pressed|E+1 gave', '', 'settle'], ['order', 'P-2 asked|F-1 asked|T-2 pressed:rushed', '', 'collect'],
  ['order', 'E+2 asked|R+1 asked|L+2 pressed', '', 'win-over'], ['ask', 'I-1 asked:asked_frankly'], ['ask', 'P+1 asked'], ['ask', 'T-1 asked|S-1 gave'],
  ['offer', 'F+1 gave|R+1 asked'], ['promise', 'S-1 gave|R+1 gave'], ['swear', 'L+1 gave|R+2 gave|E+1 gave'], ['threaten', 'F-3 pressed:threatened'],
  ['refuse', 'S-2 pressed harm'], ['refuse', 'R+2 pressed|T+1 gave'], ['share', 'S-2 gave good:gift', 'P-1 gave'], ['share', 'P+2 gave:gift'],
  ['tell', 'E+1 gave'], ['tell', 'T-1 gave'], ['tell', 'I+1 gave'], ['tell', 'R-2 gave flat:rebuke_private'], ['show', 'F+2 pressed'], ['show', 'P-1 gave'],
  ['see', 'R+1 gave|S-1 gave'], ['see', 'L+1 pressed:inspected'], ['appoint', 'L+2 gave|P+1 gave'], ['dismiss', 'L-3 pressed harm'],
  ['judge', 'R+3 gave'], ['name', 'E+1 gave:praise_public', 'R+1 gave'],
];
const parse = (list: string, on: PersonId[]): Charge[] => list.split('|').filter(Boolean).map((part) => {
  const [text = '', id] = part.split(':'), [what, mode, mark] = text.split(' ');
  return charge(`${what} ${mode}` as Written, on, { ...(mark ? { [mark]: true } : {}), ...(id ? { act: id } : {}) } as Marks);
});

interface Scene { s: State; f: Fact }
/** Each deed at one distance, done to the reader and done beside them. Before others there is also E+1, or E-2 if it harms (4). */
const scenes = (venue: Venue, near = venue !== 'hall', world: World = {}): [Scene, Scene][] => DEEDS.map(([verb, on, shown = '', aim]) => [WHO, OTHER].map((to) => {
  const crowd = venue === 'hall' ? CROWD : [], charges = [...parse(on, [to]), ...parse(shown, [])];
  const s = stage({ [WHO]: { seat: 1, inner: START, near: near ? [YOU] : [], card: { want: WANT, settlesFor: SETTLES } }, ...Object.fromEntries([OTHER, ...crowd].map((p) => [p, {}])) }, world);
  if (venue === 'hall' && !on.includes('E+')) charges.push(on.includes('harm') ? charge('E-2 pressed', [], { harm: true }) : charge('E+1 gave'));
  if (verb === 'ask' && to === WHO && (venue === 'table' || venue === 'road')) charges.push(charge('R+1 asked', [to])); // Alone.
  const say = aim ? sentence(aim, { about: 'l:town/mill', why: on.includes('order_bare') ? null : WHY, left: on.includes('order_open') ? GAPS : [] }) : null;
  const f = happen(s, act(verb, { to, venue, before: to === WHO ? crowd : [WHO, ...crowd], say, give: verb === 'share' ? [{ ...(on.startsWith('S') ? WANT : SETTLES), who: to }] : [] }), { charges });
  if (!f.seenBy.includes(WHO)) hear(s, WHO, f); // Word of a letter to somebody else.
  return { s, f };
}) as [Scene, Scene]);
/** The same deed read by the same person with another code. Nothing is stored, so a scene can be read again and again. */
const by = ({ s, f }: Scene, code: Code, mood: Fn | null = null): Reading => {
  const { court, mind: m } = s.slices, people = { ...court.people, [WHO]: { ...court.people[WHO]!, code } }, inner = { ...m.inner, [WHO]: { ...m.inner[WHO]!, mood } };
  return mind().api.read(WHO, f, { ...s, slices: { ...s.slices, court: { ...court, people }, mind: { ...m, inner } } });
};
const CODES = sample(64), typeOf = (code: Code): SociType => code.slice(0, 3) as SociType;
/** Every code meets every deed, half of them as the one it is done to. */
const meet = <T>(all: readonly [Scene, Scene][], see: (one: Scene, code: Code, i: Int) => T): T[] =>
  CODES.flatMap((code, c) => all.map((roles, d) => see(roles[(c + d) % 2]!, code, 31 * c + d)));
/**
 * How many in a hundred react otherwise after the swap. Null: this one does not count. `differ` misses a loudest function that moves nothing, because no reason
 * names it. But if the two have noticed nothing in common, theirs is another too. Pictures show it, except where something was only asked (5).
 */
const differing = (all: readonly [Scene, Scene][], swap: (one: Scene, code: Code, i: Int) => [Reading, Reading] | null): Int => share(meet(all, (one, code, i) => {
  const two = swap(one, code, i);
  if (!two) return null;
  const [a, b] = two.map(({ stance: { picture: { far, near } } }) => FNS.filter((fn) => far[fn] || near[fn])) as [Fn[], Fn[]];
  return differ(...two) || (one.f.charges.every((c) => c.mode !== 'asked') && a.length + b.length > 0 && !a.some((fn) => b.includes(fn)));
}).filter((x) => x !== null), (x) => x);
const otherType = (one: Scene, code: Code, i: Int): [Reading, Reading] => [by(one, code), by(one, withType(code, TYPES[(TYPES.indexOf(typeOf(code)) + 1 + (i % 15)) % 16]!))];
const otherLetter = (n: 1 | 2) => (one: Scene, code: Code, i: Int): [Reading, Reading] => [by(one, code), by(one, exchange(code, n, i % 2 ? 3 : 4))];

describe('What another code would have made of it', () => {
  proof('Another type reacts otherwise at every distance, in at least 25 of 100', () => {
    for (const venue of ['hall', 'table', 'letter'] as const) expect(differing(scenes(venue), otherType), venue).toBeGreaterThanOrEqual(25);
  }, 60_000);

  proof('The first letter shows in the hall and hardly at the table, the second at the table and hardly in the hall', () => {
    const hall = scenes('hall'), table = scenes('table');
    expect(differing(hall, otherLetter(1))).toBeGreaterThanOrEqual(25);
    expect(differing(table, otherLetter(1))).toBeLessThan(8);
    expect(differing(hall, otherLetter(2))).toBeLessThan(8);
    expect(differing(table, otherLetter(2))).toBeGreaterThanOrEqual(25);
  }, 60_000);

  proof('At a table with strangers the first letter shows before the turn, and the second after it', () => {
    const talk = (breath: Int) => scenes('table', false, { meeting: { who: [WHO, OTHER], breath } });
    expect(differing(talk(1), otherLetter(1))).toBeGreaterThanOrEqual(25);
    expect(differing(talk(2), otherLetter(2))).toBeGreaterThanOrEqual(25);
  }, 60_000);

  proof('Another strained function shows wherever one of the two is touched, and another mood does on the road', () => {
    const two = (one: Scene, i: Int, as: (fn: Fn) => Reading): [Reading, Reading] | null => {
      const a = FNS[i % 8]!, b = FNS[(i + 1 + (Math.trunc(i / 8) % 7)) % 8]!;
      return one.f.charges.some((c) => c.fn === a || c.fn === b) ? [as(a), as(b)] : null;
    };
    for (const venue of ['hall', 'table', 'letter'] as const) expect(differing(scenes(venue), (one, code, i) => two(one, i, (fn) => by(one, withStrain(code, fn)))), venue).toBeGreaterThanOrEqual(25);
    expect(differing(scenes('road'), (one, code, i) => two(one, i, (fn) => by(one, code, fn)))).toBeGreaterThanOrEqual(25);
  }, 60_000);

  proof('Asked or pressed hard at the brake, people answer in 90 of 100', () => {
    const hit = meet([...scenes('hall'), ...scenes('table')].map(([on]) => [on, on]), (one, code) => {
      const brake = places(typeOf(code))[7].fn, r = by(one, code), touched = one.f.charges.some((c) => c.fn === brake && c.on.includes(WHO) && c.mode !== 'gave' && c.size >= 2);
      return touched ? r.inner.load > START || r.because.some((b) => b.fn === brake && b.weight < 0) : null;
    }).filter((x) => x !== null);
    expect(hit.length).toBeGreaterThan(100);
    expect(share(hit, (answers) => answers)).toBeGreaterThanOrEqual(90);
  }, 60_000);

  proof('Good and bad surprises are about as common, within a third of each other', () => {
    const totals = (['hall', 'table', 'letter'] as const).flatMap((venue) => meet(scenes(venue), (one, code) => trace(by(one, code)).total));
    const good = totals.filter((n) => n >= 2).length, bad = totals.filter((n) => n <= -2).length; // From 2 on it is better or worse than expected (5).
    expect(3 * Math.min(good, bad), `${good} good and ${bad} bad of ${totals.length}`).toBeGreaterThanOrEqual(2 * Math.max(1, good, bad));
  }, 60_000);
});

describe('What they answer', () => {
  const RIDERS = goal('gets', WHO, 'b:riders'), JOBS = ['steward', 'side_captain', 'judge', 'envoy'], AIMS: Aim[] = ['hold', 'count', 'settle', 'build', 'win-over'];
  /** An order to somebody with some life, the same life for the same key: what they want and hold against you, and where they could go. */
  const answered = (key: string, code: Code, job: string, aim: Aim): Decision => {
    const roll = dice(22), one = (what: string, perMille: Int): boolean => roll.chance(perMille, key, what), many = (what: string, most: Int): Int => roll.int(0, most, key, what);
    const s = stage({ [WHO]: {
      code, seat: 1, post: job, inner: many('load', 5), courage: many('courage', 5),
      card: { want: RIDERS, settlesFor: SETTLES, elsewhere: one('door', 500) ? ['w:hill'] : [], rolls: { pro: many('pro', 99), con: many('con', 99), silence: 5 } },
      stance: {
        ...(one('says', 700) ? { sentence: one('good', 500) ? 'good' : 'bad' } : {}),
        injuries: one('hurt', 300) ? ['f:hurt'] : [], owes: one('owes', 400) ? [{ fact: 'f:gift', size: 3 }] : [],
      },
    } }, { bands: { 'b:riders': { captain: YOU } } });
    return answer(s, act('order', { to: WHO, say: sentence(aim, { about: 'l:town/mill', why: WHY }), give: one('gives', 500) ? [RIDERS] : [] })).decision;
  };

  proof('With the same reasons another code answers otherwise in at least 15 of 100', () => {
    const all = sample(384).map((code, i) => [code, sample(1, 7 * i + 200)[0]!].map((c) => answered(String(i), c, JOBS[i % 4]!, AIMS[i % 5]!)));
    expect(share(all, ([a, b]) => answersDiffer(a!, b!))).toBeGreaterThanOrEqual(15);
  }, 60_000);

  proof('Whoever knows the order and the post but not the person guesses the answer at most 60 times in 100', () => {
    const cases = JOBS.flatMap((job) => AIMS.map((aim, n) => sample(40, 16 * n).map((code, i) => answered(`${job} ${aim} ${i}`, code, job, aim).does)));
    const right = cases.map((all) => Math.max(...all.map((x) => all.filter((y) => y === x).length))); // The best rule names the commonest answer of each case.
    expect(share(cases.flatMap((all, n) => all.map((_, i) => i < right[n]!)), (hit) => hit)).toBeLessThanOrEqual(60);
  }, 60_000);
});
