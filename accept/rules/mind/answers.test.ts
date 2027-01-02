/**
 * What people answer when something is asked of them (people.md 6), and how they fill what was left open (people.md 7, and 21, step 3).
 * It is always Radda who is asked. Her life stays the same and her code changes, so a difference comes from the code or from what happened.
 * The worked example of (18) has a file of its own. Numbers in brackets are sections of people.md, TT is time-and-trouble.md.
 */
import { describe, expect } from 'vitest';
import type {
  Act, Aim, Card, Charge, Code, Decision, Fact, FactId, FieldPart, Fn, Gap, Goal, Int, Letter, PersonId, PlaceId, PowerId, ReasonKind, Sentence, SociType, State, VowId,
} from '@holds/contracts';
import {
  act, answer, charge, codes, copy, ctx, DAY, day, dice, exchange, fact, FNS, GAPS, goal, happen, HOUSE, layers, live, mind, POSTS, postKind, proof, read, sample,
  sentence, share, stage, stanceOf, TOWN, TYPES, withStrain, YOU,
} from './stage.ts';
import type { Mind, Somebody, World } from './stage.ts';

const RADDA: PersonId = 'p:radda', BREDO: PersonId = 'p:bredo', OSHENNE: PersonId = 'p:oshenne', CORROW: PersonId = 'p:corrow', BROLD: PersonId = 'p:brold';
const DRUSK: PersonId = 'p:drusk', UNCLE: PersonId = 'p:uncle', HILL: PlaceId = 'l:hill', MILL: PlaceId = 'l:town/mill', FORD: PlaceId = 'l:ford', CAMP: PlaceId = 'l:ford/far-camp';
const upTo = (n: Int): Int[] => Array.from({ length: n }, (_, i) => i);
const total = (list: readonly Int[]): Int => list.reduce((a, b) => a + b, 0);

// ------------------------------------------------------------------ 1. What is asked
/** What she wants, what she would settle for, and something else. You could give all three. */
const RIDERS = goal('gets', RADDA, 'b:riders'), SACKS = goal('gets', RADDA, 's:grain', { n: 10 }), SILVER = goal('gets', RADDA, 's:silver', { n: 5 });
const WHY = goal('gets', TOWN, 's:grain', { n: 100 });
/** A piece of a scene: something in her life, in the act or in the world, and what has happened before. */
interface Piece {
  who?: Somebody; others?: Record<PersonId, Somebody>; world?: World; say?: Partial<Sentence>; act?: Partial<Omit<Act, 'to' | 'give' | 'want'>>;
  give?: Goal[]; want?: Goal[]; first?: (s: State, a: Act) => void;
}
/** You ask her to build at the mill in the town, and say why. She has no post, no part in your household and nothing against it. */
function scene(...pieces: Piece[]): { s: State; a: Act } {
  let who: Somebody = {}, others = {}, world: World = {}, say = sentence('build', { about: MILL, at: MILL, why: WHY }), more = {};
  for (const p of pieces) {
    who = { ...who, ...p.who, card: { settlesFor: SACKS, ...who.card, ...p.who?.card }, stance: { ...who.stance, ...p.who?.stance } };
    world = { places: { ...world.places, ...p.world?.places }, powers: { ...world.powers, ...p.world?.powers }, bands: { ...world.bands, ...p.world?.bands } };
    [others, say, more] = [{ ...others, ...p.others }, { ...say, ...p.say }, { ...more, ...p.act }];
  }
  const a = act('order', { to: RADDA, say, ...more, give: pieces.flatMap((p) => p.give ?? []), want: pieces.flatMap((p) => p.want ?? []) });
  // Your riders stand elsewhere, so nobody faces anybody in the hall.
  const s = stage({ [RADDA]: who, [BREDO]: {}, [OSHENNE]: {}, [CORROW]: {}, [BROLD]: {}, [UNCLE]: {}, ...others },
    { places: { [HILL]: {}, ...world.places }, powers: { ...world.powers }, bands: { 'b:riders': { captain: YOU, at: HILL }, ...world.bands } });
  for (const p of pieces) p.first?.(s, a);
  return { s, a };
}
/** To build lies on the eye of these two (TT 5, eighth place). Asked for it they say yes gladly and do it badly (6), so the scene cannot weigh anything with them. */
const GLAD: readonly SociType[] = ['LII', 'LSI'];
const weighs = (n: Int): Code[] => sample(4 * n).filter((code) => !GLAD.includes(layers(code).type)).slice(0, n);
type Step = -1 | 0 | 1;
/** She has heard it, and it landed with this step. What else a reading does to her is measured in layers.test.ts, and left out here. */
const land = (s: State, a: Act, step: Step = 0, m: Mind = mind()): void => { s.slices.mind.landed[RADDA] = { fact: happen(s, a, {}, m).id, step }; };
function asked(pieces: Piece[], step: Step = 0, m: Mind = mind()): Decision {
  const { s, a } = scene(...pieces);
  land(s, a, step, m);
  return m.api.decide(RADDA, a, s);
}
const weight = (d: Decision, kind: ReasonKind): Int => d.because.find((r) => r.kind === kind)?.weight ?? 0;

// ------------------------------------------------------------------ 2. The reasons
const PRO = ['want', 'owed', 'kept-word', 'trusted-agrees', 'others-will', 'sentence-good'] as const;
const CON = ['fear', 'injury', 'broken-word', 'hurts-loved', 'others-punished', 'sentence-bad'] as const;
type Kind = (typeof PRO)[number] | (typeof CON)[number];
const KINDS: readonly Kind[] = [...PRO, ...CON];
/** Somebody was asked for the same the day before, and she heard the answer. */
const said = (who: PersonId, does: Decision['does']) => (s: State, a: Act): void => {
  const at = s.slices.time.now - DAY, same: Act = { ...a, to: [who], before: [RADDA] }, { id } = happen(s, same, { at, charges: [] });
  fact(s, 'answered', { at, by: who, who: [YOU], act: same, cause: [id], seenBy: [who, YOU, RADDA], data: { does, asksFor: null } });
};
/** A promise of yours and what became of it, with the charges of (4), "your word". */
const word = (became: 'kept' | 'broken' | 'released', { at = day(300), to = RADDA, hurt = true } = {}) => (s: State): FactId => {
  const f = happen(s, act('promise', { to, before: [RADDA], give: [goal('gets', to, 's:grain', { n: 30 })] }), { at: at - 20 * DAY, charges: [] });
  const { vow } = f.data as { vow: VowId }, more = { by: YOU, who: [to], seenBy: [YOU, to, RADDA], data: { vow }, cause: [f.id] };
  const kept = hurt ? [charge('R+3 gave', [to], { good: true, act: 'word_kept_at_cost' }), charge('L+1 gave')] : [charge('R+1 gave', [to])];
  const broken = [charge('R-3 pressed', [to], { harm: true, act: 'word_broken' }), charge('L-2 gave')];
  s.slices.court.vows[vow]!.state = became;
  if (became === 'released') fact(s, 'vow.released', { ...more, at: at + DAY });
  return fact(s, became === 'kept' ? 'vow.kept' : 'vow.broken', { ...more, at, charges: became === 'kept' ? kept : broken }).id;
};
/** You told her that an enemy comes, and nobody has. `Act.claims` makes a forecast (4), and the stage writes none for a `tell`, so it is written here. */
const forecast = (state: 'open' | 'broken') => (s: State): void => {
  const f = happen(s, act('tell', { to: RADDA, claims: goal('comes', 'w:hill', TOWN) }), { at: day(300), charges: [] }), vow: VowId = 'v:forecast';
  s.slices.court.vows[vow] = { id: vow, kind: 'forecast', by: YOU, to: [RADDA], words: f.act!, heard: [YOU, RADDA], due: day(330), state };
  if (state === 'broken') fact(s, 'vow.broken', { at: day(331), by: YOU, who: [RADDA], cause: [f.id], data: { vow }, charges: [charge('R-3 pressed', [RADDA], { harm: true, act: 'word_broken' })] });
};
/** She saw somebody judged for the same as is asked of her now, or for something else. UNCLEAR: nothing says what is "the same"; here aim and place are. */
const punished = (other?: Aim, who: PersonId = BREDO) => (s: State, a: Act): void => {
  const say = other ? sentence(other, { about: HILL, at: HILL }) : a.say!, at = day(350), did = act('go', { by: who, venue: 'road', at: say.at ?? HILL, say });
  const done = fact(s, 'order.done', { at, by: who, who: [YOU], act: did, seenBy: [YOU, who, RADDA], data: { aim: say.aim } });
  const judged = act('judge', { to: who, before: [RADDA], about: done.id, cause: [done.id], want: [goal('loses', who, 's:silver', { n: 9 })] });
  const f = happen(s, judged, { at: at + DAY, charges: [charge('L+2 pressed', [who], { harm: true }), charge('P-2 pressed', [who], { harm: true })] });
  stanceOf(s, RADDA).seenDoneToOthers.push(f.id);
};
const LOSS = goal('loses', RADDA, 'l:town/radda'), DEATH = goal('dies', BROLD);
/**
 * What makes each of the twelve reasons hold, and nothing else with it, and the functions of which a strong one doubles it (6).
 * UNCLEAR: for most of them no field is named, so each says it in every way there is.
 */
