/**
 * The first proof of Mind (people.md 21, step 1): the worked example of people.md 18, right to the number, and the charge table of people.md 4.
 * A bare number in brackets is a section of people.md.
 * 1 The scene · 2 The judging of Brold and its four readers · 3 Two weeks later · 4 The verbs · 5 The circumstances · 6 Sizes and limits
 *
 * The readers get the charges as people.md 18 writes them, so a mistake in `charge` turns one test red and not ten.
 */
import { describe, expect } from 'vitest';
import type {
  Act, Aim, BandId, Card, Charge, Decision, Fact, FieldPart, Goal, Int, PersonId, PlaceId, Reading, ReasonKind, Sentence, State, Verb,
} from '@holds/contracts';
import {
  act, answer, charge, ctx, day, DAY, fact, GAPS, goal, happen, HOUSE, live, mind, NOWHERE, proof, read, readAll, RESTED, sentence, stage, stanceOf, TOWN, written, YOU,
} from './stage.ts';
import type { Somebody, World } from './stage.ts';

const BREDO = 'p:bredo', RADDA = 'p:radda', OSHENNE = 'p:oshenne', CORROW = 'p:corrow', BROLD = 'p:brold', WIDOW = 'p:widow';
const KETH = 'p:keth', TESKE = 'p:teske', VALE = 'p:vale';
/** One witness: not alone, and not before others. Three: before others. */
const one: PersonId[] = [KETH], three: PersonId[] = [KETH, TESKE, VALE];
const sure = <T>(x: T | undefined | null): T => { if (x == null) throw new Error('It is not there.'); return x; };

// ------------------------------------------------------------------ 1. The scene

const FERRY: PlaceId = 'l:low-ferry', SHRINE: PlaceId = 'l:low-ferry/shrine', FORD: PlaceId = 'l:ford', CAMP: PlaceId = 'l:ford/far-camp';
/** "A command of her own is her want": a band. The order to hold the ford puts it under her. */
const COMMAND: BandId = 'b:spears';
/** "She names a price: Brold." Back at the head of his thirty riders. */
const PRICE: Goal = goal('returns', BROLD, 'b:riders');

/** Low Ferry on the day of the judgement. You swore at its shrine that no store would be touched. Brold took the widow's grain and denied it. */
function scene(now: Int = day(400)): State {
  const here = { at: FERRY };
  const s = stage({
    [BREDO]: { ...here, code: 'LSI-NHDC-L', post: 'quartermaster', seat: 2 },
    [RADDA]: {
      ...here, code: 'SEE-CDHN', post: { job: 'side_captain', at: [FERRY] }, seat: 3,
      // Row 0 of what a SEE cannot respect fits this very judgement and would name her sentence. Row 1 does not, so its loudest function names it (5).
      card: { want: goal('holds', RADDA, COMMAND), settlesFor: PRICE, caresFor: [BROLD], elsewhere: ['p:uncle'], cannotRespect: 1 },
    },
    [OSHENNE]: { ...here, code: 'EIE-CNHD', post: { job: 'priest', at: [SHRINE] }, card: { protects: SHRINE } },
    // The reason he keeps it is the last of the six in people.md 11, so that fear can take its place.
    [CORROW]: {
      ...here, home: 'l:low-ferry/corrow', code: 'SEI-HNCD', card: { fear: goal('learns', YOU, 'f:spears') },
      silences: [{ fact: 'f:spears', rung: 2, because: 'kindness' }],
    },
    [BROLD]: here, [WIDOW]: { ...here, home: 'l:low-ferry/widow' }, [KETH]: { seat: 4 }, [TESKE]: { seat: 5 }, 'p:drusk': { at: CAMP },
  }, {
    now, places: { [FERRY]: { holder: CORROW, voice: CORROW } }, powers: { 'w:hill': { head: 'p:drusk' } },
    bands: { 'b:riders': { captain: BROLD, mounted: true, from: null, at: FERRY }, [COMMAND]: { captain: KETH } },
  });
  const town = [OSHENNE, CORROW, WIDOW, RADDA, BREDO] satisfies PersonId[];
  happen(s, act('swear', { to: [OSHENNE, CORROW], at: SHRINE, before: town, give: [goal('loses', FERRY, 's:grain', { not: true })] }),
    { id: 'f:oath', at: now - 30 * DAY, charges: [] });
  // A theft of size 2: twelve sacks are more than a household eats in a month and less than in a season.
  const theft = charge('S-2 pressed', [WIDOW], { harm: true });
  fact(s, 'raid.done', { id: 'f:theft', at: now - 2 * DAY, where: FERRY, by: BROLD, who: [WIDOW], charges: [theft], data: { of: null, took: { grain: 12 } } });
  const denies = act('tell', { by: BROLD, to: YOU, at: FERRY, before: town, about: 'f:theft', claims: goal('gets', BROLD, 's:grain', { not: true, n: 12 }) });
  happen(s, denies, { id: 'f:denied', charges: [] });
  s.slices.mind.silences[BROLD] = [{ fact: 'f:theft', about: YOU, rung: 4, because: 'self' }];
  return s;
}
/**
 * people.md 4: `want` is what the judged lose, and `give` what is given back, here "to the town".
 * UNCLEAR: it is not said how a judge shows that the grain is his own. Here `say.means` takes it from your store.
 */
const judging = (): Act => act('judge', {
  to: BROLD, at: FERRY, before: [RADDA, BREDO, OSHENNE, CORROW, WIDOW], about: 'f:theft',
  want: [goal('loses', BROLD, 'b:riders')], give: [goal('gets', FERRY, 's:grain', { n: 12 })],
  say: sentence('settle', { why: 'f:oath', means: { stock: { grain: 12 } } }),
});
/** people.md 18, "Charges". The grain is `good`, because your own sacks are a visible cost (people.md 4, circumstances). */
const JUDGED: readonly Charge[] = [
  charge('L+2 pressed', [BROLD, RADDA]), charge('F-3 pressed', [BROLD, RADDA], { harm: true }), charge('R-2 pressed', [RADDA], { harm: true }),
  // "To the town": the headman answers for it. Were he only shown it, his lead would move him, and his code part there is 0.
  charge('S-2 gave', [CORROW], { good: true }), charge('E-2 gave'), charge('P-1 gave'),
];
const judge = (s: State): Fact => happen(s, judging(), { id: 'f:judged', charges: [...JUDGED] });

