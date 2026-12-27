/** The stage itself, without the package: a toy stands in for Mind. */
import { describe, expect, it } from 'vitest';
import type { Fact, MindApi, Reading, State, System } from '@holds/contracts';
import {
  act, answer, answersDiffer, charge, codes, copy, day, DAY, dice, differ, exchange, fact, FNS, GAPS, goal, happen, hear, HOUSE, kit, layers, live,
  mind, ORDERS, pairKey, PLAIN, POSTS, postKind, proof, read, readAll, RESTED, sample, sentence, share, stage, stanceOf, TOWN, trace, TYPES,
  withStrain, withType, written, YOU,
} from './stage.ts';
import type { Mind, Options } from './stage.ts';

/** Every act is F+2 asked of whoever it is said to, every reading adds 1 load, and the answer repeats how it landed. */
const api = {
  charge: (a) => [charge('F+2 asked', a.to)],
  read: (who, f, s): Reading => ({
    who, fact: f.id, as: 'nothing', step: 1, because: [{ kind: 'manner', weight: 1, fact: f.id, fn: 'F', line: 'because.manner.F1' }],
    stance: { ...stanceOf(s, who, f.by ?? YOU), sentence: { line: `heard.${JSON.stringify(f.data)}`, from: [f.id] } },
    inner: { ...s.slices.mind.inner[who]!, load: s.slices.mind.inner[who]!.load + 1 },
  }),
  decide: (who, about, s) => ({
    by: who, about, does: s.slices.mind.landed[who]?.step === 1 ? 'as-you-would' : 'stalls', asksFor: null, hides: null,
    because: [{ kind: 'manner', weight: s.slices.mind.inner[who]!.load, fact: null, fn: null, line: '' }],
  }),
} as Partial<MindApi> as MindApi;
/** One due a week. Each adds 1 load to Radda and makes a sign that she sees. */
const system: System<'mind'> = {
  owns: 'mind',
  begin: (_s, c) => {
    c.mine.cards = {};
    return { mine: c.mine, facts: [], dues: [{ at: 7 * DAY, to: 'mind', what: 'week', data: null }], acts: [] };
  },
  due: (d, c) => {
    c.mine.inner['p:radda']!.load++;
    return {
      mine: c.mine, dues: [{ ...d, at: d.at + 7 * DAY }], acts: [],
      facts: [{ kind: 'sign', at: d.at, where: TOWN, by: null, who: [], act: null, data: { line: 'sign.week' }, charges: [], cause: [], seenBy: ['p:radda'] }],
    };
  },
  hear: (_f, c) => ({ mine: c.mine, facts: [], dues: [], acts: [] }),
  news: (who, h, c) => { c.mine.landed[who] = { fact: h.fact, step: 0 }; return { mine: c.mine, facts: [], dues: [], acts: [] }; },
};
const toy = (o?: Options): Mind => ({ api, system, kit: kit(o, () => api) });
const count = (all: readonly unknown[]): number[] => [...new Set(all)].map((x) => all.filter((y) => y === x).length);

proof('Mind can be made, and its own answers are found through the kit', () => {
  expect(mind().system.owns).toBe('mind');
  expect(mind().kit.ask.mind).toBe(mind().api);
  expect(mind({ court: { knows: () => null } })).not.toBe(mind());
});

describe('dice', () => {
  it('fall the same for the same key, and otherwise for another key or seed', () => {
    const roll = (seed: number, ...key: string[]) => dice(seed).int(0, 1_000_000, ...key);
    expect(roll(1, 'code', 'p:radda')).toBe(roll(1, 'code', 'p:radda'));
    expect(new Set([roll(1, 'a', 'b'), roll(1, 'ab'), roll(1, 'b', 'a'), roll(2, 'a', 'b'), roll(1, 'a', 'c')]).size).toBe(5);
  });

  it('are spread evenly over near keys, over pairs of rolls, and over seeds', () => {
    const near = Array.from({ length: 8000 }, (_, i) => dice(1).int(1, 8, 'spread', String(i)));
    const pairs = Array.from({ length: 8000 }, (_, i) => `${dice(1).int(0, 3, 'one', String(i))}${dice(1).int(0, 1, 'two', String(i))}`);
    const seeds = Array.from({ length: 8000 }, (_, i) => dice(i).int(1, 8, 'spread'));
    // 1,000 of each is the mean, and 120 is four times the usual distance from it.
    for (const rolls of [near, pairs, seeds]) {
      expect(count(rolls)).toHaveLength(8);
      for (const n of count(rolls)) expect(Math.abs(n - 1000)).toBeLessThan(120);
    }
    expect(Math.abs(share(near, (_, i) => dice(1).chance(300, 'chance', String(i))) - 30)).toBeLessThanOrEqual(2);
  });

  it('pick only what is there', () => {
    expect(TYPES).toContain(dice().pick(TYPES, 'type'));
    expect(() => dice().pick([], 'type')).toThrow('Nothing to pick from');
  });
});