const HOLDS: Record<Kind, Piece & { heavy: string }> = {
  want: { heavy: 'PI', who: { card: { want: RIDERS } }, give: [RIDERS] },
  owed: { heavy: 'LR', who: { stance: { owes: [{ fact: 'f:gift', size: 3 }] } } },
  'kept-word': { heavy: 'RL', give: [SILVER], first: word('kept') },
  'trusted-agrees': { heavy: 'RS', who: { card: { trusts: [BREDO] } }, first: said(BREDO, 'as-you-would') },
  'others-will': { heavy: 'ES', who: { card: { watches: [OSHENNE, CORROW] } }, first: (s, a) => { for (const p of [OSHENNE, CORROW]) said(p, 'as-you-would')(s, a); } },
  'sentence-good': { heavy: 'EFT', who: { stance: { sentence: 'good' } } },
  fear: { heavy: 'TS', who: { card: { fear: LOSS } }, want: [LOSS] },
  injury: { heavy: 'F', who: { stance: { injuries: ['f:hurt'] } } },
  'broken-word': { heavy: 'LR', first: word('broken') },
  'hurts-loved': { heavy: 'RS', who: { card: { caresFor: [BROLD] } }, say: { aim: 'take', about: BROLD }, want: [DEATH] },
  'others-punished': { heavy: 'TS', first: punished() },
  'sentence-bad': { heavy: 'FEL', who: { stance: { sentence: 'bad' } } },
};
const holds = (...kinds: Kind[]): Piece[] => kinds.map((k) => HOLDS[k]);
const coded = (code: Code, pro: Int = 50, con: Int = pro): Piece => ({ who: { code, card: { rolls: { pro, con, silence: 5 } } } });

const weighed = new Map<Code, Record<Kind, Int[]>>();
/** What each reason weighs when it stands alone, for each of the hundred rolls. */
function weights(code: Code): Record<Kind, Int[]> {
  const its = weighed.get(code) ?? Object.fromEntries(KINDS.map((kind) => {
    const { s, a } = scene(coded(code), HOLDS[kind]), card: Card = s.slices.mind.cards[RADDA]!;
    land(s, a);
    return [kind, upTo(100).map((roll) => { card.rolls = { pro: roll, con: roll, silence: 5 }; return weight(mind().api.decide(RADDA, a, s), kind); })];
  })) as Record<Kind, Int[]>;
  weighed.set(code, its);
  return its;
}
/** With these rolls none of those reasons counts double, so a sum can be told from the table alone. Null: this code has no such rolls. */
function plain(code: Code, kinds: readonly Kind[]): Piece | null {
  const [pro, con] = [PRO, CON].map((side) => upTo(100).findIndex((roll) => side.every((k) => !kinds.includes(k) || Math.abs(weights(code)[k][roll]!) < 2))) as [Int, Int];
  return pro < 0 || con < 0 ? null : coded(code, pro, con);
}
/** Lead, tool and brake of a type: what they reach for, and what they never do (17). */
const strong = (type: SociType): { lead: Fn; tool: Fn; brake: Fn } => {
  const { reachesFor, never } = mind().api.manner(RADDA, 'hall', stage({ [RADDA]: { code: `${type}-DCNH` } })).speaks;
  return { lead: reachesFor[0]!, tool: reachesFor[1]!, brake: never };
};
/** She heads "w:hill" and has come with hands of her own. UNCLEAR: (6) does not say where hands are seen; here they are bands standing at the spot. */
const facing = (ours: Int, theirs: Int, at: PlaceId = TOWN, behind: PersonId = BREDO, venue: Act['venue'] = 'hall'): Piece => ({
  world: { powers: { 'w:hill': { head: RADDA } }, bands: { ...(ours ? { 'b:guard': { captain: behind, men: ours, at } } : {}), 'b:hers': { of: 'w:hill', captain: RADDA, men: theirs, at } } },
  act: { verb: 'offer', at, venue, before: ours ? [behind] : [] },
});