/** News reaches somebody through the system, which also moves what they keep silent about. */
function reaches(s: State, who: PersonId, f: Fact): void {
  const m = mind();
  s.slices.mind = m.system.hear(f, ctx(s)).mine;
  s.slices.mind = sure(m.system.news)(who, sure(m.kit.ask.court.knows(who, f.id, s)), ctx(s)).mine;
}
const spears = (s: State) => sure(s.slices.mind.silences[CORROW]).filter((x) => x.fact === 'f:spears');

// ------------------------------------------------------------------ 2. The judging of Brold

describe('the judging of Brold', () => {
  proof('It carries the six charges of the worked example and no other', () => {
    // UNCLEAR: it is not said whether the widow stands in `on` for the grain beside the headman, so she may.
    const got = mind().api.charge(judging(), scene()).map((c) => (c.fn === 'S' ? written(c).replace(' p:widow', '') : written(c))).sort();
    expect(got, got.join(' | ')).toEqual(JUDGED.map(written).sort()); // people.md 18
  });

  /** `code`: the function, and its step times its count. `far`: the picture afterwards, one step for every noticed charge and two for size 3 (5). */
  interface Reader {
    who: PersonId; as: Reading['as']; code: [Charge['fn'], Int][]; life: Int; load: Int; step?: Int; sentence?: RegExp; far: object;
    /** What the limit of 3 has swallowed. UNCLEAR: whether `because` still names it, so it may. */
    over?: string; injured?: true; seen?: true;
  }
  // people.md 18, the table of readers. `step` is that of the loudest charge (people.md 5). For Oshenne that may be the taking of the riders, of which
  // the example says nothing, so it is left out.
  const READERS: Reader[] = [
    // L 14 counts three times, S 6 once: held to 3.
    { who: BREDO, as: 'sign-of-you', code: [['L', 3]], over: 'S,1', life: 0, load: 0, step: 1, sentence: /^sentence\.L1\.good/, far: { L: 1, S: -1 } },
    // F 9 has no step and load 1, L has -1 and load 4: held to 3. F is the loudest, and shown it is the other half of her lead: a bad sentence (5).
    { who: RADDA, as: 'insult', code: [['L', -1]], life: -3, load: 3, step: 0, sentence: /^sentence\.F1\.bad/, far: { F: -2, L: 1 }, injured: true },
    // E 8 counts twice, R is her eye and weighs 1.
    { who: OSHENNE, as: 'sign-of-you', code: [['E', 2]], life: 2, load: 1, sentence: /^sentence\.E1\.good/, far: { E: -1, R: -1 } },
    // F 6 is his eye: no step, load 1. He stands in `on` for the grain, so `insult` fits too, but `warning` belongs to his fear (people.md 5, step 4).
    { who: CORROW, as: 'warning', code: [], life: -2, load: 1, step: 0, far: { F: -2 }, seen: true },
  ];
  for (const x of READERS) {
    proof(`${x.who} reads "${x.as}" in it, with the numbers of the worked example`, () => {
      const s = scene(), f = judge(s), before = stanceOf(s, x.who), r = read(s, x.who, f), { stance } = r;
      expect(r).toMatchObject({ who: x.who, fact: f.id, as: x.as, inner: { load: x.load } });
      if (x.step !== undefined) expect(r.step).toBe(x.step);
      // UNCLEAR: people.md 17 pushes a row for every rule. So `because` holds steps times count, and beside them the life part, of which only the strongest
      // line on each side counts (people.md 5): Radda may name both the harm to her and the harm to Brold, each with -3. Nothing else may stand there.
      const rows = r.because.map((b): [Charge['fn'] | null, Int] => [b.fn, b.weight]);
      for (const part of x.code) expect(rows).toContainEqual(part);
      const life = rows.filter((row) => ![...x.code.map(String), x.over].includes(String(row))).map(([, n]) => n).filter((n) => n !== 0);
      expect([...new Set(life)], rows.join(' | ')).toEqual(x.life === 0 ? [] : [x.life]);
      expect(stance.about).toBe(YOU);
      expect(stance.picture.far).toMatchObject(x.far);
      expect(stance.picture.near).toEqual(before.picture.near); // It was in the hall.
      expect(stance.injuries).toEqual(x.injured ? [{ fact: f.id, repairedBy: null }] : []);
      if (x.seen) expect(stance.seenDoneToOthers).toEqual([f.id]);
      expect(stance.owes).toEqual([]);
      if (x.sentence) {
        expect(stance.sentence.line).toMatch(x.sentence); // people.md 17: sentence.<Fn><place>.<good or bad>
        expect(stance.sentence.from).toContain(f.id);
      } else expect(stance.sentence).toEqual(before.sentence);
    });
  }

  proof('It puts Corrow one rung down about his spears, and his reason is now fear', () => {
    const s = scene();
    expect(spears(s)).toMatchObject([{ rung: 2 }]);
    reaches(s, CORROW, judge(s));
    expect(spears(s)).toEqual([{ fact: 'f:spears', about: YOU, rung: 3, because: 'fear' }]); // people.md 18
  });

  proof('Within the month Oshenne acts unasked through her tool, and offers something open', () => {
    const does = mind().api.own(OSHENNE, later())?.does ?? null;
    expect(does, 'The oath of her shrine was honoured two weeks ago, and nothing comes of it').not.toBeNull(); // people.md 18
    expect([does?.by, does?.verb, does?.say?.aim], `She does this: ${JSON.stringify(does)}`).toEqual([OSHENNE, 'offer', 'open']); // people.md 8, the row I
  });
});

// ------------------------------------------------------------------ 3. Two weeks later

/** Two weeks after the judgement, with everybody in your town. Radda is rested, because her load has a test of its own. */
function later(rolls?: Card['rolls']): State {
  const s = scene();
  readAll(s, judge(s));
  s.slices.mind.silences[CORROW] = [{ fact: 'f:spears', about: YOU, rung: 3, because: 'fear' }];
  s.slices.mind.inner[RADDA] = { ...RESTED };
  if (rolls) sure(s.slices.mind.cards[RADDA]).rolls = rolls;
  return council(s, 14 * DAY);
}
function council(s: State, after: Int = 0): State {
  s.slices.time.now += after;
  sure(s.slices.war.bands['b:riders']).captain = KETH;
  for (const who of [BREDO, RADDA, OSHENNE, CORROW, BROLD, WIDOW] satisfies PersonId[]) sure(s.slices.time.bodies[who]).at = TOWN;
  return s;
}
/** "In council, you order Radda to hold the ford and not to cross." */
const holdTheFord = (more: Partial<Pick<Sentence, 'why' | 'ifThen'>> = {}): Act =>
  act('order', {
    to: RADDA, before: [BREDO, KETH, TESKE],
    say: sentence('hold', { about: FORD, means: { bands: [COMMAND] }, doNot: { aim: 'cross', about: null }, left: GAPS, ...more }),
  });
