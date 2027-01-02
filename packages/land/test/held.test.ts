/** How a land is held: conquest.md, sections 3 and 5. Taken, accepted, and then run by somebody the ruler has named. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Act, Ctx, Decision, Fact, FactId, FactOf, Goal, Holding, NewFact, Outcome, PersonId, Place, PlaceId, PowerId, State, Vow } from '@holds/contracts';
import { ctxOf, emptyState, kitWith, personOf, placeOf, store } from '../lab/state.ts';
import { accepted, answering, whoseNow, withHeld } from '../src/held.ts';
import { follow, joined } from '../src/join.ts';
import { nothing } from '../src/wave.ts';

const DAY = 1440, YOU: PowerId = 'w:you', HIS: PowerId = 'w:targutai', LAND: PlaceId = 'l:deluun', HOLDER: PersonId = 'p:alak', VOICE: PersonId = 'p:old-one';
let s: State, c: Ctx<'land'>, n: number;
const fact = (f: Partial<NewFact> & { kind: string }): NewFact => ({ at: s.slices.time.now, where: null, by: null, who: [], act: null, data: null, charges: [], cause: [], seenBy: [], ...f }) as unknown as NewFact;
const act = (a: Partial<Act> & Pick<Act, 'by' | 'verb'>): Act => ({ to: [], venue: 'hall', at: LAND, before: [], about: null, say: null, give: [], want: [], until: null, ...a });
const place = (id: PlaceId, holder: PersonId | null, voice: PersonId | null, answersTo: PowerId | null, held: Holding | null): Place => ({
  id, name: id, people: 'n:suldus', x: 0, y: 0, kind: 'pasture', households: 200, larder: 0, stock: { grain: 0, silver: 0, hands: 200 }, wall: 0, gift: null, holder, voice, answersTo, held, works: [],
});
const power = (id: PowerId, head: PersonId, seat: PlaceId, under: PowerId | null = null): void => { s.slices.rivals.powers[id] = { id, name: id, head, seat, council: [], heir: null, under, custom: 'custom.eldest' }; };

beforeEach(() => {
  s = emptyState(1);
  s.slices.time.now = 100 * DAY;
  n = 0;
  for (const p of [place('l:blue-lake', 'p:you', 'p:you', YOU, 'own'), place(LAND, HOLDER, VOICE, HIS, 'sworn'), place('l:lower-onon', 'p:targutai', 'p:targutai', HIS, 'own')]) s.slices.land.places[p.id] = p;
  for (const [id, at] of [['p:you', 'l:blue-lake'], ['p:captain', 'l:blue-lake'], [HOLDER, LAND], [VOICE, LAND], ['p:targutai', 'l:lower-onon']] as const) s.slices.court.people[id] = personOf({ id, as: 'household', at, people: 'n:suldus' }, 0);
  power(YOU, 'p:you', 'l:blue-lake');
  power(HIS, 'p:targutai', 'l:lower-onon');
  c = ctxOf(s, kitWith());
  turn = (f) => { if ((f.kind === 'place.left' || f.kind === 'place.joined') && f.where) (s.slices.land.kept[f.where] ??= []).push(f.id); return nothing(c); };
});

/** What Land makes of a fact, as its index puts the answers together. `turn` stands for the wave, which keeps every change and may take a land to whoever it swears to. */
let turn: (f: Fact) => Outcome<'land'>;
const land = (f: Fact): Outcome<'land'> => { const had = whoseNow(f, c), out = follow(f, c, turn, 10, 40), yes = accepted(f, c, had); return withHeld(c, yes ? joined(c, out, yes) : out); };
/** Something happens, and everything Land makes of it gets its id and is heard too. */
function happens(f: NewFact): Fact[] {
  const first = s.facts[store(s, f)]!, ids: FactId[] = [];
  for (const x of land(first).facts) ids.push(store(s, { ...x, cause: x.cause.map((y) => (typeof y === 'number' ? ids[y]! : y)) } as NewFact));
  for (const id of ids) expect(land(s.facts[id]!).facts).toEqual([]);
  return [first, ...ids.map((id) => s.facts[id]!)];
}
const helds = (): FactOf<'place.held'>[] => Object.values(s.facts).filter((f): f is FactOf<'place.held'> => f.kind === 'place.held');
const story = (): string[] => helds().map((f) => `${f.data.was} ${f.data.how} ${f.data.to}`);
const storm = (at: PlaceId = LAND): Fact[] => {
  s.slices.war.bands['b:guard'] = { id: 'b:guard', of: YOU, captain: 'p:captain', from: null, men: 300, mounted: true, at, homeBy: null, food: 0, unpaid: 0 };
  return happens(fact({ kind: 'gate.opened', where: at, by: 'p:captain', seenBy: ['p:captain', HOLDER] }));
};
function vow(by: PersonId, give: Goal[], more: Partial<Vow> = {}): Fact[] {
  const id = `v:${n++}` as const, words = act({ by, verb: 'swear', to: ['p:you'], give });
  s.slices.court.vows[id] = { id, kind: 'oath', by, to: ['p:you'], words, heard: [], due: null, state: 'open', ...more };
  return happens(fact({ kind: 'vow.made', where: LAND, by, who: ['p:you'], act: words, data: { vow: id }, seenBy: [by, 'p:you'] }));
}
const answers = (who: PersonId, does: Decision['does'], want: Goal[], verb: Act['verb'] = 'swear'): Fact[] =>
  happens(fact({ kind: 'answered', where: LAND, by: who, who: ['p:you'], act: act({ by: 'p:you', verb, to: [who], want }), data: { does, asksFor: null }, seenBy: [who, 'p:you'] }));