describe('the reasons', () => {
  const NOT: [string, Kind, Piece][] = [ // (6), what each needs to hold
    ['a gift that is not what they want', 'want', { who: { card: { want: RIDERS } }, give: [SILVER] }],
    ['a debt smaller than the request', 'owed', { who: { stance: { owes: [{ fact: 'f:gift', size: 1 }] } } }], // An aim is asked at size 2 (4).
    ['a kept word, when this request does not rest on your word', 'kept-word', { first: word('kept') }],
    ['a word kept three years ago', 'kept-word', { give: [SILVER], first: word('kept', { at: day(400 - 3 * 360) }) }],
    ['a word that was easy to keep', 'kept-word', { give: [SILVER], first: word('kept', { hurt: false }) }],
    ['a trusted friend who refused', 'trusted-agrees', { who: { card: { trusts: [BREDO] } }, first: said(BREDO, 'refuses') }],
    ['somebody who agreed and whom they do not trust', 'trusted-agrees', { first: said(BREDO, 'as-you-would') }],
    ['one other who will go along', 'others-will', { who: { card: { watches: [OSHENNE, CORROW] } }, first: said(OSHENNE, 'as-you-would') }],
    ['a loss that is not what they fear', 'fear', { want: [LOSS] }],
    ['an injury that was repaired', 'injury', { who: { stance: { injuries: [{ fact: 'f:hurt', repairedBy: 'f:meal' }] } } }],
    ['a word from which they released you', 'broken-word', { first: word('released') }],
    ['a word broken to somebody else', 'broken-word', { first: word('broken', { to: OSHENNE }) }],
    ['a forecast that may still come true', 'broken-word', { first: forecast('open') }],
    ['a harm to somebody they do not care for', 'hurts-loved', { ...HOLDS['hurts-loved'], who: {} }],
    ['somebody punished for something else', 'others-punished', { first: punished('raid') }],
  ];
  const ALSO: [string, Kind, Piece][] = [ // Other ways to hold
    ['what they would settle for', 'want', { give: [SACKS] }], ['a forecast that proved false', 'broken-word', { first: forecast('broken') }],
    ['the post they want: `appoint` is put to them like an offer', 'want', { who: { card: { want: goal('holds', RADDA, 'j:works@l:town') } }, act: { verb: 'appoint', about: 'j:works@l:town', say: null } }],
  ];
  proof('Each of the twelve speaks for or against when it holds, and none when what it needs is missing', () => {
    for (const kind of KINDS) expect([kind, Math.sign(weight(asked([HOLDS[kind]]), kind))]).toEqual([kind, PRO.some((k) => k === kind) ? 1 : -1]);
    for (const [what, kind, piece] of ALSO) expect(Math.abs(weight(asked([piece]), kind)), what).toBeGreaterThan(0);
    for (const [what, kind, piece] of NOT) expect(weight(asked([piece]), kind), what).toBe(0);
  });

  proof('A reason counts one point, and with every roll one for and one against count two', () => { // (6)
    for (const code of weighs(16)) for (const side of [PRO, CON]) for (const roll of upTo(100)) {
      const its = side.map((kind) => Math.abs(weights(code)[kind][roll]!));
      expect([...its].sort().join(''), `${code}, roll ${roll}: ${side.map((k, i) => `${k} ${its[i]}`).join()}`).toBe('111112');
    }
  }, 60_000);
  proof('A reason counts double oftener with people in whom one of its functions is strong', () => {
    // (6). UNCLEAR: nothing says what makes a function strong. Here it is the strained one, which adds 3 to the ear everywhere (3).
    for (const kind of KINDS) {
      const [often, seldom] = [true, false].map((is) => share(sample(16).flatMap((code) =>
        FNS.filter((fn) => HOLDS[kind].heavy.includes(fn) === is).flatMap((fn) => weights(withStrain(code, fn))[kind])), (n) => Math.abs(n) === 2));
      expect(often, `${kind}: ${often} and ${seldom} in a hundred`).toBeGreaterThan(seldom!);
    }
  }, 60_000);
  proof('How it was asked adds its step, and says so with the loudest function if it tips the answer', () => { // (6)
    for (const type of TYPES.filter((x) => !GLAD.includes(x))) {
      // To build is P+2 and L+1, and the reason S-1 (4). Under a strained P the first is louder than anything else: 2 times 4 at least, against 4 at most (3).
      const [good, none, bad] = ([1, 0, -1] as const).map((step) => asked([coded(`${type}-NDHC-P`)], step)) as [Decision, Decision, Decision];
      expect([good.does, weight(none, 'manner'), bad.does], type).toEqual(['own-way', 0, 'refuses']); // The sum is 1 or -1, and courage 3.
      expect([good, bad].map((d) => d.because.find((r) => r.kind === 'manner')), type).toMatchObject([{ weight: 1, fn: 'P' }, { weight: -1, fn: 'P' }]);
    }
  });
  proof('Somebody who only wonders gets the same answer, and nothing in the world changes', () => { // (6)
    const same = sample(64).filter((code) => {
      const { s, a } = scene(coded(code)), other = happen(s, act('tell', { by: OSHENNE, to: RADDA }), { at: day(399), charges: [] });
      s.slices.mind.landed[RADDA] = { fact: other.id, step: 1 }; // The step of something else, which is none for this.
      const before = copy(s), wondered = mind().api.decide(RADDA, a, s);
      expect(s).toEqual(before);
      const { reading, decision } = answer(s, a), still = reading.as === 'nothing'; // Otherwise hearing it has changed what she holds about you.
      if (still) expect(decision.does, code).toBe(wondered.does);
      return still;
    });
    expect(same.length).toBeGreaterThan(10);
  });

  /** What `presence` weighs, for every code and roll the same, with so many of yours and of hers there. */
  const presence = (ours: Int, theirs: Int, at: PlaceId = TOWN, venue: Act['venue'] = 'hall'): string =>
    [...new Set(sample(4).flatMap((code) => [0, 50, 99].map((roll) => weight(asked([facing(ours, theirs, at, BREDO, venue), coded(code, roll)]), 'presence'))))].join();
  proof('Half as many more hands in sight are one point, never two, for either side, in a hall or at a gate', () => { // (6)
    // Whether you and the captains count as hands is not said. These numbers hold either way.
    for (const at of [TOWN, 'l:town/gate'] as const) for (const [ours, theirs, is] of [[30, 20, '1'], [29, 20, '0'], [20, 20, '0'], [20, 29, '0'], [20, 32, '-1'], [0, 20, '-1']] as const) {
      expect(presence(ours, theirs, at), `${ours} of yours and ${theirs} of hers`).toBe(is);
    }
  });
  proof('If you take somebody aside, those they have brought count from ten on, and before others also fewer', () => { // (6)
    // They stand in the yard with her, and so in sight: a band whose place is the whole town may be anywhere in it. Aside is the same spot at the table, as in
    // the worked night of screens.md, where six men speak against you in the hall and none of them once you have taken their speaker aside.
    // UNCLEAR: whether yours count too when you take her aside. So there are none of yours.
    const rows = [[0, 9, 'hall', '-1'], [4, 9, 'hall', '-1'], [0, 10, 'table', '-1'], [0, 9, 'table', '0'], [0, 6, 'table', '0']] as const;
    const got = rows.map(([ours, theirs, venue]) => presence(ours, theirs, 'l:town/yard', venue));
    expect(got, rows.map(([ours, theirs, venue], i) => `${venue}, ${ours} against ${theirs}: ${got[i]}`).join(' | ')).toEqual(rows.map((row) => row[3]));
  });
  proof('Somebody they trust, watch or care for who stands behind you counts as one who agrees', () => { // (6)
    for (const as of ['trusts', 'watches', 'caresFor'] as const) {
      const [there, away] = [20, 0].map((ours) => weight(asked([facing(ours, 20), { who: { card: { [as]: [BREDO] } } }]), 'trusted-agrees'));
      expect([there! > 0, away], as).toEqual([true, 0]);
    }
  });

  /** She holds the hill, and it answers to somebody else. `held`: her margin toward a ruler, "w:hill" or you, is 2 at least, or 0. */
  const HOLDER: Piece = { world: { places: { [HILL]: { holder: RADDA, answersTo: 'w:hill' } }, powers: { 'w:hill': { head: CORROW } } } };
  const OPEN: Piece = { say: { aim: 'open', about: 'l:hill/gate', at: 'l:hill/gate' } };
  const held = (is: boolean, by: PowerId = 'w:hill'): Mind => mind({ land: {
    ties: (who, to) => (is && who === RADDA && to === by ? (['word', 'office'] as const).map((kind) => ({ kind, to, carrier: by === 'w:you' ? YOU : CORROW, firm: 2, rests: [], ending: null })) : []),
    margins: () => ({ holder: is ? 2 : 0, voice: is ? 2 : 0 }),
  } });
  proof('Whoever is held by a ruler counts one point against opening, handing over or leaving what answers to that ruler', () => { // (6)
    const bound = held(true), free = held(false), hand: Piece = { act: { verb: 'ask', say: null }, want: [goal('gets', YOU, HILL)] };
    const leave: Piece = { say: { aim: 'leave', about: HILL, at: TOWN } }, build: Piece = { say: { about: HILL, at: HILL } };
    for (const [piece, is] of [[OPEN, -1], [leave, -1], [hand, -1], [build, 0]] as const) for (const code of sample(4)) for (const roll of [0, 50, 99]) {
      const tie = [bound, free].map((m) => weight(asked([HOLDER, piece, coded(code, roll)], 0, m), 'tie'));
      expect(tie, `${piece.say?.aim ?? 'hand over'}, ${code}`).toEqual([is, 0]);
    }
  });

  proof('A call is answered as usual by whoever holds to the ruler, without any other reason', () => { // (6), the table of results
    const call: Piece = { world: { places: { [HILL]: { holder: RADDA } } }, act: { verb: 'call' }, say: { aim: 'hold', about: FORD, at: FORD } };
    for (const code of sample(8)) expect([true, false].map((is) => asked([call, coded(code)], 0, held(is, 'w:you')).does), code).toEqual(['usual', 'asks-for']);
  });

  proof('With fear or harm to somebody loved the whole sum stays at 1, and with both at 0, whatever else speaks for it', () => {
    // So much speaks for it that no roll matters.
    const much = holds('want', 'owed', 'sentence-good'), all = [...much, ...holds('trusted-agrees', 'kept-word')], both = holds('fear', 'hurts-loved');
    const rows: [string, Piece[], Step, Decision['does']][] = [
      ['nothing against it', much, 0, 'as-you-would'], ['fear', [...much, HOLDS.fear], 0, 'own-way'], ['harm to Brold', [...much, HOLDS['hurts-loved']], 0, 'own-way'],
      ['both', [...all, ...both], 0, 'asks-for'], ['fear, asked well', [...much, HOLDS.fear], 1, 'own-way'], ['both, asked well', [...all, ...both], 1, 'asks-for'],
      ['fear, and yours are more', [facing(40, 20), ...much, HOLDS.fear], 0, 'own-way'], ['both, and yours are more', [facing(40, 20), ...all, ...both], 0, 'asks-for'],
    ];
    for (const [what, pieces, step, does] of rows) for (const code of weighs(16)) expect(asked([coded(code), ...pieces], step).does, `${what}, ${code}`).toBe(does);
  });
  proof('That ceiling holds before a ruler or the hands on her side take their point, and once more after it', () => {
    // (6): "applied once more after `presence` and `tie` have been added". With three reasons for it and fear, 2 or more is held to 1, and then one point is taken: 0.
    const much = holds('want', 'owed', 'sentence-good', 'fear');
    const does = sample(16).map((code) => [asked([HOLDER, OPEN, ...much, coded(code)], 0, held(true)).does, asked([facing(0, 30), ...much, coded(code)]).does].join());
    expect([...new Set(does)].join(' or '), 'the tie of a ruler, and thirty of hers').toBe('asks-for,asks-for');
  });

  proof('One event counts once, also if it broke your word and left an injury', () => { // (6)
    // UNCLEAR: in (18) an injury and the bad sentence from the same act both count, so this is held only for reasons that rest on the event itself.
    const both: Piece = { first: (s) => { stanceOf(s, RADDA).injuries.push({ fact: word('broken')(s), repairedBy: null }); } };
    for (const code of sample(8)) expect(asked([coded(code), both]).because.filter((r) => r.kind === 'injury' || r.kind === 'broken-word'), code).toHaveLength(1);
  });
  proof('A debt that has spoken for a yes is spent', () => { // (6)
    const { s, a } = scene(HOLDS.owed), m = mind(), again = { ...a };
    land(s, a);
    const d = m.api.decide(RADDA, a, s), data = { does: d.does, asksFor: d.asksFor };
    expect(weight(d, 'owed')).toBeGreaterThan(0);
    // UNCLEAR: `decide` changes nothing, and nobody says where the debt goes. Here Mind learns it from the answer, as the kernel hands it on.
    const f = fact(s, 'answered', { by: RADDA, who: [YOU], act: a, seenBy: [RADDA, YOU], because: d.because, cause: [s.slices.mind.landed[RADDA]!.fact], data });
    s.slices.mind = m.system.hear(f, ctx(s)).mine;
    for (const p of f.seenBy) s.slices.mind = m.system.news!(p, m.kit.ask.court.knows(p, f.id, s)!, ctx(s)).mine;
    s.slices.time.now += DAY;
    land(s, again);
    expect(weight(m.api.decide(RADDA, again, s), 'owed')).toBe(0);
  });
});

/** An aim whose larger charge is this function, and the function of the smaller (4). */
const AIM_OF: Record<Fn, [Aim, Fn]> = {
  F: ['hold', 'T'], S: ['feed', 'P'], E: ['win-over', 'R'], R: ['settle', 'S'], I: ['open', 'R'], T: ['send-word', 'L'], P: ['build', 'L'], L: ['count', 'P'],
};