const weight = (d: Decision, kind: ReasonKind): Int => d.because.find((b) => b.kind === kind)?.weight ?? 0;

/** UNCLEAR: the example says that her code doubles the want and the injury, and does not give her two rolls. Here she has the first ones that do. */
let hers: Card['rolls'] | undefined;
function rolls(): Card['rolls'] {
  if (hers) return hers;
  const s = later(), order = holdTheFord(), card = sure(s.slices.mind.cards[RADDA]);
  answer(s, order);
  const find = (side: 'pro' | 'con', kind: ReasonKind, sum: Int): Int => {
    for (let roll = 0; roll < 100; roll++) {
      card.rolls = { ...card.rolls, [side]: roll };
      if (weight(mind().api.decide(RADDA, order, s), kind) === sum) return roll;
    }
    throw new Error(`None of the 100 rolls doubles "${kind}" for ${sure(s.slices.court.people[RADDA]).code}.`);
  };
  return (hers = { pro: find('pro', 'want', 2), con: find('con', 'injury', -2), silence: 5 });
}

/** She refuses and names her price. Court makes a fact of her answer, and only from that can anybody know later that the price was paid. */
function refused(s: State): State {
  const asked = holdTheFord(), { fact: { id } } = answer(s, asked);
  fact(s, 'answered', { by: RADDA, who: [YOU], seenBy: [RADDA, YOU, ...asked.before], act: asked, cause: [id], data: { does: 'refuses', asksFor: PRICE } });
  s.slices.time.now += DAY;
  return s;
}
/** You give Brold back before all: the deed is judged again and he is spared, so `want` is empty. people.md 4, `judge`, sparing. */
function spare(s: State): Fact {
  sure(s.slices.war.bands['b:riders']).captain = BROLD;
  const does = act('judge', { to: BROLD, before: [RADDA, BREDO, OSHENNE, CORROW, WIDOW], about: 'f:theft', give: [PRICE] });
  return happen(s, does, { id: 'f:spared', charges: [charge('R+3 gave', [BROLD, RADDA]), charge('L-2 pressed', [WIDOW]), charge('E+1 gave')] });
}
/** An evening that three others wanted: `see` at the table, over food, at a cost that shows (people.md 4). */
const supper = (s: State, who: PersonId): Fact => happen(s, act('see', { to: who, venue: 'table', at: HOUSE }), {
  charges: [charge('R+1 gave', [who], { good: true }), charge('S-1 gave', [who], { good: true }), charge('P-1 gave')],
});

/** A field of one front: `captain` in the middle on your side, Drusk facing them. */
function battle(s: State, captain: PersonId, facing: FieldPart['state'], told: Sentence | null = null, bands: FieldPart['bands'] = []): void {
  const part = (who: PersonId | null, state: FieldPart['state']): FieldPart => ({
    bands: who === captain ? bands : [], captain: who, told: who === captain ? told : null, nerve: state === 'line' ? 4 : 0, ground: 100, men: who ? 30 : 0, state,
    memo: { moves: [], gone: false, fought: who !== null, stood: false, warned: false, tempted: false, asked: false, helpBy: null, backBy: null },
  });
  const side = (who: PersonId, state: FieldPart['state']) =>
    ({ left: part(null, 'spent'), middle: part(who, state), right: part(null, 'spent'), reserve: part(null, 'spent') });
  s.slices.war.field = {
    at: FORD, breath: 5, quiet: 0, sides: ['w:you', 'w:hill'], parts: [side(captain, 'line'), side('p:drusk', facing)],
    fronts: [{ wet: true, width: 300, met: 1 }], riders: [0, 0], standards: [],
  };
}
/**
 * Nine days on, the camp across the ford stands open. UNCLEAR: nobody says how Mind learns of a temptation outside a battle. Here it has all there
 * is: the spot is open, they have seen it, and the front is as in war.md 8, where War asks `fill` because the facing part broke.
 */
function crosses(s: State, who: PersonId, told: Sentence, answered?: Decision): boolean {
  const now = (s.slices.time.now += 9 * DAY);
  sure(s.slices.time.bodies[who]).at = FORD;
  s.slices.affairs.spots[CAMP] = { is: 'open', by: 'p:drusk', since: now };
  sure(s.slices.time.bodies['p:drusk']).at = NOWHERE; // He is away from it, so the `ifThen` of the third way names this very moment.
  fact(s, 'gate.opened', { where: CAMP, seenBy: [who] });
  battle(s, who, 'broken', told);
  const over: Aim[] = ['cross', 'chase', 'take', 'raid'];
  return mind().api.fill(who, told, s, answered).does.some((a) => a.say !== null && over.includes(a.say.aim));
}