function governor(who: PersonId, job = 'governor', of: PowerId = YOU): Fact[] {
  const id = `j:${job}@${LAND}` as const;
  s.slices.court.posts[id] = { id, of, at: [LAND], job, who, since: s.slices.time.now, givenBy: 'p:you', handedOver: null, unpaid: 0 };
  return happens(fact({ kind: 'post.given', where: 'l:blue-lake', by: 'p:you', who: [who], data: { post: id, faceToFace: false }, seenBy: ['p:you', who] }));
}
const stays = (who: PersonId, what: Goal['what'] = YOU): Goal => ({ that: 'stays', who, what });

describe('who answers to whom', () => {
  it('goes all the way down, and a circle ends', () => {
    power('w:small', 'p:small', 'l:a', HIS);
    power('w:smaller', 'p:smaller', 'l:b', 'w:small');
    expect([...answering(s, HIS)].sort()).toEqual(['w:small', 'w:smaller', HIS]);
    expect([...answering(s, 'w:smaller')]).toEqual(['w:smaller']);
    s.slices.rivals.powers[HIS]!.under = 'w:smaller';
    expect([...answering(s, 'w:small')].sort()).toEqual(['w:small', 'w:smaller', HIS]);
  });
});

describe('a land that is taken', () => {
  it('is held by force, then sworn, then your own, and each step is one fact', () => {
    const taken = storm();
    expect(taken.map((f) => f.kind)).toEqual(['gate.opened', 'place.left', 'place.joined', 'place.held']);
    expect(taken[3]).toMatchObject({ where: LAND, by: 'p:captain', cause: [taken[2]!.id], data: { to: YOU, how: 'force', was: 'sworn' }, seenBy: ['p:captain', HOLDER] });
    expect(placeOf(s, LAND).held).toBe('force');
    const word = vow(HOLDER, [stays(HOLDER)]);
    expect(word[1]).toMatchObject({ kind: 'place.held', by: HOLDER, cause: [word[0]!.id], data: { how: 'sworn', was: 'force' } });
    expect(placeOf(s, LAND).held).toBe('sworn');
    const named = governor('p:captain');
    expect(named[1]).toMatchObject({ kind: 'place.held', by: 'p:you', cause: [named[0]!.id] });
    expect(placeOf(s, LAND).held).toBe('own');
    expect(story()).toEqual([`sworn force ${YOU}`, `force sworn ${YOU}`, `sworn own ${YOU}`]);
  });
  it('stays held by force for as long as nobody has said yes', () => {
    storm();
    const not: Goal = { ...stays(HOLDER), not: true };
    vow('p:captain', [stays('p:captain')]);
    vow(HOLDER, [stays(HOLDER, HIS)]);
    vow(HOLDER, [not]);
    vow(HOLDER, [{ that: 'gets', who: 'p:you', what: 's:horses', n: 9 }]);
    vow(HOLDER, [stays(HOLDER)], { kind: 'threat' });
    vow('p:you', [stays(HOLDER)]);
    for (const does of ['refuses', 'stalls', 'asks-for', 'says-yes-does-little', 'leaves'] as const) answers(HOLDER, does, [stays(HOLDER)]);
    answers(HOLDER, 'as-you-would', []);
    answers(HOLDER, 'as-you-would', [stays(HOLDER)], 'ask');
    happens(fact({ kind: 'people.accepted', data: { people: 'n:kerait', to: YOU, from: null } }));
    happens(fact({ kind: 'people.accepted', data: { people: 'n:suldus', to: HIS, from: null } }));
    s.slices.time.now += 900 * DAY;
    happens(fact({ kind: 'came', where: LAND, by: 'p:you', data: { from: 'l:blue-lake' } }));
    expect(placeOf(s, LAND).held).toBe('force');
    expect(story()).toHaveLength(1);
  });
  it('accepts through whoever speaks for it, by a promise, by a yes to your oath, or with its whole people', () => {
    const ways: (() => unknown)[] = [
      () => vow(VOICE, [stays(VOICE, 'p:you')], { kind: 'promise' }),
      () => vow(HOLDER, [stays(LAND as never)]),
      () => vow(HOLDER, [{ that: 'holds', who: YOU, what: LAND }]),
      () => answers(VOICE, 'own-way', [{ that: 'gets', who: 'p:you', what: LAND }]),
      () => answers(HOLDER, 'usual', [stays(HOLDER)]),
      () => happens(fact({ kind: 'people.accepted', by: HOLDER, who: [HOLDER], data: { people: 'n:suldus', to: YOU, from: HIS } })),
    ];
    for (const way of ways) {
      Object.assign(placeOf(s, LAND), { answersTo: YOU, held: 'force' });
      way();
      expect(placeOf(s, LAND).held).toBe('sworn');
    }
    expect(story()).toEqual(ways.map(() => `force sworn ${YOU}`));
  });
  it('is your own at once if you name somebody before anybody there has accepted', () => {
    storm();
    governor('p:captain');
    expect(story()).toEqual([`sworn force ${YOU}`, `force own ${YOU}`]);
  });
  it('is your own also where the ruler was beaten in his seat and a captain sits down in it', () => {
    storm('l:lower-onon');
    expect(placeOf(s, 'l:lower-onon')).toMatchObject({ holder: null, held: 'force' });
    s.slices.court.posts['j:governor@l:lower-onon'] = { id: 'j:governor@l:lower-onon', of: YOU, at: ['l:lower-onon'], job: 'governor', who: 'p:captain', since: 0, givenBy: 'p:you', handedOver: 0, unpaid: 0 };
    happens(fact({ kind: 'post.given', by: 'p:you', who: ['p:captain'], data: { post: 'j:governor@l:lower-onon', faceToFace: true } }));
    expect(placeOf(s, 'l:lower-onon')).toMatchObject({ holder: 'p:captain', held: 'own' });
  });
});