describe('the answers', () => {
  const job = (post: string): Piece => ({ who: { post } }), courage = (n: Int): Piece => ({ who: { courage: n } }), DOOR: Piece = { who: { card: { elsewhere: [UNCLE] } } };
  const FAR: Piece = { say: { about: 'l:hill/mill', at: 'l:hill/mill' } }, COSTLY: Piece = { who: { card: { settlesFor: goal('gets', RADDA, 's:silver', { n: 90_000 }) } } };
  // UNCLEAR: (6) does not say how they know that somebody "feels the same". Here he has the same against you, and they heard him refuse.
  const SAME: Piece = { who: { card: { watches: [CORROW] } }, others: { [CORROW]: { stance: { sentence: 'bad', injuries: ['f:his'] } } }, first: said(CORROW, 'refuses') };
  const HURT: Kind[] = ['injury', 'broken-word', 'sentence-bad'];
  const rows: [string, Kind[], Piece[], Decision['does'], Step?][] = [ // (6), the table of results. In brackets the sum.
    ['three reasons for it (3)', ['want', 'owed', 'sentence-good'], [], 'as-you-would'], ['two (2)', ['want', 'owed'], [], 'as-you-would'],
    ['two, and it was asked badly (1)', ['want', 'owed'], [], 'own-way', -1], ['one (1)', ['want'], [], 'own-way'], ['one, within their post (1)', ['want'], [job('works')], 'own-way'],
    ['what they would settle for is given (1)', [], [{ give: [SACKS] }], 'own-way'],
    ['nothing, within their post (0)', [], [job('works')], 'usual'], ['one each way, within their post (0)', ['want', 'injury'], [job('works')], 'usual'],
    ['an errand in the town, for one of your household (0)', [], [{ who: { home: HOUSE } }], 'usual'], ['the same, for the holder of another post (0)', [], [job('priest')], 'usual'],
    ['the same, two days away (0)', [], [job('priest'), FAR], 'asks-for'], ['nothing, for anybody else (0)', [], [], 'asks-for'],
    ['one each way, for anybody else (0)', ['want', 'sentence-bad'], [], 'asks-for'], ['they would settle only for what you do not have (0)', [], [COSTLY], 'stalls'],
    ['what they would settle for is given, so they name their want (0)', ['sentence-bad'], [{ who: { card: { want: RIDERS } }, give: [SACKS] }], 'asks-for'],
    ['that and their want are given (0)', ['want', 'sentence-bad'], [{ give: [SACKS] }], 'own-way'],
    ['with somewhere to go (-1)', ['sentence-bad'], [DOOR, courage(0)], 'refuses'], ['with courage 3 (-1)', ['sentence-bad'], [courage(3)], 'refuses'],
    ['the same within their post (-1)', ['sentence-bad'], [courage(3), job('works')], 'refuses'],
    ['injured (-2)', ['injury', 'sentence-bad'], [DOOR], 'refuses'], ['injured, with nowhere to go (-3)', HURT, [courage(3)], 'refuses'],
    ['nowhere to go and courage 2 (-1)', ['sentence-bad'], [courage(2)], 'says-yes-does-little'], ['it was asked badly (-1)', [], [courage(1)], 'says-yes-does-little', -1],
    ['somebody they watch feels the same (-1)', ['sentence-bad'], [SAME, DOOR], 'stalls'], ['the same, for the timid (-1)', ['sentence-bad'], [SAME, courage(0)], 'stalls'],
    ['injured, with somewhere to go (-3)', HURT, [DOOR], 'leaves'], ['the same, and somebody they watch agrees (-3)', HURT, [DOOR, SAME], 'leaves'], // The lowest row wins.
    ['not injured (-3)', ['fear', 'broken-word', 'sentence-bad'], [DOOR], 'refuses'],
  ];
  for (const [what, kinds, pieces, does, step] of rows) proof(`${does}: ${what}`, () => {
    const met = weighs(16).filter((code) => {
      const rolls = plain(code, pieces.some((p) => p.give) ? [...kinds, 'want'] : kinds);
      if (!rolls) return false;
      const d = asked([...holds(...kinds), rolls, ...pieces], step);
      expect(d.does, code).toBe(does);
      if (does !== 'says-yes-does-little') expect(d.hides, code).toBeNull(); // UNCLEAR: whether they hide from you how little they will do.
      if (does === 'asks-for') expect(d.asksFor, code).toEqual(pieces.some((p) => p.give?.includes(SACKS)) ? RIDERS : SACKS);
      else if (does === 'refuses') expect(d.asksFor !== null, code).toBe(kinds.includes('injury') || /^(ILE|SLE|SEE|IEE)/.test(code)); // (6): they name a price.
      else if (does !== 'leaves') expect(d.asksFor, code).toBeNull();
      return true;
    });
    expect(met.length).toBeGreaterThan(0);
  });

  proof('What crosses their line they refuse, whatever speaks for it and however timid they are', () => { // (6), 1
    const wedding = goal('marries', RADDA, BROLD), marry: Piece = { say: { aim: 'marry', about: BROLD, at: null }, want: [wedding] };
    for (const code of sample(16)) {
      const [crosses, other] = [wedding, goal('loses', RADDA, HILL)].map((line) => asked([coded(code), ...holds('want', 'owed', 'sentence-good'), marry, courage(0), { who: { card: { line } } }]));
      expect([crosses!.does, crosses!.because[0].kind, other!.does], code).toEqual(['refuses', 'line', 'as-you-would']);
    }
  });
  // (6), 2. UNCLEAR: nothing says how Mind knows what somebody cannot do. Here you name 500 sacks as her means, and your store is empty.
  const EMPTY: Piece = {
    say: { aim: 'feed', about: TOWN, at: TOWN, means: { stock: { grain: 500 }, bands: [], people: [] } }, world: { places: { [TOWN]: { stock: { grain: 0, silver: 180, hands: 400 } } } },
  };
  /** Or she is to bring Brold, and he is dead. */
  const GONE: Piece = { say: { aim: 'bring', about: BROLD, at: TOWN }, others: { [BROLD]: { dead: day(390) } } };
  const cannot = (...pieces: Piece[]): string[] => [...new Set(sample(16).map((code) => {
    const d = asked([coded(code), ...holds('want', 'owed'), ...pieces]), yes = ['as-you-would', 'own-way', 'usual', 'says-yes-does-little'].includes(d.does);
    const hides = d.hides ? `${d.hides.fact === 'f:kept' ? 'what she kept' : 'it'} at ${d.hides.rung}` : 'nothing';
    return `${yes ? 'yes' : 'no'}, ${d.because.some((r) => r.kind === 'cannot') ? 'cannot' : 'no word of it'}, hides ${hides}`;
  }))];
  proof('What they cannot do they say, but whoever is not honest says yes and hides it', () => {
    // (11): a silence starts at 2, and with honesty below 2 never better than 3.
    expect(cannot(EMPTY, { who: { honesty: 5 } })).toEqual(['no, cannot, hides nothing']);
    for (const honesty of [0, 1]) expect(cannot(EMPTY, { who: { honesty } }).filter((x) => !/^yes, .*hides it at [34]$/.test(x)), `honesty ${honesty}`).toEqual([]);
  });
  proof('Whoever keeps from you why it cannot be done says yes at rung 3 or 4, and at 1 or 2 says that it cannot', () => {
    // (11): "Each unwelcome fact somebody holds is one `Silence`", so it has its rung already. (6): "Otherwise they say yes, and `hides` carries it."
    const keeps = (dead: boolean, rung: 1 | 2 | 3 | 4): Piece => ({ first: (s) => {
      const known = { id: 'f:kept' as FactId, at: day(390), seenBy: [RADDA] };
      if (dead) fact(s, 'person.died', { ...known, who: [BROLD], data: { of: 'illness' } });
      else fact(s, 'store.short', { ...known, data: { sacks: 500 } });
      s.slices.mind.silences[RADDA] = [{ fact: known.id, about: YOU, rung, because: 'protecting' }];
    } });
    for (const [what, why, dead] of [['an empty store', EMPTY, false], ['a death', GONE, true]] as const) {
      const says = ([1, 2, 3, 4] as const).map((rung) => `${rung}: ${cannot(why, keeps(dead, rung)).map((x) => x.replace(/^yes, .*, /, 'yes, ')).join(' or ')}`);
      expect(says, `${what}. ${says.join(' | ')}`).toEqual(['1: no, cannot, hides nothing', '2: no, cannot, hides nothing', '3: yes, hides what she kept at 3', '4: yes, hides what she kept at 4']);
    }
  });

  proof('What lies on their eye they promise gladly and do badly, unless it is their post or hardly anything', () => { // (6)
    const does = (type: SociType, ...pieces: Piece[]) => asked([coded(`${type}-DCNH`), ...pieces]).does;
    for (const type of TYPES) expect(does(type) === 'says-yes-does-little', type).toBe(GLAD.includes(type));
    for (const type of GLAD) {
      expect(does(type, { who: { post: 'works' } }), type).not.toBe('says-yes-does-little');
      expect(asked([coded(`${type}-DCNH`)]).because[0].kind, type).not.toBe('load');
    }
  });
  proof('From load 7 whatever is asked of the brake becomes a yes that does little, and nothing else does', () => { // (6)
    for (const type of TYPES) {
      const { brake } = strong(type), other = FNS.find((fn) => fn !== brake && AIM_OF[fn][1] !== brake)!;
      const does = (fn: Fn) => [6, 7, 9].map((inner) => asked([coded(`${type}-DCNH`), ...holds('want', 'owed'), { say: { aim: AIM_OF[fn][0] }, who: { inner } }]).does);
      expect([does(brake), does(other)], type).toEqual([['as-you-would', 'says-yes-does-little', 'says-yes-does-little'], ['as-you-would', 'as-you-would', 'as-you-would']]);
    }
  });
  proof('At load 10 nothing is weighed: they stall, or say yes and do little if it needs their eye', () => { // (6)
    // The eye of these four is known from (18) and from TT 5, eighth place.
    for (const [type, eye] of [['EIE', 'R'], ['SEI', 'F'], ['ILE', 'T'], ['IEE', 'T']] as const) for (const fn of FNS) {
      const { brake } = strong(type), [aim, second] = AIM_OF[fn];
      if (fn !== eye && (second === eye || [fn, second].includes(brake))) continue; // Only in part the eye, or the brake: not said.
      const d = asked([coded(`${type}-DCNH`), ...holds('want', 'owed', 'sentence-good'), { say: { aim }, who: { inner: 10 } }]);
      expect([d.does, d.because[0].kind], `${type}, ${fn}`).toEqual([fn === eye ? 'says-yes-does-little' : 'stalls', 'load']);
    }
  });
});