describe('two weeks later', () => {
  proof('Radda refuses the ford to your face, and names Brold as her price', () => {
    const { reading, decision } = answer(later(rolls()), holdTheFord());
    expect(reading.step).toBe(0); // people.md 18: it lands on her lead. people.md 5: the ban beside it does not count for the step.
    // people.md 18: the total is -1.
    expect(Object.fromEntries(decision.because.map((b) => [b.kind, b.weight]))).toEqual({ want: 2, injury: -2, 'sentence-bad': -1 });
    expect(decision).toMatchObject({ by: RADDA, does: 'refuses' });
    expect([decision.asksFor?.who, decision.asksFor?.what]).toContain(BROLD);
  });

  proof('Two weeks of rest at work take 1 off her load, the ban adds 3, and at 5 she is flaring', () => {
    const s = scene(0);
    expect(read(s, RADDA, judge(s)).inner.load).toBe(3); // people.md 18
    live(s, 14);
    expect(s.slices.mind.inner[RADDA]?.load).toBe(2);
    expect(answer(council(s), holdTheFord()).reading.inner.load).toBe(5);
    expect(mind().api.manner(RADDA, 'hall', s).state).toBe('flaring'); // people.md 9: 4 to 6
  });

  // people.md 18, the three ways. A total of 0 within her post is `usual`, 1 is `own-way`, 2 is `as-you-would` (people.md 6).
  // The temptation is 3, less 1 for the ban, and 1 more for an open injury. In the third way it is 3 less 4.
  const reason = { why: goal('comes', YOU, FORD), ifThen: { sign: goal('is-away', 'w:hill', CAMP), then: 'send-word' } } as const;
  const WAYS: [way: string, brold: boolean, meal: boolean, told: Parameters<typeof holdTheFord>[0], does: Decision['does'], over: boolean][] = [
    ['If you give Brold back before all, Radda goes as usual, and crosses', true, false, {}, 'usual', true],
    ['If you have her to supper, Radda goes in her own way, and crosses', false, true, {}, 'own-way', true],
    ['After both, with a reason and an if for this moment, Radda does as you would, and waits', true, true, reason, 'as-you-would', false],
  ];
  for (const [way, brold, meal, told, does, over] of WAYS) {
    proof(way, () => {
      const s = refused(later(rolls()));
      if (brold) read(s, RADDA, spare(s));
      if (meal) read(s, RADDA, supper(s, RADDA));
      const order = holdTheFord(told), { decision } = answer(s, order);
      // `because` names the three heaviest reasons (people.md 17), so the point for the price may be missing there. It shows in what she does.
      const why = decision.because.map((b) => `${b.kind} ${b.weight}`).join(', ');
      expect([decision.does, crosses(s, RADDA, sure(order.say), decision)], `Her reasons: ${why}`).toEqual([does, over]);
    });
  }

  proof('If her price is not paid, Radda refuses once more', () => {
    expect(answer(refused(later(rolls())), holdTheFord()).decision.does).toBe('refuses'); // people.md 6: only "given, it adds one point"
  });

  proof('Bredo at the same ford stays, even if nobody forbade it', () => {
    const s = later();
    expect(crosses(s, BREDO, sentence('hold', { about: FORD, left: GAPS }))).toBe(false); // people.md 18: his leaning is -2
  });

  proof('A meal mends an injury of Radda and none of Bredo', () => {
    const open = (code: string): Int => {
      const s = stage({ [VALE]: { code, stance: { sentence: 'bad', injuries: ['f:wrong'] } } });
      return read(s, VALE, supper(s, VALE)).stance.injuries.filter((i) => i.repairedBy === null).length;
    };
    expect([open('SEE-CDHN'), open('LSI-NHDC-L')]).toEqual([0, 1]); // people.md 18, second way
  });

  proof('Only an evening mends: no meal as the company of somebody else, and none in a week whose evening is spent', () => {
    const open = (to: PersonId[], next: Int): Int => {
      const s = stage({ [VALE]: { code: 'SEE-CDHN', stance: { sentence: 'bad', injuries: ['f:wrong'] } }, [KETH]: {} });
      s.slices.time.evening = next; // time-and-trouble.md 3: `time.evening` says when the next begins.
      if (next > 0) happen(s, act('see', { to: KETH, venue: 'table', at: HOUSE }), { at: next - 7 * DAY, charges: [charge('R+1 gave', [KETH])] }); // It was Keth's.
      return read(s, VALE, happen(s, act('see', { to, venue: 'table', at: HOUSE }))).stance.injuries.filter((i) => i.repairedBy === null).length;
    };
    // people.md 6: a meal is an evening at the table. time-and-trouble.md 3: "Only an evening mends by a meal."
    expect({ hers: open([VALE], 0), company: open([KETH, VALE], 0), spent: open([VALE], day(403)) }).toEqual({ hers: 0, company: 1, spent: 1 });
  });

  proof('When you spare Brold, the sentence Bredo has about you turns', () => {
    const s = later(), r = read(s, BREDO, spare(s));
    expect(r).toMatchObject({ as: 'sign-of-you', step: -1 });
    expect(r.because[0]).toMatchObject({ fn: 'L', weight: -3 }); // people.md 18: L-2, loudness 14, the other half
    expect(r.stance.sentence.line).toMatch(/^sentence\.L1\.bad/);
  });

  proof('When Corrow sees Brold spared, the spears return to rung 2', () => {
    const s = later();
    reaches(s, CORROW, spare(s));
    // people.md 18, first way. Section 11 lifts to 1 whoever is near to you or alone with you, and does not say what the same deed does for all others.
    expect(spears(s).map((x) => x.rung), 'The rung of his spears after he has seen it').toEqual([2]);
  });

  proof('On rung 2 Corrow tells you if you ask him alone at his table, and on rung 3 he does not', () => {
    const tells = (rung: 2 | 3): boolean => {
      const s = later();
      sure(spears(s)[0]).rung = rung;
      const { does, hides } = answer(s, act('ask', { to: CORROW, venue: 'table', at: 'l:low-ferry/corrow', about: 'f:spears' })).decision;
      return hides === null && ['as-you-would', 'own-way', 'usual'].includes(does);
    };
    expect([tells(2), tells(3)]).toEqual([true, false]); // people.md 18, first way, and 11
  });
});

// ------------------------------------------------------------------ 4. The verbs

/**
 * What an act must be made of, as people.md 4 writes it. Without "on" or "shown" it is on Radda. "#" names the act id, where the text or the name in
 * `ReadyAct` leaves no doubt. An id or a `good` that a row does not name is let pass. If the list ends with "…", there may be more.
 */
interface Row { says: string; does: Act; gives: string[]; who?: Record<PersonId, Somebody>; world?: World; first?: (s: State) => void }
/** Done to Radda in the hall, with one witness. */
const to = (verb: Verb, more: Partial<Act> = {}): Act => act(verb, { to: RADDA, before: one, ...more } as Parameters<typeof act>[1]);