describe('codes', () => {
  it('are 16 types in 24 orders of four letters', () => {
    expect(new Set(TYPES).size).toBe(16);
    expect(new Set(ORDERS).size).toBe(24);
    for (const o of ORDERS) expect([...o].sort().join('')).toBe('CDHN');
    expect(new Set(codes()).size).toBe(384);
  });

  it('are dealt evenly to a sample', () => {
    for (const from of [0, 16, 128, 368]) {
      const few = sample(16, from).map(layers), more = sample(64, from).map(layers);
      expect(count(few.map((l) => l.type))).toEqual(Array(16).fill(1));
      expect(count(few.map((l) => l.letters[0]))).toEqual([4, 4, 4, 4]);
      expect(new Set(more.map((l) => l.type + l.letters[0])).size).toBe(64);
      for (const n of count(more.map((l) => l.letters[1]))) expect(Math.abs(n - 16)).toBeLessThanOrEqual(3);
    }
    expect(sample(3)).toEqual(sample(3));
  });

  it('change in one layer at a time', () => {
    expect(withType('SEE-CDHN-T', 'LSI')).toBe('LSI-CDHN-T');
    expect(withStrain('SEE-CDHN', 'L')).toBe('SEE-CDHN-L');
    expect(withStrain('SEE-CDHN-L', null)).toBe('SEE-CDHN');
    expect(exchange('SEE-CDHN', 1, 4)).toBe('SEE-NDHC');
    expect(() => layers('SEE-CDHH')).toThrow('is no code');
  });
});

describe('acts and charges', () => {
  it('are written as in people.md', () => {
    const c = charge('F-3 pressed', ['p:radda', 'p:morl'], { harm: true, act: 'threatened' });
    expect(c).toEqual({ fn: 'F', sign: -1, size: 3, mode: 'pressed', on: ['p:radda', 'p:morl'], harm: true, act: 'threatened' });
    expect(written(c)).toBe('F-3 pressed harm on p:morl p:radda');
    expect(written(charge('T 1 gave'))).toBe('T 1 gave shown');
  });

  it('leave open only what is not filled', () => {
    expect(sentence('hold').left).toEqual([]);
    expect(sentence('hold', { about: 'l:ford', means: { bands: ['b:riders'] }, left: GAPS }).left).toEqual(['at', 'by', 'doNot', 'ifThen', 'tellMe', 'why']);
    expect(act('order', { to: 'p:radda', say: sentence('hold') })).toMatchObject({ by: YOU, to: ['p:radda'], venue: 'hall', before: [], give: [], until: null });
  });

  it('know the eighteen posts of people.md 9', () => {
    expect(POSTS).toHaveLength(18);
    expect(new Set(POSTS.map((p) => p.id)).size).toBe(18);
    expect(postKind('side_captain').needs).toEqual({ F: 3, P: 1 });
  });
});