describe('an injury', () => {
  const POST = 'j:judge@l:town', good = { good: true } as const, crowd = [BREDO, OSHENNE, CORROW];
  /** (6): a meal, a gift, a deed, an admission. The charges are those of (4). That a meal must be an evening of their own is held in worked-example.test.ts. */
  const WAYS: Record<string, (hurt: FactId, size?: 1 | 2) => [Act, Charge[]]> = {
    meal: () => [act('see', { to: RADDA, venue: 'table', at: HOUSE }), [charge('R+1 gave', [RADDA], good), charge('S-1 gave', [RADDA], good)]],
    gift: (_, size = 2) => [act('share', { to: RADDA, give: [goal('gets', RADDA, 's:grain', { n: size === 2 ? 12 : 1 })] }), [{ ...charge('S-2 gave', [RADDA], good), size }]],
    deed: (hurt) => [act('appoint', { to: RADDA, about: POST, cause: [hurt] }), [charge('L+2 gave', [RADDA], good)]],
    'word alone': (hurt) => [act('tell', { to: RADDA, venue: 'table', about: hurt, cause: [hurt] }), [charge('E-1 gave', [RADDA], good)]],
    'word in the hall': (hurt) => [act('tell', { to: RADDA, before: crowd, about: hurt, cause: [hurt] }), [charge('E-1 gave', [RADDA], good)]],
  };
  /** You took a post from her, `times` over, and now you do this, at a cost that shows (4) or at none. How many of her injuries are still open? */
  function open(code: Code, way: string, { cost = true, times = 1, size = 2 as 1 | 2 } = {}): Int {
    const s = stage({ [RADDA]: { code }, [BREDO]: {}, [OSHENNE]: {}, [CORROW]: {} }), { injuries } = stanceOf(s, RADDA), data = { post: POST, judged: null } as const;
    for (const i of upTo(times)) injuries.push({ fact: fact(s, 'post.taken', { at: day(300 + i), by: YOU, who: [RADDA], data }).id, repairedBy: null });
    const [a, made] = WAYS[way]!(injuries[0]!.fact, size), free = made.map(({ good: _, ...c }): Charge => c);
    const f = happen(s, a, { charges: cost ? [...made, charge('P-1 gave')] : free }), after = read(s, RADDA, f).stance.injuries;
    expect(after.filter((i) => i.repairedBy !== null && i.repairedBy !== f.id)).toEqual([]);
    return after.filter((i) => i.repairedBy === null).length;
  }
  proof('It is mended by a kind of act that suits the person, one act for each injury', () => {
    for (const way of Object.keys(WAYS)) {
      const mended = codes().slice(0, 64).filter((code) => open(code, way) === 0);
      expect(mended.length, `a ${way} mends somebody`).toBeGreaterThan(0);
      // (19): two injuries need two repairs. UNCLEAR: `temper()` says when it is final (6), and with a few that may be the second one, so then both stay.
      const left = mended.map((code) => open(code, way, { times: 2 }));
      expect([left.filter((n) => n !== 1 && n !== 2), share(left, (n) => n === 1) > 60], `two injuries and one ${way}`).toEqual([[], true]);
    }
    for (const code of sample(16)) expect(open(code, 'gift', { size: 1 }), code).toBe(1); // (4): only size 2 or more mends.
  });
  proof('A gift that costs you nothing they can see mends nobody', () => {
    // (6): "takes an act at a visible cost". A meal is an evening, a deed is the harm undone and an admission is said aloud, so these three show it by themselves.
    expect(codes().slice(0, 64).filter((code) => open(code, 'gift', { cost: false }) === 0)).toEqual([]);
  });
  proof('With half of the types it passes by itself, with some of them only if a reason came with it, and a new one from you begins the weeks again', () => { // (6)
    /** The week of a year in which it passes, 0 if it does not. `again`: the week in which you hurt her once more. */
    const passes = (type: SociType, why: Goal | null, again: Int = -1): Int => {
      const s = stage({ [RADDA]: { code: `${type}-DCNH` } }, { now: 0 }), list = () => stanceOf(s, RADDA).injuries;
      const hurt = () => { list().push({ fact: happen(s, act('order', { to: RADDA, say: sentence('build', { about: MILL, why }) }), { charges: [charge('F-2 pressed', [RADDA], { harm: true })] }).id, repairedBy: null }); };
      hurt();
      return upTo(52).find((week) => {
        if (week === again) hurt();
        live(s, 7);
        return list()[0]!.repairedBy === list()[0]!.fact; // "Mind sets `repairedBy` to the fact of the injury itself."
      }) ?? 0;
    };
    const [none, reason, again] = [[null], [WHY], [WHY, 3]].map(([why, week]) => TYPES.map((type) => passes(type, why as Goal | null, week as Int | undefined))) as [Int[], Int[], Int[]];
    expect(reason.filter((week) => week > 0)).toHaveLength(8);
    expect(none.map((week, i) => week === 0 || week === reason[i])).not.toContain(false);
    expect(total(none)).toBeLessThan(total(reason));
    expect(again).toEqual(reason.map((week) => week && week + 3));
  });
});

// ------------------------------------------------------------------ 3. Filling
const RESULTS = ['as-you-would', 'own-way', 'usual', 'says-yes-does-little'] as const;
type Result = (typeof RESULTS)[number];
const CHASE = { aim: 'chase', about: null } as const, CROSS = { aim: 'cross', about: null } as const;
/** She has answered with that result, and now fills what is open. */
const filled = (s: State, told: Sentence, does: Result): Act[] => {
  const about = act('order', { to: RADDA, say: told }), because: Decision['because'] = [{ kind: 'order', weight: 0, fact: null, fn: null, line: 'because.order' }];
  const r = mind().api.fill(RADDA, told, s, { by: RADDA, about, does, asksFor: null, hides: null, because });
  expect(r.because.length).toBeGreaterThan(0);
  return r.does;
};
/** Away from a battle the deed is a `go`, and its `say` is the filled sentence. The rest is what she takes for it, and the message. */
function deed(s: State, told: Sentence, does: Result): { say: Sentence; rest: Act[] } {
  const all = filled(s, told, does), [go, ...more] = all.filter((a) => a.verb === 'go');
  expect([go?.by, go?.say === null, more.length, all.length <= 3], `${does}: ${all.map((a) => a.verb).join()}`).toEqual([RADDA, false, 0, true]); // (7), and `fill` in the contracts
  return { say: go!.say!, rest: all.filter((a) => a !== go) };
}
const recode = (s: State, code: Code): State => { s.slices.court.people[RADDA]!.code = code; return s; };
const AFAR = { about: 'l:hill/mill', at: 'l:hill/mill' } as const; // Two days on foot. The hill is Corrow's.
const afar = (): State => stage({ [RADDA]: {}, [BREDO]: {}, [CORROW]: {} }, { places: { [HILL]: { holder: CORROW } } });
/** Everybody's own way with one gap: nothing was said or done before, and with `usual` neither want nor fear comes in. `often`: how many in a hundred. */
function ways<T>(left: Gap, see: (d: ReturnType<typeof deed>) => T, aim: Aim = 'build'): { all: { code: Code; first: Letter; got: T }[]; often: (letters: string, is: (got: T) => boolean) => Int } {
  const s = afar(), all = codes().map((code) => ({ code, first: layers(code).letters[0], got: see(deed(recode(s, code), sentence(aim, { ...AFAR, left: [left] }), 'usual')) }));
  return { all, often: (letters, is) => share(all.filter((x) => letters.includes(x.first)), (x) => is(x.got)) };
}