/** `charge`, held to the limits of people.md 4 on every act of this file. */
function charges(a: Act, s: State): Charge[] {
  const got = mind().api.charge(a, s), of = got.flatMap((c) => c.on.map((p) => `${c.fn} on ${p}`));
  expect(got.length).toBeLessThanOrEqual(6); // people.md 4: six at most
  expect(of).toEqual([...new Set(of)]); // people.md 4: for one reader one per function
  for (const c of got) if (c.on.length === 0) expect(c.mode).toBe(c.harm ? 'pressed' : 'gave'); // people.md 4: the mode of what is only shown
  return got;
}
function check(rows: readonly Row[]): void {
  for (const { says, does, gives, who, world, first } of rows) {
    proof(says, () => {
      const s = stage({ [RADDA]: {}, [KETH]: {}, [TESKE]: {}, [VALE]: {}, [WIDOW]: {}, ...who }, world);
      first?.(s);
      const want = gives.filter((x) => x !== '…').map((x) => (/ on | shown/.test(x) ? x : x.replace(/( #.*)?$/, ' on p:radda$1')));
      const got = charges(does, s).map((c) => [`${written(c)} #${c.act}`, written(c), written(c).replace(' good', '')].find((x) => want.includes(x)) ?? written(c));
      const all = `It gives ${got.join(' | ') || 'nothing'}`;
      if (gives.includes('…')) expect(got, all).toEqual(expect.arrayContaining(want));
      else expect(got.sort(), all).toEqual(want.sort());
    });
  }
}

const JUDGE = 'j:judge@l:town';
const judges = { [RADDA]: { post: 'judge' } }, steward = { [RADDA]: { post: 'steward' } };
const grain = (n: Int, who: PersonId | PlaceId = RADDA): Goal => goal('gets', who, 's:grain', { n });
const silver = (n: Int, who: PersonId | PlaceId = RADDA): Goal => goal('gets', who, 's:silver', { n });
/** A reason in grain: S-1 gave. */
const why = grain(100, TOWN);
/** Somebody has robbed the widow, or worse: `size` is the largest charge of the deed. */
const deed = (by: PersonId, size: Charge['size'] = 2) => (s: State): void => {
  const harm = { ...charge('S-1 pressed', [WIDOW], { harm: true }), size };
  fact(s, 'raid.done', { id: 'f:deed', by, who: [WIDOW], charges: [harm], data: { of: null, took: { grain: 10 } } });
};
// These two carry the charges that people.md 4 gives to the facts of other teams.
const won = (by: PersonId) => (s: State): void => {
  fact(s, 'field.won', { id: 'f:won', by, charges: [charge('E+2 gave'), charge('F+2 gave')], data: { of: 'w:you', over: 'w:hill', men: [100, 90], lost: 3 } });
};
const near = (s: State): void => { fact(s, 'enemy-in-sight', { id: 'f:near', charges: [charge('F-3 pressed')], data: { of: 'w:hill', men: 300 } }); };
const bank = (s: State): void => { fact(s, 'work.done', { id: 'f:bank', data: { what: 'bank' } }); };
const omen = (s: State): void => { fact(s, 'omen', { id: 'f:omen' }); };
const vacant = (s: State): void => {
  s.slices.court.posts[JUDGE] = { id: JUDGE, of: 'w:you', at: [TOWN], job: 'judge', who: null, since: 0, givenBy: null, handedOver: null, unpaid: 0 };
};
/** people.md 4: `want` is what the judged lose, `give` what the wronged get back. */
const verdict = (want: Goal[], give: Goal[] = [], before: PersonId[] = [WIDOW]): Act => act('judge', { to: RADDA, before, about: 'f:deed', want, give });
const fine = goal('pays', RADDA, 's:silver', { n: 3 }), death = goal('dies', RADDA), noPost = goal('loses', RADDA, JUDGE);
const HILL: World = { places: { 'l:hill': { holder: 'p:drusk', answersTo: 'w:hill' } }, powers: { 'w:hill': { head: 'p:ormec' } } };
const muster = (about: PlaceId | PersonId): Act => to('call', { before: three, about, say: sentence('take', { about, at: TOWN, by: day(430) }) });

describe('charge, verb by verb', () => {
  // people.md 4, "Aims": the first at size 2, the second at size 1.
  const AIMS = 'hold F+ T+ · take F- P+ · open I+ R+ · bring P- S- · find-out I- T- · win-over E+ R+ · guard F+ T- · feed S- P- · build P+ L+ · count L+ P-'
    + ' · chase F- E- · escort R+ F+ · collect P- F- · settle R- S+ · govern L+ F+ · marry R+ S+ · raid P+ F- · burn S- F- · cross F- I+ · leave I+ R-'
    + ' · spend P+ S+ · promise R+ L+ · come-back S+ T+ · send-word T- L+ · decide-yourself I+ P+ · wake-me T- L+ · keep-from-me L+ S+';
  proof('An order asks for the two functions of its aim, and a reason adds its own', () => {
    const rows = AIMS.split(' · ').map((row) => row.split(' ') as [Aim, string, string]);
    // Grain gives S-1, unless the aim itself asks for S (people.md 4: the larger stands, and asked before gave).
    const want = rows.map(([aim, a, b]) => [aim, ...[`${a}2 asked`, `${b}1 asked`, ...(/S/.test(a + b) ? [] : ['S-1 gave'])].map((x) => `${x} on p:radda`).sort()]);
    const s = stage({ [RADDA]: {}, [KETH]: {} });
    expect(rows).toHaveLength(27);
    expect(rows.map(([aim]) => [aim, ...charges(to('order', { say: sentence(aim, { about: FORD, why, left: ['tellMe'] }) }), s).map(written).sort()])).toEqual(want);
  });

  // people.md 4, "Things". An offer counts as 1 until it is delivered.
  const THINGS: [Goal, string][] = [
    [grain(5000), 'S-'], [silver(5000), 'P+'], [goal('returns', BROLD), 'R+'], [goal('marries', RADDA, TESKE), 'R+'],
    ...([FORD, 'b:riders', JUDGE] as const).map((x): [Goal, string] => [goal('gets', RADDA, x), 'F+']), [goal('gets', RADDA, 's:hands', { n: 20 }), 'F+'],
    ...([['t:rest', 'S-'], ['t:health', 'S-'], ['t:freedom', 'I-'], ['t:seat', 'L+']] as const).map(([x, half]): [Goal, string] => [goal('gets', RADDA, x), half]),
  ];
  proof('Every thing has its function, and offered it counts as 1 however much it is', () => {
    const s = stage({ [RADDA]: {}, [KETH]: {}, [BROLD]: {}, [TESKE]: {} }, { bands: { 'b:riders': { captain: BROLD, at: FORD } } });
    expect(THINGS.map(([give]) => charges(to('offer', { give: [give] }), s).map(written))).toEqual(THINGS.map(([, half]) => [`${half}1 gave on p:radda`]));
  });

  const open = sentence('open', { about: FORD, left: ['why'] }), FORCED = ['I+2 asked', 'R+1 asked', 'F+2 gave flat #order_bare'];
  const room = sentence('build', { about: FORD, left: ['at', 'by', 'why'] });
  // UNCLEAR: it is not said which field of a `refuse` holds the thing. Here `about` and `want` both do: it is what they wanted of you.
  const refuse = (say: Sentence | null = null): Act => to('refuse', { about: 's:grain', want: [grain(10)], say });
  const CALLED = ['F+2 asked', 'E+2 gave'], gaveIn = to('yield', { to: ['p:ormec'], about: FORD, give: [goal('gets', 'p:ormec', FORD)] });
  const rebuke = (before: PersonId[]): Act => to('tell', { before, about: 'f:deed' });
  const silent = (s: State): void => { deed(RADDA)(s); s.slices.mind.silences[RADDA] = [{ fact: 'f:deed', about: YOU, rung: 3, because: 'self' }]; };
  const FINED = ['L+1 pressed', 'P-2 pressed harm'], RIGHTED = 'L+2 gave on p:widow'; // people.md 4: a fine, and what the wronged have of it
  check([ // people.md 4, the table of verbs, row by row
    { says: 'An order without a why also uses your will on them', does: to('order', { say: open }), gives: FORCED },
    { says: 'An order brought by a rider weighs the same', does: to('send-rider', { say: open }), gives: FORCED },
    { says: 'An order without a sentence asks for its wish at 1', does: to('order', { want: [grain(5, YOU)] }), gives: ['S-1 asked', 'F+2 gave flat #order_bare'] },
    { says: 'Three parts left open give room, and no will', does: to('order', { say: room }), gives: ['P+2 asked', 'L+1 asked', 'I+1 gave #order_open'] },
    { says: 'A question asks for its subject', does: to('ask', { about: 's:grain' }), gives: ['S-1 asked'] },
    { says: 'A question put alone also asks for trust', does: to('ask', { about: 's:grain', before: [] }), gives: ['S-1 asked', 'R+1 asked'] },
    { says: 'What an offer wants is asked', does: to('offer', { give: [grain(9)], want: [silver(3, YOU)] }), gives: ['S-1 gave', 'P+1 asked'] },
    { says: 'A promise made alone gives the thing and R+1', does: to('promise', { before: [], give: [grain(9)] }), gives: ['S-1 gave', 'R+1 gave'] },
    { says: 'A promise made before others gives R+2', does: to('promise', { before: three, give: [grain(9)] }), gives: ['S-1 gave', 'R+2 gave', 'E+1 gave shown'] },
    { says: 'An oath adds open feeling', does: to('swear', { before: three, give: [grain(9)] }), gives: ['S-1 gave', 'R+2 gave', 'E+1 gave', '…'] },
    { says: 'A threat is force', does: to('threaten'), gives: ['F-3 pressed #threatened'] },
    { says: 'A refusal without a reason harms', does: refuse(), gives: ['S-1 pressed harm'] },
    { says: 'A refusal with a reason does not harm', does: refuse(sentence('feed', { why: silver(5, YOU) })), gives: ['S-1 pressed', 'P+1 gave'] },
    { says: 'A refusal of what they want counts as 2', does: refuse(), who: { [RADDA]: { card: { want: grain(10) } } }, gives: ['S-2 pressed harm'] },
    { says: 'So does one of what they would settle for', does: refuse(), who: { [RADDA]: { card: { settlesFor: grain(10) } } }, gives: ['S-2 pressed harm'] },
    // UNCLEAR: nothing says how good news, a wrong and a danger are told apart. Here `about` is a fact of which there is little doubt.
    { says: 'Good news gives E+1', does: to('tell', { about: 'f:won' }), first: won(YOU), gives: ['E+1 gave'] },
    { says: 'News of a danger gives T-1', does: to('tell', { about: 'f:near' }), first: near, gives: ['T-1 gave'] },
    { says: 'News of a wrong gives E-1', does: to('tell', { about: 'f:deed' }), first: deed(VALE), gives: ['E-1 gave'] },
    { says: 'A fault of theirs told alone is flat', does: rebuke([]), first: deed(RADDA), gives: ['R-2 gave flat #rebuke_private'] },
    { says: 'Told before others it harms', does: rebuke(three), first: deed(RADDA), gives: ['F-2 pressed harm #rebuke_public', 'E-2 pressed harm shown'] },
    { says: 'Armed men are shown as force', does: to('show', { about: 'b:guard' }), world: { bands: { 'b:guard': { captain: KETH } } }, gives: ['F+2 pressed'] },
    { says: 'Finished work is shown as P-1', does: to('show', { about: 'f:bank' }), first: bank, gives: ['P-1 gave'] },
    { says: 'Anything else is shown as itself', does: to('show', { about: 's:grain' }), gives: ['S-1 gave'] },
    { says: 'A visit gives R+1', does: to('see'), gives: ['R+1 gave'] },
    { says: 'So does going to somebody', does: to('go', { venue: 'road', at: FORD }), who: { [RADDA]: { at: FORD } }, gives: ['R+1 gave'] },
    // time-and-trouble.md 3: one evening in seven days, and `time.evening` says when the next begins.
    { says: 'A visit that is no evening gives nothing', does: to('see'), first: (s) => { s.slices.time.evening = day(403); }, gives: [] },
    { says: 'The evening is that of whoever is named first', does: to('see', { to: [RADDA, KETH], venue: 'road', at: FORD, before: [] }), gives: ['R+1 gave'] },
    { says: 'A look at the stores presses their steward', does: to('see', { about: 's:grain' }), who: steward, gives: ['R+1 gave', 'L+1 pressed #inspected'] },
    { says: 'Waiting is read by nobody', does: act('wait'), gives: [] },
    { says: 'A post that nobody else wanted passes over nobody', does: to('appoint', { about: JUDGE }), first: vacant, gives: ['L+2 gave'] },
    {
      // UNCLEAR: whether somebody `gets` or `holds` the post they want. Here they want to get it.
      says: 'Whoever wanted the post is passed over, and their friends are not', does: to('appoint', { before: [KETH, TESKE], about: JUDGE }), first: vacant,
      who: { [KETH]: { card: { want: goal('gets', KETH, JUDGE) } }, [TESKE]: { card: { caresFor: [KETH] } } },
      gives: ['L+2 gave', 'F-1 pressed harm on p:keth #passed_over'],
    },
    { says: 'A post taken away harms', does: to('dismiss', { about: JUDGE }), who: judges, gives: ['L-3 pressed harm'] },
    // Nearer is nearer to the middle stool, the fourth.
    { says: 'A nearer seat gives L+1', does: to('seat', { about: 'j:seat-3' }), who: { [RADDA]: { seat: 1 } }, gives: ['L+1 gave'] },
    { says: 'A seat further off harms', does: to('seat', { about: 'j:seat-1' }), who: { [RADDA]: { seat: 5 } }, gives: ['L-1 pressed harm'] },
    { says: 'A seat as near as before is nothing', does: to('seat', { about: 'j:seat-6' }), who: { [RADDA]: { seat: 2 } }, gives: [] },
    { says: 'A fine is a judgement of size 1, and takes goods', does: verdict([fine]), first: deed(RADDA), gives: [...FINED, RIGHTED] },
    {
      // She pays it herself, so it costs you nothing.
      says: 'What the wronged get back stands in the place of L+2', does: verdict([goal('pays', RADDA, 's:grain', { n: 10 })], [grain(10, WIDOW)]),
      first: deed(RADDA), gives: [...FINED, 'S-2 gave on p:widow'],
    },
    { says: 'Death for a theft is larger than the deed, and harms', does: verdict([death]), first: deed(RADDA), gives: ['L+3 pressed harm', RIGHTED, '…'] },
    { says: 'Death for a deed of size 3 is not', does: verdict([death]), first: deed(RADDA, 3), gives: ['L+3 pressed', RIGHTED, '…'] },
    { says: 'A post taken by judgement is F-2', does: verdict([noPost], [], []), who: judges, first: deed(RADDA), gives: ['L+2 pressed', 'F-2 pressed harm', RIGHTED] },
    {
      says: 'It is F-3 only before their own people, and a stranger from another town is none', does: verdict([noPost], [], one), first: deed(RADDA),
      who: { ...judges, [KETH]: { people: 'n:hill', home: 'l:hill/keth' } }, gives: ['L+2 pressed', 'F-2 pressed harm', RIGHTED],
    },
    { says: 'To spare somebody gives R+3, and presses the wronged', does: verdict([]), first: deed(RADDA), gives: ['R+3 gave', 'L-2 pressed on p:widow'] },
    { says: 'To say what an omen means only touches T', does: to('name', { about: 'f:omen' }), first: omen, gives: ['T 1 gave'] },
    // UNCLEAR: it is not said whether whoever did the deed stands in `on` too. Here she did it herself.
    { says: 'To say what a deed of theirs was for gives E+1', does: to('name', { about: 'f:won' }), first: won(RADDA), gives: ['E+1 gave'] },
    // The size on the enemy is that of war.md 2: one place 1, its holder and their ruler; one ruler 2.
    { says: 'A call for one place presses its holder and their ruler at 1', does: muster('l:hill'), world: HILL, gives: [...CALLED, 'F-1 pressed on p:drusk p:ormec', '…'] },
    { says: 'A call against one ruler presses them at 2', does: muster('p:ormec'), world: HILL, gives: [...CALLED, 'F-2 pressed on p:ormec', '…'] },
    { says: 'Whoever yields gives what was pressed for, at 2', does: gaveIn, world: HILL, gives: ['F+2 gave on p:ormec', '…'] },
  ]);

  proof('An oath sworn alone gives R+1, and nothing more but its open feeling', () => {
    const got = charges(to('swear', { before: [], give: [grain(9)] }), stage({ [RADDA]: {}, [KETH]: {} })).map(written).sort();
    // UNCLEAR: "alone: no E charge" (people.md 4) may take the E+1 of an oath away, or only say that being alone adds none. So it may be there or not.
    expect(got.filter((x) => x !== 'E+1 gave on p:radda'), got.join(' | ')).toEqual(['R+1 gave on p:radda', 'S-1 gave on p:radda']);
  });

  proof('A fault told alone is no rebuke if it is the very thing they are silent on', () => {
    const s = stage({ [RADDA]: {}, [KETH]: {}, [WIDOW]: {} });
    silent(s);
    const got = charges(rebuke([]), s); // people.md 4, `tell`: it is the opener of section 11. What it is made of instead is not said.
    expect(got.filter((c) => (c.fn === 'R' && c.sign < 0) || c.act === 'rebuke_private' || c.harm || c.flat).map(written)).toEqual([]);
  });

  proof('Somebody who asked to go is not harmed by their dismissal', () => {
    const s = stage({ [RADDA]: { post: 'judge' }, [KETH]: {} });
    const asked = happen(s, act('ask', { by: RADDA, to: YOU, about: JUDGE, want: [goal('holds', RADDA, JUDGE, { not: true })] }), { charges: [] });
    expect(charges(to('dismiss', { about: JUDGE, cause: [asked.id] }), s).filter((c) => c.harm)).toEqual([]); // people.md 4, `dismiss`
  });

  proof('In the field each of the five acts has its own charge for whoever sees it', () => {
    const FIELD = { stand: 'F+1 gave', ride: 'F-1 gave', loose: 'F+2 asked', shout: 'E+1 gave', 'break-off': 'T-1 gave' }; // people.md 4
    // UNCLEAR: "the bands who see it" are people in `on`. Here their captain, who is also in `to`.
    const here = { at: FORD }, world: World = { bands: { 'b:hers': { captain: RADDA, at: FORD } }, powers: { 'w:hill': {} } };
    const s = stage({ [RADDA]: here, [KETH]: here, 'p:drusk': here }, world);
    battle(s, RADDA, 'line', null, ['b:hers']);
    const got = Object.keys(FIELD).map((verb) => [verb, charges(to(verb as Verb, { at: FORD, about: 'x:middle' }), s)
      .filter((c) => c.on.includes(RADDA)).map((c) => written({ ...c, on: [] }).replace(' shown', '')).join(', ')]);
    expect(Object.fromEntries(got)).toEqual(FIELD);
  });
});

// ------------------------------------------------------------------ 5. The circumstances

describe('charge, by the circumstances', () => {
  type Parts = Parameters<typeof sentence>[1];
  // One part is left open, so that nobody can take it for a sentence with every part filled.
  const order = (aim: Aim, parts: Parts = {}, more: Partial<Act> = {}): Act =>
    to('order', { say: sentence(aim, { about: FORD, why, left: ['tellMe'], ...parts }), ...more });
  const doNot: Sentence['doNot'] = { aim: 'cross', about: null };
  const ifThen: Sentence['ifThen'] = { sign: goal('comes', 'w:hill', FORD), then: 'send-word' };
  const full: Parts = { at: FORD, by: day(430), means: { people: [KETH] }, doNot, ifThen, tellMe: 'when-done' };
  const unsaid = (aim: Aim): Act => to('order', { say: sentence(aim, { about: FORD, left: ['why'] }) });
  const HELD = ['F+2 asked', 'T+1 asked', 'S-1 gave']; // people.md 4: to hold, for a reason in grain
  check([ // people.md 4, the table of circumstances
    { says: 'Three others present add E+1, shown', does: order('hold', {}, { before: three }), gives: [...HELD, 'E+1 gave shown'] },
    { says: 'Two others present add nothing', does: order('hold', {}, { before: [KETH, TESKE] }), gives: HELD },
    {
      says: 'A judgement larger than the deed, before others, is shown as harm', does: verdict([noPost], [], [WIDOW, KETH, TESKE]),
      who: judges, first: deed(RADDA, 1), gives: ['L+2 pressed harm', 'L+2 gave on p:widow', 'E-2 pressed harm shown', '…'],
    },
    {
      says: 'What hurts somebody they care for harms them too', does: to('tell', { to: [KETH], before: [RADDA, TESKE, VALE], about: 'f:deed' }), first: deed(KETH),
      who: { [RADDA]: { card: { caresFor: [KETH] } } },
      gives: ['F-2 pressed harm on p:keth #rebuke_public', 'R-2 pressed harm #friend_harmed', 'E-2 pressed harm shown'],
    },
    {
      says: 'Where the hurt is of size 1, so is theirs', does: to('refuse', { to: [KETH], before: [RADDA], about: 's:grain', want: [grain(10, KETH)] }),
      who: { [RADDA]: { card: { caresFor: [KETH] } } }, gives: ['S-1 pressed harm on p:keth', 'R-1 pressed harm #friend_harmed'],
    },
    {
      says: 'A date brought forward presses them for time', does: order('build', { by: day(410) }),
      first: (s) => { happen(s, order('build', { by: day(430) }), { at: day(399), charges: [] }); },
      gives: ['P+2 asked', 'L+1 asked', 'S-1 gave', 'T-2 pressed #rushed'],
    },
    { says: 'A limit presses L+1', does: order('hold', { doNot }), gives: [...HELD, 'L+1 pressed'] },
    { says: 'A sentence with every part filled presses L+2', does: order('hold', full), gives: [...HELD, 'L+2 pressed'] },
    // An evening may count as a visible cost, because a meal can mend (people.md 6). Then there is more.
    { says: 'A visit over food adds S-1', does: to('see', { venue: 'table', at: HOUSE }), gives: ['R+1 gave', 'S-1 gave', '…'] },
    {
      // UNCLEAR: it is not said who has a right to know, nor what is late. Here she was robbed herself, forty days ago, and you have known it since.
      says: 'What happened to them, told weeks late, presses R-1', does: to('tell', { about: 'f:raid' }), gives: ['R-1 pressed', '…'],
      first: (s) => {
        const took = charge('P-2 pressed', [RADDA], { harm: true });
        fact(s, 'raid.done', { id: 'f:raid', at: day(360), by: VALE, who: [RADDA], seenBy: [YOU], charges: [took], data: { of: null, took: { silver: 20 } } });
      },
    },
    {
      // UNCLEAR: it is not said how a room shows its armed men. Here a band and its captain stand on that very spot, and the act names them in `means`.
      says: 'Armed men in the room press F-1', gives: ['S-1 asked', 'F-1 pressed'],
      does: to('ask', { at: 'l:town/hall', about: 's:grain', say: sentence('bring', { about: 's:grain', means: { bands: ['b:guard'] } }) }),
      who: { [KETH]: { at: 'l:town/hall' } }, world: { bands: { 'b:guard': { captain: KETH, at: 'l:town/hall' } } },
    },
    // people.md 4: for one reader one per function, the larger, and on a tie pressed before asked before gave.
    { says: 'Of two charges in one function the larger stands', does: unsaid('escort'), gives: ['R+2 asked', 'F+2 gave flat #order_bare'] },
    { says: 'On a tie what is asked stands before what is given', does: unsaid('hold'), gives: ['F+2 asked', 'T+1 asked'] },
    { says: 'On a tie what is pressed stands before what is asked', does: order('govern', full), gives: ['L+2 pressed', 'F+1 asked', 'S-1 gave'] },
  ]);

  proof('An act with more to it keeps six charges', () => {
    const s = stage({ [RADDA]: {}, [KETH]: {}, [TESKE]: {}, [VALE]: {} }, { bands: { 'b:guard': { captain: KETH } } });
    const five = [grain(9), silver(3), goal('gets', RADDA, 'b:guard'), goal('gets', RADDA, 't:seat'), goal('gets', RADDA, 't:freedom')];
    expect(charges(to('swear', { before: three, give: five }), s)).toHaveLength(6); // people.md 4: S, P, F, L, I, and R+2 and E+1 for the oath make seven
  });
});

// ------------------------------------------------------------------ 6. Sizes

describe('the size of a gift', () => {
  // people.md 4: 1 is less than a month's use, 2 up to a season's, 3 above. Ten households for whoever holds a place, leads men or heads a power.
  // A household uses 13 silver in ten months, and four sacks count as one silver, also after a bad cut: 5.2 sacks a month, 15.6 a season.
  const ten = { grain: [50, 53, 160], silver: [12, 13, 40] };
  const SIZES: { of: string; world?: World; whose?: PlaceId; grain: Int[]; silver?: Int[] }[] = [
    { of: 'a household', grain: [4, 14, 16] },
    { of: 'whoever holds a place', world: { places: { 'l:hill': { holder: RADDA } } }, ...ten },
    { of: 'whoever leads men', world: { bands: { 'b:riders': { captain: RADDA } } }, ...ten },
    { of: 'whoever heads a power', world: { powers: { 'w:hill': { head: RADDA } } }, ...ten },
    { of: 'a place of 400 households', world: { places: { 'l:hill': { holder: RADDA, households: 400 } } }, whose: 'l:hill', grain: [2000, 6200, 6300] },
  ];
  for (const { of, world, whose = RADDA, ...n } of SIZES) {
    proof(`A gift to ${of} is measured by what they use`, () => {
      const s = stage({ [RADDA]: {}, [KETH]: {} }, world);
      sure(s.slices.land.sky[0]).harvest = 60;
      const size = (thing: Goal, fn: Charge['fn']): Int | undefined =>
        charges(to('share', { give: [thing] }), s).find((c) => c.fn === fn && c.on.includes(RADDA))?.size;
      expect(n.grain.map((x) => size(grain(x, whose), 'S'))).toEqual([1, 2, 3]);
      if (n.silver) expect(n.silver.map((x) => size(silver(x, whose), 'P'))).toEqual([1, 2, 3]);
    });
  }

  proof('Whoever gets less than half of what the others get is harmed, and nobody else', () => {
    const s = stage({ [RADDA]: {}, [KETH]: {}, [TESKE]: {} }), all: PersonId[] = [RADDA, KETH, TESKE];
    const shares = (last: Int): string[][] => {
      const got = charges(act('share', { to: all, give: [grain(12), grain(12, KETH), grain(last, TESKE)] }), s);
      return all.map((p) => got.filter((c) => c.on.includes(p)).map((c) => written({ ...c, on: [] }).replace(' good', '')).sort());
    };
    expect(shares(3)).toEqual([['S-2 gave shown'], ['S-2 gave shown'], ['P-2 pressed harm shown', 'S-1 gave shown']]); // people.md 4, `share`
    expect(shares(8)).toEqual([['S-2 gave shown'], ['S-2 gave shown'], ['S-2 gave shown']]);
  });
});