describe('the stage', () => {
  it('is a whole State of whole numbers, also with nobody on it', () => {
    const full = stage({ 'p:radda': { post: ['side_captain', 'judge'], seat: 3, near: [YOU] } }, { bands: { 'b:riders': { captain: 'p:radda' } } });
    for (const s of [stage(), full]) {
      expect(Object.keys(s.slices).sort()).toEqual(['affairs', 'chronicle', 'court', 'land', 'mind', 'rivals', 'time', 'voice', 'war']);
      expect(JSON.parse(JSON.stringify(s))).toEqual(s);
      expect(numbers(s).filter((n) => !Number.isInteger(n))).toEqual([]);
      expect(s.slices.court.leader).toBe(YOU);
      expect(s.slices.court.people[YOU]?.code).toBeNull();
      expect(s.slices.court.seats).toHaveLength(7);
    }
  });

  it('fills in whatever a test does not name', () => {
    const s = stage({ 'p:radda': { code: 'SEE-CDHN', kin: { 'p:morl': 'child' }, inner: 3, card: { caresFor: ['p:morl', 'p:widow'] }, home: HOUSE } });
    const { court, mind: m, time, land } = s.slices;
    expect(Object.keys(court.people)).toEqual([YOU, 'p:radda', 'p:morl', 'p:widow']);
    expect(court.people['p:morl']).toMatchObject({ code: PLAIN, honesty: 3, courage: 3, home: 'l:town/morl', kin: [{ who: 'p:radda', as: 'parent' }] });
    expect(court.doorkeeper).toBe('p:radda');
    expect(m.inner).toEqual({ 'p:radda': { ...RESTED, load: 3 }, 'p:morl': RESTED, 'p:widow': RESTED });
    expect(m.cards['p:radda']).toMatchObject({ caresFor: ['p:morl', 'p:widow'], elsewhere: [], rolls: { pro: 50, con: 50, silence: 5 } });
    expect(Object.keys(m.pairs)).toHaveLength(6);
    expect(time.bodies['p:widow']?.at).toBe(TOWN);
    expect(Object.keys(land.places)).toEqual([TOWN]);
  });

  it('makes the facts that opinions, silences and hardships rest on', () => {
    const s = stage({ 'p:radda': {
      stance: { sentence: 'bad', injuries: ['f:shame'], far: { F: 2 } }, toward: { 'p:morl': { owes: [{ fact: 'f:meal', size: 2 }] } },
      silences: [{ fact: 'f:spears', rung: 3 }], near: [YOU], pair: { 'p:morl': { parts: 2 } },
    } });
    expect(stanceOf(s, 'p:radda')).toMatchObject({
      injuries: [{ fact: 'f:shame', repairedBy: null }], picture: { far: { F: 2, S: 0 }, near: { F: 0 } }, sentence: { line: 'sentence.L1.bad' },
    });
    expect(stanceOf(s, 'p:radda', 'p:morl').owes).toEqual([{ fact: 'f:meal', size: 2 }]);
    expect(stanceOf(s, 'p:morl').sentence.line).toBe('sentence.none');
    expect(s.slices.mind.silences['p:radda']).toEqual([{ fact: 'f:spears', about: YOU, rung: 3, because: 'fear' }]);
    expect(s.slices.mind.pairs[pairKey(YOU, 'p:radda')]?.hardship).toBe('f:hardship-radda-you');
    expect(s.slices.mind.pairs[pairKey('p:radda', 'p:morl')]).toEqual({ since: 0, hardship: null, flipsAt: 54, parts: 2 });
    expect(Object.keys(s.facts).sort()).toEqual(['f:hardship-radda-you', 'f:meal', 'f:sentence-radda-you', 'f:shame', 'f:spears']);
    expect(s.slices.court.heard[YOU]?.some((h) => h.fact === 'f:spears')).toBe(false);
  });

  it('shares nothing with another stage', () => {
    const radda = { card: { caresFor: ['p:morl' as const] }, skill: { command: 4 } };
    const one = stage({ 'p:radda': radda }), other = stage({ 'p:radda': radda });
    one.slices.mind.cards['p:radda']!.caresFor.pop();
    one.slices.court.people['p:radda']!.skill.command = 1;
    expect(other.slices.mind.cards['p:radda']?.caresFor).toEqual(['p:morl']);
    expect(other.slices.court.people['p:radda']?.skill.command).toBe(4);
  });

  it('refuses two people in one place', () => {
    expect(() => stage({ 'p:a': { seat: 1 }, 'p:b': { seat: 1 } })).toThrow('seat 1');
    expect(() => stage({ 'p:a': { post: 'judge' }, 'p:b': { post: 'judge' } })).toThrow('j:judge@l:town');
  });

  it('keeps the index and what people have heard in the order of time', () => {
    const s = stage({ 'p:radda': {} });
    const now = fact(s, 'fire', { where: 'l:town/gate', who: ['p:radda'] });
    const past = fact(s, 'post.given', { at: day(3), by: YOU, who: ['p:radda'], data: { post: 'j:judge@l:town', faceToFace: true } });
    const power = fact(s, 'place.left', { where: 'l:ford', data: { from: 'w:you', to: 'w:hill' } });
    expect(s.about['p:radda']).toEqual([past.id, now.id]);
    expect(s.about[TOWN]).toEqual([past.id, now.id]);
    expect(s.about['l:town/gate']).toEqual([now.id]);
    expect(s.about['w:hill']).toEqual([power.id]);
    expect(s.slices.court.heard['p:radda']?.map((h) => h.fact)).toEqual([past.id, now.id]);
  });
});