describe('filling what was left open', () => {
  proof('The deed is one `go` with the whole sentence, and what you filled stays as you said it', () => {
    const s = afar(), whole = sentence('guard', {
      about: MILL, at: MILL, by: day(430), means: { stock: { grain: 10 } }, doNot: CHASE, ifThen: { sign: goal('comes', DRUSK, HILL), then: 'send-word' }, tellMe: 'on-the-day', why: WHY,
    });
    for (const code of sample(32)) for (const does of RESULTS) {
      recode(s, code);
      expect({ ...deed(s, whole, does).say, left: [] }, `${code}, ${does}`).toEqual(whole);
      const { say } = deed(s, sentence('guard', { left: GAPS }), does), missing = (['about', 'at', 'by', 'tellMe'] as const).filter((gap) => say[gap] === null);
      expect([missing, say.aim, Number.isInteger(say.by) && say.by! >= s.slices.time.now], `${code}, ${does}`).toEqual([[], 'guard', true]);
      // TT 3: an aim of the carrier's own in place of `decide-yourself`
      expect(deed(s, sentence('decide-yourself', { about: MILL, left: GAPS }), does).say.aim, code).not.toBe('decide-yourself');
    }
  });

  const told = (s: State, on: Int, say: Sentence): Fact => happen(s, act('order', { to: RADDA, say }), { at: day(on), charges: [] });
  /** She was told to guard the mill, and did it at the wall, with another ban and another word about when. */
  const QUAY: PlaceId = 'l:town/quay', WALL: PlaceId = 'l:town/wall', OPEN = sentence('guard', { left: ['about', 'doNot', 'tellMe'] });
  const words = ['when-done', 'when-changed', 'on-the-day'] as const, yours = words.map((tellMe) => ({ about: MILL, doNot: CHASE, tellMe }));
  const theirs = words.map((_, i) => ({ about: WALL, doNot: CROSS, tellMe: words[(i + 1) % 3]! }));
  const before = (code: Code, i: Int, card: Partial<Card> = {}): State => {
    const s = stage({ [RADDA]: { code, post: 'watch_captain', card } }), f = told(s, 350, sentence('guard', yours[i]));
    fact(s, 'order.done', { at: day(370), by: RADDA, who: [YOU], cause: [f.id], act: act('go', { by: RADDA, venue: 'road', say: sentence('guard', theirs[i]) }), data: { aim: 'guard' } });
    return s;
  };
  proof('As you would takes what you said last, and their own way takes what they want', () => { // (7), sources
    for (const code of sample(32)) {
      expect(words.map((_, i) => deed(before(code, i), OPEN, 'as-you-would').say), code).toMatchObject(yours);
      const own = words.map((_, i) => deed(before(code, i, { want: goal('holds', RADDA, QUAY) }), OPEN, 'own-way').say);
      expect(own.map((say) => say.about), code).toEqual([QUAY, QUAY, QUAY]);
      expect(new Set(own.map((say) => say.tellMe)).size, `${code}: what you said comes last`).toBe(1);
    }
  });
  proof('The usual is how the post did it last time, not how it was ordered', () => { // (7), sources. The kernel puts the filled sentence into `order.done` as its act.
    const short = (say: Partial<Sentence>): string => `${say.about}, not ${say.doNot?.aim}, ${say.tellMe}`;
    for (const code of sample(32)) for (const i of upTo(3)) expect(short(deed(before(code, i), OPEN, 'usual').say), code).toBe(short(theirs[i]!));
  });

  /** Where she guards something, and what, if you leave both open. Your last order was to build at the mill, and of all people she trusts Bredo. */
  const where = (code: Code, does: Result, far: Partial<Record<Fn, Int>> = {}): string => {
    const s = stage({ [RADDA]: { code, stance: { far, near: far }, card: { trusts: [BREDO] } }, [BREDO]: {} }, { bands: { 'b:strong': { captain: BREDO, men: 90 }, 'b:weak': { captain: YOU, men: 10 } } });
    told(s, 380, sentence('build', { about: MILL }));
    const { about, at } = deed(s, sentence('guard', { left: ['about', 'at'] }), does).say;
    return `${about} ${at}`;
  };
  proof('Where and about what comes from the lead, or from what they have seen you do', () => { // (7)
    const own = Object.fromEntries(TYPES.map((type) => [strong(type).lead, where(`${type}-DCNH`, 'usual')])) as Record<Fn, string>;
    expect([own.F, own.R]).toEqual([expect.stringMatching(/b:strong|gate/), expect.stringMatching(/bredo/)]); // The strongest band or the gate, and people they know
    expect(new Set(Object.values(own)).size).toBeGreaterThanOrEqual(5);
    for (const code of sample(16)) expect(where(code, 'usual'), code).toBe(own[strong(layers(code).type).lead]);
    // UNCLEAR: "the strongest function in the picture" is read as the lead is: whoever has seen force of you goes to the gate.
    for (const fn of FNS) for (const code of sample(4)) expect(where(code, 'as-you-would', { [fn]: 3 }), `${code}, ${fn}`).toBe(own[fn]);
  });
  proof('Whoever leads with L goes by what the last order named, whatever it was for', () => { // (7)
    for (const type of TYPES) if (strong(type).lead === 'L') expect(where(`${type}-DCNH`, 'usual'), type).toContain(MILL);
  });

  // (7), both tables. Which questions a code answers with 0 is not in the text, so what the first letter fills is seen in how often it is filled.
  proof('What not to do: N adds a ban of their own oftener than D and C', () => {
    const { often } = bans();
    expect(often('N', (x) => x.adds)).toBeGreaterThan(often('DC', (x) => x.adds));
  });
  proof('Told when: only D and H come when it changes, C oftener afterwards and N oftener on the day', () => {
    const { often } = ways('tellMe', (d) => d.say.tellMe), as = (is: Sentence['tellMe']) => (letter: Letter): Int => often(letter, (x) => x === is);
    expect([as('when-changed')('C'), as('when-changed')('N'), often('DCNH', (x) => x === null)]).toEqual([0, 0, 0]);
    expect([as('when-changed')('D') > 0, as('when-changed')('H') > 0]).toEqual([true, true]);
    expect([as('when-done')('C') > as('when-done')('N'), as('on-the-day')('N') > as('on-the-day')('C')]).toEqual([true, true]);
  });
  proof('By when: at once or a third later, and N waits oftener than D and C', () => {
    const { all, often } = ways('by', (d) => d.say.by! - day(400)), soon = Math.min(...all.map((x) => x.got)), late = Math.trunc((4 * soon) / 3);
    expect(soon).toBeGreaterThan(0); // The way alone takes two days.
    for (const { code, first, got } of all) if (first !== 'H') expect([soon, late], code).toContain(got); // H goes when the people there are ready, and nothing says when that is.
    expect(often('N', (x) => x === late)).toBeGreaterThan(often('DC', (x) => x === late));
  });
  const bans = () => ways('doNot', ({ say, rest }) => ({ adds: say.doNot !== null, tells: rest.some((a) => a.to.includes(YOU)) }));
  proof('Whoever adds a ban of their own says so', () => { // (7). H "will shame nobody there", and nothing says that they tell you.
    const those = bans().all.filter((x) => x.first !== 'H' && x.got.adds);
    expect(`${those.filter((x) => !x.got.tells).length} of ${those.length} tell nobody`).toBe(`0 of ${those.length} tell nobody`);
  });
  /** With what: sacks for the mill on the hill, or hands to build there. The store and the hands are Corrow's. */
  const sacks = (aim: Aim = 'feed') => ways('means', ({ say, rest }) => ({ takes: total(Object.values(say.means.stock)), rest }), aim);
  const of = (rest: Act[], verb: Act['verb']): Act[] => rest.filter((a) => a.verb === verb);
  proof('With what: D takes more than H, who borrows oftener, and takes nothing by force', () => { // (7)
    const { all, often } = sacks(), [much, little] = (['D', 'H'] as const).map((l) => total(all.filter((x) => x.first === l).map((x) => x.got.takes))) as [Int, Int];
    expect(much).toBeGreaterThan(little);
    expect(often('H', (x) => of(x.rest, 'ask').length > 0)).toBeGreaterThan(often('D', (x) => of(x.rest, 'ask').length > 0));
    expect(all.filter((x) => x.got.rest.some((a) => ['take', 'raid', 'collect', 'burn'].includes(a.say?.aim ?? '')))).toEqual([]);
  });
  proof('Whoever takes the least borrows the rest in one breath: who lends, how much, and the day it comes back', () => { // (7). Nothing is promised beside it: the word is given with their yes.
    const loans = (aim: Aim): string[] => {
      const { all } = sacks(aim), least = Math.min(...all.map((x) => x.got.takes)), those = all.filter((x) => x.got.takes === least);
      expect(those.length).toBeGreaterThan(0);
      expect(those.flatMap((x) => of(x.got.rest, 'promise')), 'a promise beside the loan').toEqual([]);
      const half = (g: Goal | undefined): string => (g?.that === 'gets' ? `${g.who === CORROW ? 'the owner' : 'the borrower'} gets ${(g.n ?? 0) > 0 ? 'some' : 'none'} of ${g.what}` : 'nothing');
      return [...new Set(those.map((x) => of(x.got.rest, 'ask').map((a) => `${a.to.join()}: ${half(a.want[0])}, ${half(a.give[0])}, ${a.want[0]?.n === a.give[0]?.n ? 'as much' : 'not as much'}, ${a.until ? 'by a day' : 'some day'}`).join(' + ')))];
    };
    expect(loans('feed')).toEqual([`${CORROW}: the borrower gets some of s:grain, the owner gets some of s:grain, as much, by a day`]);
    expect(loans('build'), 'hands go home by themselves, so nobody is asked for them').toEqual(['']);
  });
  proof('Whoever says yes and does little takes the least that can be shown', () => { // (7), sources
    const s = afar(), open = sentence('build', { ...AFAR, left: ['means'] });
    const takes = codes().slice(0, 96).map((code) => RESULTS.map((does) => total(Object.values(deed(recode(s, code), open, does).say.means.stock))) as [Int, Int, Int, Int]);
    for (const [would, own, usual, little] of takes) expect(little).toBeLessThanOrEqual(Math.min(would, own, usual));
    expect(takes.some(([, , usual, little]) => little < usual)).toBe(true);
  });
});

// ------------------------------------------------------------------ 4. In a battle, and what lies open
/**
 * She holds the ford with her riders, and Drusk stands across it. UNCLEAR: people.md does not say how Mind learns that a camp is open or that her part
 * would go. Here it has all there is: the spot, the news of it, and a field in which the part across is broken, or hers has no nerve left.
 */