it.each([['some days ago', false], ['so long ago that the land no longer knows when', true]])('says once how a land is held that goes from one ruler to another by an oath, and not that it has accepted both, taken %s', (_when, forgotten) => {
  storm();
  if (forgotten) s.slices.land.kept[LAND] = [];
  const keeps = turn;
  turn = (f) => {
    if (f.kind !== 'answered') return keeps(f);
    placeOf(s, LAND).answersTo = HIS;
    const data = { from: YOU, to: HIS };
    return { ...nothing(c), facts: [fact({ kind: 'place.left', where: LAND, by: HOLDER, data, cause: [f.id] }), fact({ kind: 'place.joined', where: LAND, by: HOLDER, data, cause: [0, f.id] })] as Outcome<'land'>['facts'] };
  };
  happens(fact({ kind: 'answered', where: LAND, by: HOLDER, act: act({ by: 'p:targutai', verb: 'swear', to: [HOLDER], want: [{ that: 'gets', who: HIS, what: LAND }] }), data: { does: 'as-you-would', asksFor: null } }));
  expect(story()).toEqual([`sworn force ${YOU}`, `force sworn ${HIS}`]);
});

describe('a land that has sworn', () => {
  beforeEach(() => { Object.assign(placeOf(s, LAND), { answersTo: YOU, held: 'sworn' }); });
  it('stays sworn if you name its own chief, give another post, or if another ruler names somebody', () => {
    governor(HOLDER);
    governor('p:captain', 'judge');
    governor('p:captain', 'governor', HIS);
    vow(HOLDER, [stays(HOLDER)]);
    expect(story()).toEqual([]);
    expect(placeOf(s, LAND).held).toBe('sworn');
  });
  it('is nobody’s once it has left everybody, and there is no fact for that', () => {
    placeOf(s, LAND).answersTo = null;
    const out = { ...nothing(c), facts: [fact({ kind: 'place.left', where: LAND, data: { from: YOU, to: null } })] } as Outcome<'land'>;
    expect(withHeld(c, out)).toBe(out);
    expect(placeOf(s, LAND).held).toBeNull();
  });
  it('is sworn to the next ruler if it goes there by itself, and its chief runs it if they are that ruler', () => {
    const goes = (to: PowerId): Outcome<'land'> => withHeld(c, { ...nothing(c), facts: [fact({ kind: 'place.left', where: LAND, data: { from: YOU, to } }), fact({ kind: 'place.joined', where: LAND, data: { from: YOU, to }, cause: [0] })] } as Outcome<'land'>);
    expect(goes(HIS).facts.map((f) => [f.kind, f.cause])).toEqual([['place.left', []], ['place.joined', [0]], ['place.held', [1]]]);
    expect(placeOf(s, LAND).held).toBe('sworn');
    power('w:alak', HOLDER, LAND);
    expect(goes('w:alak').facts.at(-1)).toMatchObject({ data: { how: 'own', was: 'sworn', to: 'w:alak' } });
  });
});