describe('what is done', () => {
  const cast = (): State => stage({ 'p:radda': {}, 'p:bredo': {}, 'p:corrow': {} });

  it('becomes one fact with its charges, seen by the room, or by whoever gets the letter', () => {
    const s = cast();
    const order = act('order', { to: 'p:radda', before: ['p:bredo'], say: sentence('hold') });
    expect(happen(s, order, {}, toy())).toMatchObject({
      kind: 'order.given', by: YOU, who: ['p:radda'], act: order, charges: [charge('F+2 asked', ['p:radda'])], seenBy: [YOU, 'p:radda', 'p:bredo'],
    });
    expect(happen(s, { ...order, venue: 'letter' }, {}, toy()).seenBy).toEqual(['p:radda']);
    const told = happen(s, act('tell', { to: 'p:radda', claims: goal('comes', 'p:drusk') }), {}, toy());
    expect(told).toMatchObject({ kind: 'said', data: { claims: { that: 'comes' } } });
    const sworn = happen(s, act('swear', { to: 'p:radda', until: day(500) }), {}, toy());
    // What is said to be coming is a word they can hold against you, for 30 days, or ten days longer than its date.
    expect(Object.values(s.slices.court.vows)).toMatchObject([
      { kind: 'forecast', due: s.slices.time.now + 30 * DAY, state: 'open' }, { kind: 'oath', due: day(500), heard: [YOU, 'p:radda'], state: 'open' },
    ]);
    expect(sworn.data).toEqual({ vow: Object.keys(s.slices.court.vows)[1] });
  });

  it('brings the news to whoever is told it, with the teller as the one who brought it', () => {
    const s = cast(), gift = happen(s, act('share', { by: 'p:bredo', to: 'p:widow' }), { seenBy: ['p:bredo', 'p:widow'] }, toy());
    happen(s, act('tell', { by: 'p:bredo', to: 'p:radda', about: gift.id, claims: goal('stays', 'p:widow') }), {}, toy());
    expect(s.slices.court.heard['p:radda']?.some((h) => h.fact === gift.id) ?? false).toBe(false);
    happen(s, act('tell', { by: 'p:bredo', to: 'p:radda', about: gift.id }), {}, toy());
    expect(s.slices.court.heard['p:radda']?.filter((h) => h.fact === gift.id)).toMatchObject([{ from: 'p:bredo' }]);
  });

  it('is read first and decided on afterwards', () => {
    const s = cast(), before = copy(s);
    const got = answer(s, act('ask', { to: 'p:radda', about: 'l:ford' }), undefined, toy());
    expect(got.decision.does).toBe('as-you-would');
    expect(got.decision.because[0].weight).toBe(1);
    expect(s.slices.mind.landed['p:radda']).toEqual({ fact: got.fact.id, step: 1 });
    expect(s.slices.mind.stances['p:radda']).toEqual([got.reading.stance]);
    expect(s.slices.mind.inner['p:bredo']).toEqual(before.slices.mind.inner['p:bredo']);
  });

  it('is read only by those who have heard, as they heard it, and never by you', () => {
    const s = cast();
    const f = happen(s, act('tell', { to: 'p:radda', claims: goal('dies', 'p:drusk') }), {}, toy());
    expect(Object.keys(readAll(s, f, toy()))).toEqual(['p:radda']);
    expect(() => read(s, 'p:corrow', f, toy())).toThrow('has not heard');
    expect(() => read(s, YOU, f, toy())).toThrow('is the leader');
    hear(s, 'p:corrow', f, { from: 'p:radda', as: { claims: goal('comes', 'p:drusk') } });
    expect(read(s, 'p:corrow', f, toy()).stance.sentence.line).toContain('comes');
  });
});