function battle(code: Code, told: Sentence, nerve: Int, broken: boolean, more: Somebody = {}, others: Record<PersonId, Somebody> = {}): State {
  const s = stage({ [RADDA]: { code, at: FORD, post: 'side_captain', ...more }, [DRUSK]: { at: CAMP }, [BREDO]: { at: FORD }, ...others }, {
    powers: { 'w:hill': { head: DRUSK } }, bands: { 'b:hers': { captain: RADDA, at: FORD }, 'b:his': { of: 'w:hill', captain: DRUSK, at: CAMP } },
  });
  const part = (captain: PersonId | null, state: FieldPart['state'], its: Int): FieldPart => ({
    bands: captain === RADDA ? ['b:hers'] : captain ? ['b:his'] : [], captain, told: captain === RADDA ? told : null, nerve: its, ground: 100, men: captain ? 30 : 0, state,
    memo: { moves: captain ? ['hold', 'hold'] : [], gone: false, fought: captain !== null, stood: false, warned: false, tempted: false, asked: false, helpBy: null, backBy: null },
  });
  const none = (): FieldPart => part(null, 'spent', 0), side = (middle: FieldPart) => ({ left: none(), middle, right: none(), reserve: none() });
  s.slices.war.field = {
    at: FORD, breath: 5, quiet: 0, sides: ['w:you', 'w:hill'], parts: [side(part(RADDA, 'line', nerve)), side(broken ? part(DRUSK, 'broken', 0) : part(DRUSK, 'line', 4))],
    fronts: [{ wet: true, width: 300, met: 1 }], riders: [0, 0], standards: [],
  };
  if (broken) {
    s.slices.affairs.spots[CAMP] = { is: 'open', by: DRUSK, since: s.slices.time.now };
    fact(s, 'gate.opened', { where: CAMP, seenBy: [RADDA] });
  }
  return s;
}
/** Whether she goes for what lies open, the broken part or the camp behind it. */
const goes = (s: State, told: Sentence, does: Result): boolean => filled(s, told, does).some((a) => ['cross', 'chase', 'take', 'raid'].includes(a.say?.aim ?? ''));
/** A reason, and an `ifThen` for the very moment: the camp stands empty. */
const REASON = { why: goal('comes', YOU, FORD) }, MOMENT = { ifThen: { sign: goal('is-away', 'w:hill', CAMP), then: 'send-word' } } as const;

describe('in a battle', () => {
  /** As War asks, "with every part in `left`" (7): all eight, also `about`, which stands filled. `sentence()` would leave that one out. */
  const line: Sentence = { ...sentence('hold', { about: FORD }), left: [...GAPS] };
  proof('Nobody goes anywhere: the deed is an order to their own men, or to stand', () => { // `fill` in the contracts
    for (const code of sample(64)) for (const nerve of [4, 2, 1]) {
      const verbs = filled(battle(code, line, nerve, false), line, 'usual').map((a) => a.verb).sort();
      expect(verbs.join(), `${code}, nerve ${nerve}`).toMatch(/^(?!.*\bgo\b).*\b(order|stand)\b/);
      expect(verbs.length, `${code}, nerve ${nerve}`).toBeLessThanOrEqual(3); // (7)
    }
  });
  /** What the captain of a part with that nerve does, whose enemy stands. All of `codes` must give the same. */
  const near = (nerve: Int, is: RegExp): string => [...new Set(codes().filter((code) => is.test(code)).map((code) =>
    filled(battle(code, line, nerve, false), line, 'usual').map((a) => (a.verb === 'order' ? a.say?.aim : a.verb)).join('+') || 'nothing'))].sort().join(' or ');
  proof('Near breaking a captain does what the first letter does at nerve 2, and what the type does at 1', () => { // (7), "only their own way counts", and war.md 9
    expect([/-D/, /-C/, /-N/, /-H/].map((is) => near(2, is)).join(', '), 'D, C, N, H').toBe('take, take, hold, come-back');
    expect([/^(ESE|EIE|LIE|LSE)/, /^(ILE|SLE|SEE|IEE)/, /^(LII|LSI|ESI|EII)/, /^(SEI|IEI|ILI|SLI)/].map((is) => near(1, is)).join(', '), 'the four groups').toBe('take, take, hold, come-back');
  });
  proof('When a part that holds would go, LSI and ESI stand, and LII and EII do nothing', () => { // (7), and war.md 8: nerve 0, and not yet asked
    expect([near(0, /^(LSI|ESI)/), near(0, /^(LII|EII)/)].join(', ')).toBe('stand, nothing');
  });

  interface Term { is: -1 | 1; told?: Partial<Sentence>; who?: Somebody; does?: Result; first?: (s: State, a: Act) => void }
  const TERMS: Record<string, Term> = { // (7), a temptation. She is forbidden to give chase every time, because without that the question is another one.
    want: { is: 1, who: { card: { want: goal('comes', RADDA, CAMP) } } }, injury: { is: 1, who: { stance: { injuries: ['f:hurt'] } } },
    why: { is: -1, told: REASON }, moment: { is: -1, told: MOMENT }, willing: { is: -1, does: 'as-you-would' },
    punished: { is: -1, first: punished(undefined, BROLD) }, catcher: { is: -1, told: { means: { stock: {}, bands: [], people: [BREDO] } } },
  };
  const other: Record<Letter, Letter> = { D: 'H', H: 'D', C: 'N', N: 'C' }; // (10): D-H and C-N catch each other's mistakes.
  /** Who of 64 gives chase, if these hold. */
  const chasers = (names: string, ban: Sentence['doNot'] = CHASE): Code[] => sample(64).filter((code) => {
    const terms = names.split(' ').filter(Boolean).map((x) => TERMS[x]!), catcher = `${layers(code).type}-${layers(code).letters.map((l) => other[l]).join('')}`;
    const said = terms.reduce<Sentence>((x, t) => ({ ...x, ...t.told }), sentence('hold', { about: FORD, doNot: ban }));
    const s = battle(code, said, 4, true, terms.reduce<Somebody>((x, t) => ({ ...x, ...t.who }), {}), { [BREDO]: { at: FORD, code: catcher }, [BROLD]: {} });
    for (const t of terms) t.first?.(s, act('order', { to: BROLD, say: sentence('chase', { about: CAMP, at: CAMP }) }));
    return goes(s, said, terms.find((t) => t.does)?.does ?? 'usual');
  });
  const LADDER: Record<Int, string> = { [-3]: 'why moment punished', [-2]: 'why moment', [-1]: 'why', 0: '', 1: 'injury' };
  proof('A temptation is one sum: the more speaks for it the more people go, and those who lean to it most go first', () => { // (7)
    const steps = [-3, -2, -1, 0, 1].map((sum) => chasers(LADDER[sum]!));
    for (const [i, those] of steps.entries()) if (i > 0) expect(steps[i - 1]!.filter((code) => !those.includes(code))).toEqual([]);
    expect(new Set(steps.map((those) => those.length)).size).toBeGreaterThan(2);
  });
  for (const name of Object.keys(TERMS)) proof(`In a temptation "${name}" counts one point, like any other reason`, () => { // (7)
    for (const beside of ['', 'injury', 'why', 'moment'].filter((x) => x !== name)) {
      const sum = total([name, beside].map((x) => TERMS[x]?.is ?? 0)), [is, like] = [chasers(`${name} ${beside}`), sum > 1 ? null : chasers(LADDER[sum]!)];
      if (!like) continue; // Nothing here to measure a sum of 2 by.
      const others = [...is, ...like].filter((code) => is.includes(code) !== like.includes(code)).length; // One sum, so it is the same people who go.
      expect(`${is.length} of 64 go, ${others} of them wrongly`, `${name} ${beside}, and as a measure "${LADDER[sum]}"`).toBe(`${like.length} of 64 go, 0 of them wrongly`);
    }
  });
  proof('A ban on crossing holds for the chase of an enemy who stands across the ford', () => { // (18): "to hold the ford and not to cross", and 1 less for the ban
    expect(chasers('', CROSS).length).toBe(chasers('', CHASE).length);
  });

  proof('Against the ban alone a full briefing changes the deed for a third of D and C at least, and for under a tenth of N', () => { // (21), step 3
    // Among people as they are dealt: eighty from each setting.
    const SETTINGS = ['town', 'farm', 'workshop', 'market', 'court', 'camp', 'temple', 'exiles'] as const;
    const dealt = SETTINGS.flatMap((where) => upTo(80).map((i) => mind().api.drawCode(`p:${where}-${i}`, where, dice(3))));
    const ban = sentence('hold', { about: FORD, left: GAPS.filter((gap) => gap !== 'doNot'), doNot: CHASE });
    const full = sentence('hold', { about: FORD, at: FORD, by: day(430), means: { bands: ['b:hers'] }, doNot: CHASE, tellMe: 'when-changed', ...REASON, ...MOMENT });
    const changed = (letters: string): Int => share(dealt.filter((code) => letters.includes(layers(code).letters[0])), (code) => {
      const [short, long] = [ban, full].map((told) => goes(battle(code, told, 4, true), told, 'own-way'));
      return short !== long;
    });
    const [bold, exact] = [changed('DC'), changed('N')];
    expect([bold >= 33, exact < 10], `${bold} in 100 of D and C, ${exact} of N`).toEqual([true, true]);
  }, 60_000);
});