it('keeps the numbers among the causes right when facts come in between', () => {
  const other: PlaceId = 'l:lower-onon', gate = store(s, fact({ kind: 'gate.opened', where: LAND })), turn = (kind: 'place.left' | 'place.joined', where: PlaceId, cause: (FactId | number)[]): NewFact => fact({ kind, where, data: { from: HIS, to: YOU }, cause });
  const out = { ...nothing(c), facts: [turn('place.left', LAND, [gate]), turn('place.joined', LAND, [0]), turn('place.left', other, [1]), turn('place.joined', other, [2, 0]), fact({ kind: 'moved-house', where: other, data: { to: LAND, households: 3 }, cause: [3, gate] })] } as Outcome<'land'>;
  const got = withHeld(c, out).facts;
  expect(got.map((f) => f.kind)).toEqual(['place.left', 'place.joined', 'place.held', 'place.left', 'place.joined', 'place.held', 'moved-house']);
  expect(got.map((f) => f.cause)).toEqual([[gate], [0], [1], [1], [3, 0], [4], [4, gate]]);
  // The storm reaches the first land through the fact before it. The second one only followed, and nobody opened a gate there.
  expect([placeOf(s, LAND).held, placeOf(s, other).held]).toEqual(['force', 'sworn']);
});

it('leaves the old country as it is', () => {
  for (const p of Object.values(s.slices.land.places)) delete p.held;
  const before = JSON.stringify(placeOf(s, 'l:blue-lake'));
  expect(storm().map((f) => f.kind)).toEqual(['gate.opened', 'place.left', 'place.joined']);
  vow(HOLDER, [stays(HOLDER)]);
  governor('p:captain');
  expect(helds()).toEqual([]);
  expect(Object.values(s.slices.land.places).every((p) => !('held' in p))).toBe(true);
  expect(JSON.stringify(placeOf(s, 'l:blue-lake'))).toBe(before);
});