describe('the services', () => {
  it('answer from the State, unless a test puts something in their place', () => {
    const s = stage({ 'p:radda': { post: 'judge', home: HOUSE } }, { bands: { 'b:guard': { captain: 'p:radda', men: 40 } } });
    const f = fact(s, 'fire', { who: ['p:radda'] });
    const { ask } = kit({ land: { doors: () => ['w:hill'] } }, () => api);
    expect(ask.court.under(HOUSE, s)).toEqual([YOU, 'p:radda']);
    expect(ask.court.post('p:radda', s).map((p) => p.job)).toEqual(['judge']);
    expect(ask.court.knows('p:radda', f.id, s)?.how).toBe('saw');
    expect(ask.court.knows(YOU, f.id, s)).toBeNull();
    expect(ask.war.strength(TOWN, s)).toBe(40);
    expect(ask.land.doors('p:radda', s)).toEqual(['w:hill']);
    expect(ask.land.ties('p:radda', 'w:you', s)).toEqual([]);
    expect(ask.mind).toBe(api);
  });

  it('know the knobs, turned or not, and refuse one that does not exist', () => {
    const knobs = [{ id: 'mind.a', value: 5, min: 0, max: 9, unit: '', why: '' }];
    expect(kit({ content: { knobs } }).tune('mind.a')).toBe(5);
    expect(kit({ content: { knobs }, tune: { 'mind.a': 0 } }).tune('mind.a')).toBe(0);
    expect(() => kit({ content: { knobs } }).tune('mind.b')).toThrow('no knob');
    expect(() => kit({ content: { knobs }, tune: { 'mind.b': 1 } })).toThrow('no knob');
    expect(kit().content.posts.length).toBeGreaterThanOrEqual(18);
  });
});

it('lets Mind live through three weeks by its own calendar, and through the next one after that', () => {
  const s = stage({ 'p:radda': {} }, { now: 0 });
  const { facts } = live(s, 21, toy());
  expect(facts.map((f: Fact) => f.at)).toEqual([7 * DAY, 14 * DAY, 21 * DAY]);
  expect(live(s, 7, toy()).facts).toHaveLength(1);
  expect(s.slices.time.now).toBe(28 * DAY);
  expect(s.slices.mind.inner['p:radda']?.load).toBe(4);
  expect(s.slices.mind.landed['p:radda']?.fact).toBe(s.about[TOWN]?.at(-1));
  expect(Object.keys(s.slices.mind.cards)).toEqual(['p:radda']);
});

it('tells two reactions apart by total, load and loudest function, and by nothing else', () => {
  const s = stage({ 'p:radda': {} });
  const one = api.read('p:radda', happen(s, act('ask', { to: 'p:radda' }), {}, toy()), s), why = one.because[0];
  const other = (more: Partial<Reading>): Reading => ({ ...one, ...more });
  expect(trace(one)).toEqual({ total: 1, as: 'nothing', step: 1, load: 1, loudest: 'F' });
  expect(differ(one, other({ inner: { ...one.inner, fuel: 0 }, because: [{ ...why, line: 'because.manner.F2' }] }))).toBe(false);
  expect(differ(one, other({ inner: { ...one.inner, load: 2 } }))).toBe(true);
  expect(differ(one, other({ because: [{ ...why, weight: 2 }] }))).toBe(true);
  for (const fn of FNS) expect(differ(one, other({ because: [{ ...why, fn }] }))).toBe(fn !== 'F');
  const yes = api.decide('p:radda', act('ask'), s);
  expect(answersDiffer(yes, { ...yes, because: [why] })).toBe(false);
  expect(answersDiffer(yes, { ...yes, asksFor: goal('gets', 'p:radda', 'b:riders') })).toBe(true);
});

function numbers(x: unknown): number[] {
  if (typeof x === 'number') return [x];
  return x && typeof x === 'object' ? Object.values(x).flatMap(numbers) : [];
}