describe('away from a battle', () => {
  const STORE: PlaceId = 'l:town/granary', YARD: PlaceId = 'l:town/yard';
  /** What Court puts before whoever has a store in their hands (7, "Who asks"): sacks of size 2 for their own household. Null: they leave it. */
  const helps = (s: State): Act | null =>
    mind().api.own(RADDA, s, [act('go', { by: RADDA, at: STORE, about: STORE, say: sentence('spend', { about: STORE, at: STORE }), want: [goal('gets', RADDA, 's:grain', { n: 12 })] })])?.does ?? null;
  const keeper = (code: Code, honesty: Int, more: Somebody = {}): State => stage({ [RADDA]: { code, honesty, at: STORE, post: 'quartermaster', ...more } });
  // The code only tips the scales: -1 to 1, and 2 less their honesty. So at 0 it is 1 at least, and at 4 it is -1 at most.
  proof('On a job at a store the dishonest help themselves and the honest never do, whatever their code', () => { // (7)
    const takes = (honesty: Int): Int => sample(64).filter((code) => {
      const s = keeper(code, honesty);
      happen(s, act('order', { to: RADDA, at: YARD, say: sentence('feed', { about: TOWN, at: STORE, left: ['means'] }) }), { charges: [] });
      return helps(s) !== null;
    }).length;
    expect([0, 4, 5].map(takes)).toEqual([64, 0, 0]);
  });
  proof('So it is once a season for whoever keeps a store and has no job in hand', () => { // (7): "once a season for whoever has a post with `spend`, `collect` or `guard` among its aims"
    const takes = (honesty: Int): Int => sample(64).filter((code) => helps(keeper(code, honesty, { post: 'steward' })) !== null).length;
    expect([0, 4, 5].map(takes)).toEqual([64, 0, 0]);
  });
  proof('An open camp tempts by the code, and a ban holds some of them', () => { // (18): "on the ninth day the far camp stands open", and Drusk and his men are away.
    const cross = (told: Partial<Sentence>): Code[] => sample(64).filter((code) => {
      const s = battle(code, sentence('hold', { about: FORD, at: FORD, ...told }), 4, true), { time, war } = s.slices;
      [war.field, war.bands['b:his']!.at, time.bodies[DRUSK]!.at] = [null, HILL, HILL];
      happen(s, act('order', { to: RADDA, say: sentence('hold', { about: FORD, at: FORD, ...told }) }), { charges: [] });
      return mind().api.own(RADDA, s, [act('go', { by: RADDA, at: CAMP, about: CAMP, say: sentence('take', { about: CAMP, at: CAMP }) })]) !== null;
    });
    const [bare, banned] = [cross({}), cross({ doNot: { aim: 'take', about: CAMP } })];
    expect([bare.length > 0, bare.length < 64, banned.length < bare.length], `${bare.length} of 64 take it, and ${banned.length} against a ban`).toEqual([true, true, true]);
  });
});

describe('the third and the fourth letter', () => {
  proof('Another third letter fills two gaps otherwise within two years, if a want is in reach, and never more than twice a year', () => { // (2), (22)
    const open: Gap[] = ['by', 'means', 'doNot', 'ifThen', 'tellMe'], told = sentence('feed', { about: TOWN, at: TOWN, why: WHY, left: open });
    /**
     * What she fills in an order each month for two years, and she does each, so that whoever counts has something to count. She has no post, so the fourth
     * letter shows nowhere. UNCLEAR: "with a want in reach" has no rule. Here the work brings what she wants, sacks for the town, or she wants nothing near.
     */
    const years = (code: Code, reach: boolean): string[] => {
      const s = stage({ [RADDA]: { code, card: reach ? { want: WHY } : {} } }, { now: 0 });
      return upTo(24).flatMap((month) => {
        s.slices.time.now = day(30 * month + 10);
        const f = happen(s, act('order', { to: RADDA, say: told }), { charges: [] }), { say } = deed(s, told, 'own-way');
        fact(s, 'order.done', { by: RADDA, who: [YOU], act: act('go', { by: RADDA, at: TOWN, say }), cause: [f.id], data: { aim: 'feed' } });
        return open.map((gap) => JSON.stringify(say[gap]));
      });
    };
    const [near, none] = [true, false].map((reach) => sample(48).map((code) => {
      const other = years(exchange(code, 3, 4), reach);
      return years(code, reach).filter((x, i) => x !== other[i]).length;
    })) as [Int[], Int[]];
    expect([Math.max(...near) <= 8, total(none)]).toEqual([true, 0]); // Each of the two at most twice a year, one gap each time
    // UNCLEAR: (22) does not say for whom it must hold, and two letters may fill a gap alike; so here it is two for each person on average.
    expect(total(near), `gaps filled otherwise by ${near.length} people`).toBeGreaterThanOrEqual(2 * near.length);
  }, 60_000);
  proof('Where the fourth letter is D and shows in the post, the work is a third later', () => { // (9). Which gap shows is measured in years.test.ts.
    for (const { id: job, aims } of POSTS) {
      const pairs = TYPES.map((type) => [`${type}-CHND`, `${type}-CHDN`].map((code) => {
        const s = stage({ [RADDA]: { code, post: { job, at: [HILL] } } }), told = sentence(aims[0]!, { ...AFAR, why: WHY, left: ['by'] });
        return { code, gap: mind().api.fit(s.slices.court.people[RADDA]!, postKind(job)).gap, days: deed(s, told, 'usual').say.by! - s.slices.time.now };
      })), soon = Math.min(...pairs.map(([, n]) => n!.days));
      for (const [d, n] of pairs) {
        if (d!.gap === null || n!.days === soon) expect(d!.days, `${d!.code}, ${job}`).toBe(d!.gap === null ? n!.days : Math.trunc((4 * soon) / 3));
        else expect(d!.days, `${d!.code}, ${job}`).toBeGreaterThan(n!.days);
      }
      expect(pairs.some(([d]) => d!.gap === 'D'), job).toBe(true);
    }
  });
});

describe('many people', () => {
  const CHANCES: Partial<Record<Kind, Int>> = { // In a thousand
    want: 500, owed: 200, 'kept-word': 150, 'trusted-agrees': 200, 'others-will': 150, fear: 300, injury: 250, 'broken-word': 100, 'hurts-loved': 100, 'others-punished': 100,
  };
  /** What somebody does at dawn in the yard, who has hands of their own there, after all that has happened between you. */
  function dawn(i: Int, ours: Int, theirs: Int): Decision['does'] {
    const roll = dice(22), one = (what: string, perMille: Int): boolean => roll.chance(perMille, what, String(i)), many = (what: string, most: Int): Int => roll.int(0, most, what, String(i));
    const kinds = KINDS.filter((kind) => one(kind, CHANCES[kind] ?? 0));
    if (one('says', 700)) kinds.push(one('good', 500) ? 'sentence-good' : 'sentence-bad');
    const life: Piece = { who: { courage: many('courage', 5), card: { elsewhere: one('door', 500) ? [UNCLE] : [] } } };
    const { s, a } = scene(coded(sample(1, 7 * i)[0]!, many('pro', 99), many('con', 99)), life, facing(ours, theirs, 'l:town/yard', DRUSK), ...holds(...kinds));
    return answer(s, a).decision.does;
  }
  proof('One dawn with nobody behind you and with thirty is answered otherwise in a third of deals', () => { // (22), trial 46 to 58
    // UNCLEAR: (22) does not say how many stand on the other side. Here they are those of TT 9: forty, thirty, twelve and forty-five in turn.
    const theirs = (i: Int): Int => [40, 30, 12, 45][i % 4]!;
    expect(3 * upTo(96).filter((i) => dawn(i, 0, theirs(i)) !== dawn(i, 30, theirs(i))).length).toBeGreaterThanOrEqual(96);
  });

  proof('Six orders without a why each season bring as many breakdowns as none, even if they are chosen to relieve', () => { // (22)
    const AIMS = [...new Set([...POSTS.flatMap((p) => p.aims), ...Object.values(AIM_OF).map(([aim]) => aim)])];
    /** Of all aims, bare or left open, the one that weighs least on somebody with that code and post. Those that ask for their lead come first. */
    function chosen(who: PersonId, code: Code, post: string): Act {
      const s = stage({ [who]: { code, post, inner: 3 } }), { lead } = strong(layers(code).type);
      const tried = AIMS.flatMap((aim) => [[], GAPS].map((left) => {
        const a = act('order', { to: who, say: sentence(aim, { about: MILL, left }) }), f = happen(s, a);
        return { a, costs: 2 * mind().api.read(who, f, s).inner.load - Number(f.charges.some((c) => c.fn === lead && c.mode === 'asked')) };
      }));
      return tried.reduce((x, y) => (y.costs < x.costs ? y : x)).a;
    }
    /** Seven at your table for four years, every other one in the post that costs them most. */
    const breakdowns = (table: Int, orders: boolean): Int => {
      const cast = upTo(7).map((i): [PersonId, Somebody & { code: Code; post: { job: string; at: PlaceId[] } }] => {
        const code = dice(table).pick(codes(), 'code', String(i)), person = stage({ [RADDA]: { code } }).slices.court.people[RADDA]!;
        const costs = POSTS.map((p) => mind().api.fit(person, p).loadPerSeason), dear = costs.indexOf(Math.max(...costs));
        return [`p:seat-${i + 1}`, { code, seat: (i + 1) as 1, post: { job: POSTS[i % 2 ? (5 * table + 7 * i) % 18 : dear]!.id, at: [`l:town/${i}`] } }];
      });
      const s = stage(Object.fromEntries(cast), { now: 0, seed: table }), all = orders ? cast.map(([who, { code, post }]) => chosen(who, code, post.job)) : [];
      return total(upTo(16 * 6).map(() => { // Every fifteen days
        for (const a of all) read(s, a.to[0]!, happen(s, { ...a }));
        return live(s, 15).facts.filter((f) => f.kind === 'broke-down').length;
      }));
    };
    const [none, six] = [false, true].map((orders) => total(upTo(8).map((table) => breakdowns(table, orders)))) as [Int, Int];
    expect(none).toBeGreaterThan(3);
    expect(10 * Math.abs(six - none), `${none} without orders, ${six} with them`).toBeLessThanOrEqual(none); // Within a tenth
  }, 300_000);
});
