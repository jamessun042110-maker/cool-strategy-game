import { describe, expect, it } from 'vitest';
import type { Act, BandId, FactId, Heard, KnownPlace, Minute, NewFact, PersonId, Place, PlaceId, PostId, PowerId, State } from '@holds/contracts';
import { diceOf } from '../lab/dice.ts';
import { countryState, ctxOf, kitWith, placeOf, store, tell } from '../lab/state.ts';
import { see } from '../src/see.ts';
import { daysBetween, ways } from '../src/ways.ts';

const DAY = 1440, YEAR = 518400, YOU: PersonId = 'p:you', YOURS: PowerId = 'w:you';
const kit = kitWith();
const look = (s: State, who: PersonId = YOU) => see(who, ctxOf(s, kit)) as Required<ReturnType<typeof see>>;
const at = (s: State, id: PlaceId, who: PersonId = YOU): KnownPlace => look(s, who).places.find((p) => p.id === id)!;

const all = (s: State): Place[] => Object.values(s.slices.land.places);
/** Your country on day 200: the town of the first day and one more, two days off or further. */
function begin(seed = 11): { s: State; seat: PlaceId; second: Place; they: PowerId } {
  const s = countryState(seed), seat = s.slices.rivals.powers[YOURS]!.seat;
  s.slices.time.now = 200 * DAY;
  const second = all(s).filter((p) => p.id !== seat && !Object.values(s.slices.rivals.powers).some((w) => w.seat === p.id))
    .sort((a, b) => daysBetween(ways(s.slices.land), seat, a.id) - daysBetween(ways(s.slices.land), seat, b.id) || (a.id < b.id ? -1 : 1))[0]!;
  second.answersTo = YOURS;
  const they = Object.values(s.slices.rivals.powers).find((w) => w.id !== YOURS)!.id;
  return { s, seat, second, they };
}
const fact = (f: Partial<NewFact> & Pick<NewFact, 'kind' | 'at' | 'where'>): NewFact =>
  ({ by: null, who: [], act: null, data: null, charges: [], cause: [], seenBy: [], ...f }) as NewFact;
/** A place changes its ruler, as the wave does it. */
function turn(s: State, p: Place, to: PowerId | null, when: Minute): FactId {
  const both = [p.holder, p.voice].filter((x): x is PersonId => x !== null);
  const id = store(s, fact({ kind: 'place.left', at: when, where: p.id, by: p.voice, who: both, data: { from: p.answersTo, to }, seenBy: both }));
  (s.slices.land.kept[p.id] ??= []).push(id);
  p.answersTo = to;
  return id;
}
function hear(s: State, who: PersonId, id: FactId, more: Partial<Heard> = {}): void {
  (s.slices.court.heard[who] ??= []).push({ fact: id, as: s.facts[id]!.data, from: 'p:rider', at: s.slices.time.now, how: 'told', ...more });
}
function band(s: State, id: BandId, of: PowerId, where: PlaceId): void {
  s.slices.war.bands[id] = { id, of, captain: 'p:captain', from: null, men: 60, mounted: false, at: where, homeBy: null, food: 600, unpaid: 0 };
}
/** They leave a place, and are on the road from then on. */
function rideOff(s: State, who: PersonId, from: PlaceId, when: Minute): void {
  tell(s, who, store(s, fact({ kind: 'set-out', at: when, where: from, by: who, data: { to: from, due: 300 * DAY }, seenBy: [who] })), 'saw');
  s.slices.time.bodies[who] = { at: { road: [from, from], left: when, due: 300 * DAY }, doing: null, paused: null, then: [] };
}
const callOf = (by: PersonId, where: PlaceId): Act =>
  ({ by, verb: 'call', to: [], venue: 'hall', at: where, before: [], about: null, say: null, give: [], want: [], until: null });

describe('whose a place is', () => {
  it('stays as it was until the news comes, and then has a day and a teller', () => {
    const { s, second, they } = begin(), before = JSON.stringify(look(s));
    expect(at(s, second.id).whose).toEqual({ value: YOURS, saidBy: null, asOf: 0, how: 'told' });
    const left = turn(s, second, they, 190 * DAY);
    expect(JSON.stringify(look(s))).toBe(before);
    hear(s, YOU, left);
    expect(at(s, second.id).whose).toEqual({ value: they, saidBy: 'p:rider', asOf: 190 * DAY, how: 'told' });
  });
  it('goes back over several changes to the last one they know', () => {
    const { s, second, they } = begin(), third = Object.values(s.slices.rivals.powers).find((w) => w.id !== YOURS && w.id !== they)!.id;
    const first = turn(s, second, they, 150 * DAY);
    turn(s, second, third, 170 * DAY);
    const free = turn(s, second, null, 190 * DAY);
    expect(at(s, second.id).whose.value).toBe(YOURS);
    hear(s, YOU, first);
    expect(at(s, second.id).whose).toMatchObject({ value: they, asOf: 150 * DAY });
    expect(at(s, second.id, second.holder!).whose).toEqual({ value: null, saidBy: null, asOf: 200 * DAY, how: 'saw' });
    hear(s, YOU, free);
    s.slices.court.heard[YOU]!.shift();
    expect(at(s, second.id).whose).toMatchObject({ value: null, asOf: 190 * DAY });
  });
  it('is no other because the seat of a ruler pays its tenth to the one above', () => {
    const { s, seat, second, they } = begin(), pays = (p: Place, to: PowerId): void => hear(s, YOU, store(s, fact({ kind: 'tenth.paid', at: 180 * DAY, where: p.id, by: p.holder, data: { to, sacks: 90, due: 100 } })));
    rideOff(s, YOU, seat, 170 * DAY);
    s.slices.rivals.powers[YOURS]!.under = null;
    pays(placeOf(s, seat), they);
    // Somebody nobody has heard of standing above you would be news.
    expect(at(s, seat).whose.value).toBe(they);
    s.slices.rivals.powers[YOURS]!.under = they;
    expect(at(s, seat).whose.value).toBe(YOURS);
    // From any other place it means what it always meant.
    pays(second, they);
    expect(at(s, second.id).whose.value).toBe(they);
  });
  it('is known to whoever saw it, long after they have forgotten the day', () => {
    const { s, second, they } = begin(), left = turn(s, second, they, 190 * DAY);
    s.facts[left]!.seenBy = [YOU];
    expect(at(s, second.id).whose).toEqual({ value: they, saidBy: null, asOf: 190 * DAY, how: 'saw' });
  });
  it('is what they were told, also if it is a lie', () => {
    const { s, second, they } = begin();
    const third = Object.values(s.slices.rivals.powers).find((w) => w.id !== YOURS && w.id !== they)!.id;
    hear(s, YOU, turn(s, second, they, 190 * DAY), { as: { from: YOURS, to: third } });
    expect(at(s, second.id).whose).toEqual({ value: third, saidBy: 'p:rider', asOf: 190 * DAY, how: 'told' });
  });
  it('does not change by what is only guessed', () => {
    const { s, second, they } = begin(), before = JSON.stringify(look(s)), left = turn(s, second, they, 190 * DAY);
    hear(s, YOU, left, { how: 'guessed' });
    expect(JSON.stringify(look(s))).toBe(before);
    hear(s, YOU, left);
    expect(at(s, second.id).whose.value).toBe(they);
  });
  it('is common knowledge if it happened before the game, or if the whole country has long talked about it', () => {
    const { s, second, they } = begin(), old = turn(s, second, they, -30 * DAY);
    s.slices.time.now = 10 * DAY;
    expect(at(s, second.id).whose).toEqual({ value: they, saidBy: null, asOf: 0, how: 'told' });
    hear(s, YOU, old);
    expect(at(s, second.id).whose).toEqual({ value: they, saidBy: 'p:rider', asOf: 0, how: 'told' });
    s.slices.time.now = 200 * DAY;
    turn(s, second, YOURS, 20 * DAY);
    expect(at(s, second.id).whose).toEqual({ value: YOURS, saidBy: null, asOf: 20 * DAY, how: 'told' });
  });
  it('follows whoever is paid there', () => {
    const { s, second, they } = begin(), pays = (to: PowerId, when: Minute): FactId => store(s, fact({ kind: 'tenth.paid', at: when, where: second.id, by: second.holder, data: { to, sacks: 90, due: 100 } }));
    // Their men came first, and that was no welcome.
    tell(s, YOU, store(s, fact({ kind: 'band.arrived', at: 100 * DAY, where: second.id, by: 'p:captain', data: { band: 'b:one', of: they, men: 90 } })), 'saw');
    turn(s, second, they, 100 * DAY);
    hear(s, YOU, pays(they, 180 * DAY));
    expect(at(s, second.id)).toMatchObject({ whose: { value: they, saidBy: 'p:rider', asOf: 180 * DAY }, proven: false });
    hear(s, YOU, turn(s, second, YOURS, 190 * DAY));
    expect(at(s, second.id).whose).toMatchObject({ value: YOURS, asOf: 190 * DAY });
  });
});

describe('what they have seen themselves', () => {
  it('is the truth in the market they stand in', () => {
    const { s, second, they } = begin();
    turn(s, second, they, 190 * DAY);
    band(s, 'b:theirs', they, `${second.id}/gate`);
    second.works.push({ what: 'granary', since: 0, left: 0, inCharge: null }, { what: 'bridge', since: 0, left: 400, inCharge: null });
    s.slices.time.bodies[YOU] = { at: `${second.id}/market`, doing: null, paused: null, then: [] };
    const now = { saidBy: null, asOf: 200 * DAY, how: 'saw' };
    expect(at(s, second.id)).toMatchObject({
      whose: { value: they, ...now }, garrisoned: { value: true, ...now }, households: { value: second.households, ...now }, wall: { value: second.wall, ...now },
      works: { value: ['granary'], ...now }, holder: { value: second.holder, ...now }, proven: false,
    });
    // The voice has to be found out.
    expect(at(s, second.id).voice).toBeNull();
    tell(s, YOU, store(s, fact({ kind: 'said', at: 199 * DAY, where: second.id, by: second.voice, data: { claims: null } })));
    expect(at(s, second.id).voice).toEqual({ value: second.voice, ...now });
  });
  it('keeps the day on which they left, and nothing that came after', () => {
    const { s, seat, second, they } = begin();
    band(s, 'b:guard', YOURS, seat);
    rideOff(s, YOU, seat, 190 * DAY);
    const then = { saidBy: null, asOf: 190 * DAY, how: 'saw' };
    expect(at(s, seat)).toMatchObject({ whose: { value: YOURS, ...then }, garrisoned: { value: true, ...then }, holder: { value: YOU, ...then } });
    const before = JSON.stringify(look(s));
    s.slices.war.bands['b:guard']!.at = second.id;
    store(s, fact({ kind: 'band.left', at: 195 * DAY, where: seat, by: 'p:captain', data: { band: 'b:guard', of: YOURS, men: 60 } }));
    band(s, 'b:theirs', they, seat);
    store(s, fact({ kind: 'band.arrived', at: 196 * DAY, where: seat, by: 'p:captain', data: { band: 'b:theirs', of: they, men: 60 } }));
    // You run this town, and you are not there to see it.
    s.facts[turn(s, placeOf(s, seat), they, 196 * DAY)]!.seenBy = [];
    expect(JSON.stringify(look(s))).toBe(before);
  });
  it('is only what they saw, and not what somebody else did', () => {
    const { s, second } = begin(), other = second.voice!;
    hear(s, YOU, store(s, fact({ kind: 'came', at: 190 * DAY, where: second.id, by: other, data: { from: second.id } })));
    expect(at(s, second.id).whose).toMatchObject({ asOf: 0, how: 'told' });
  });
  it('is not talked away', () => {
    const { s, second, they } = begin(), left = turn(s, second, they, 190 * DAY);
    hear(s, YOU, left, { how: 'saw', from: null });
    hear(s, YOU, left, { as: { from: they, to: YOURS } });
    expect(at(s, second.id).whose).toMatchObject({ value: they, how: 'saw' });
  });
});

describe('a place is proven', () => {
  const paid = (s: State, p: Place, to: PowerId, when: Minute): FactId => store(s, fact({ kind: 'tenth.paid', at: when, where: p.id, by: p.holder, data: { to, sacks: 80, due: 100 } }));
  it('for a year after it paid, if somebody saw or counted it', () => {
    const { s, second } = begin(), id = paid(s, second, YOURS, 200 * DAY);
    hear(s, YOU, id);
    expect(at(s, second.id).proven).toBe(false);
    hear(s, YOU, id, { how: 'counted' });
    expect(at(s, second.id)).toMatchObject({ proven: true, whose: { value: YOURS, asOf: 200 * DAY, how: 'counted' } });
    s.slices.time.now = 560 * DAY;
    expect(at(s, second.id).proven).toBe(true);
    s.slices.time.now = 560 * DAY + 1;
    expect(at(s, second.id).proven).toBe(false);
  });
  it('not by paying nothing, and not by what it paid to others', () => {
    const { s, second, they } = begin(), nothing = paid(s, second, YOURS, 190 * DAY);
    Object.assign(s.facts[nothing]!.data!, { sacks: 0 });
    tell(s, YOU, paid(s, second, they, 150 * DAY), 'saw');
    tell(s, YOU, nothing, 'saw');
    expect(at(s, second.id)).toMatchObject({ whose: { value: YOURS }, proven: false });
  });
  it('by its holder at your muster, by a judgement of yours, by your men let in, and by nothing done for others', () => {
    const { s, seat, second, they } = begin(), head = s.slices.rivals.powers[they]!.head!, when = 190 * DAY;
    const proves = (f: NewFact): boolean => {
      s.slices.court.heard = {};
      tell(s, YOU, store(s, f), 'saw');
      return at(s, second.id).proven;
    };
    const came = (by: PersonId) => fact({ kind: 'mustered', at: when, where: seat, by, who: [second.holder!] });
    expect([proves(came(YOU)), proves(came(head))]).toEqual([true, false]);
    const answer = (does: 'usual' | 'refuses', to: PersonId) => fact({ kind: 'answered', at: when, where: second.id, by: second.holder, act: callOf(to, seat), data: { does, asksFor: null } });
    expect([proves(answer('usual', YOU)), proves(answer('refuses', YOU)), proves(answer('usual', head))]).toEqual([true, false, false]);
    const judged = (by: PersonId) => fact({ kind: 'judged', at: when, where: second.id, by });
    expect([proves(judged(YOU)), at(s, second.id).whose, proves(judged(head))]).toEqual([true, { value: YOURS, saidBy: null, asOf: when, how: 'saw' }, false]);
    const arrived = (of: PowerId) => fact({ kind: 'band.arrived', at: when, where: second.id, by: 'p:captain', data: { band: 'b:one', of, men: 40 } });
    expect([proves(arrived(YOURS)), proves(arrived(they))]).toEqual([true, false]);
  });
  it('not by the men who took it', () => {
    const { s, second, they } = begin();
    second.answersTo = they;
    tell(s, YOU, store(s, fact({ kind: 'band.arrived', at: 180 * DAY, where: second.id, by: 'p:captain', data: { band: 'b:one', of: YOURS, men: 90 } })), 'saw');
    tell(s, YOU, turn(s, second, YOURS, 180 * DAY), 'saw');
    expect(at(s, second.id)).toMatchObject({ whose: { value: YOURS }, proven: false, garrisoned: { value: true } });
  });
});

describe('a garrison', () => {
  const men = (s: State, kind: 'band.arrived' | 'band.left', where: PlaceId, when: Minute, id: BandId = 'b:one', of: PowerId = YOURS): FactId =>
    store(s, fact({ kind, at: when, where, by: 'p:captain', data: { band: id, of, men: 60 } }));
  it('stands where they last heard of it, whatever came to their ears first', () => {
    const { s, second, they } = begin(), came = men(s, 'band.arrived', second.id, 150 * DAY), left = men(s, 'band.left', second.id, 170 * DAY);
    hear(s, YOU, came);
    expect(at(s, second.id).garrisoned).toEqual({ value: true, saidBy: 'p:rider', asOf: 150 * DAY, how: 'told' });
    s.slices.court.heard[YOU] = [];
    hear(s, YOU, left);
    hear(s, YOU, came);
    expect(at(s, second.id).garrisoned).toEqual({ value: false, saidBy: 'p:rider', asOf: 170 * DAY, how: 'told' });
    hear(s, YOU, men(s, 'band.arrived', second.id, 175 * DAY, 'b:theirs', they));
    expect(at(s, second.id).garrisoned.value).toBe(false);
  });
  it('is what they saw when they left, until they hear where it went', () => {
    const { s, seat, second, they } = begin();
    hear(s, YOU, men(s, 'band.arrived', second.id, 175 * DAY));
    men(s, 'band.left', second.id, 180 * DAY);
    band(s, 'b:theirs', they, second.id);
    rideOff(s, YOU, second.id, 185 * DAY);
    expect(at(s, second.id).garrisoned).toEqual({ value: false, saidBy: null, asOf: 185 * DAY, how: 'saw' });
    band(s, 'b:two', YOURS, second.id);
    expect(at(s, second.id).garrisoned).toEqual({ value: true, saidBy: null, asOf: 185 * DAY, how: 'saw' });
    hear(s, YOU, men(s, 'band.arrived', seat, 190 * DAY, 'b:two'));
    expect(at(s, second.id).garrisoned.value).toBe(false);
  });
});

describe('holder and voice', () => {
  it('are known at home, the holder in the whole realm, and elsewhere once they have heard of them', () => {
    const { s, seat, second, they } = begin();
    expect([at(s, seat).holder?.value, at(s, seat).voice?.value]).toEqual([YOU, placeOf(s, seat).voice]);
    expect([at(s, second.id).holder?.value, at(s, second.id).voice]).toEqual([second.holder, null]);
    const far = all(s).find((p) => p.answersTo === they && p.voice !== p.holder)!;
    expect([at(s, far.id).holder, at(s, far.id).voice]).toEqual([null, null]);
    hear(s, YOU, store(s, fact({ kind: 'said', at: 199 * DAY, where: far.id, by: far.voice, who: [far.holder!], data: { claims: null } })));
    expect(at(s, far.id).holder).toEqual({ value: far.holder, saidBy: 'p:rider', asOf: 199 * DAY, how: 'told' });
    expect(at(s, far.id).voice?.value).toBe(far.voice);
  });
  it('stay the old ones until the news comes, if Land keeps the facts by which they went', () => {
    const { s, seat, second } = begin(), before = JSON.stringify(look(s)), old = second.holder!, they = second.voice, kept = (s.slices.land.kept[second.id] ??= []);
    const died = store(s, fact({ kind: 'person.died', at: 180 * DAY, where: second.id, who: [old], data: { of: 'illness' } }));
    kept.push(died);
    second.holder = null;
    expect(JSON.stringify(look(s))).toBe(before);
    second.holder = second.voice;
    expect(JSON.stringify(look(s))).toBe(before);
    second.holder = 'p:named';
    kept.push(store(s, fact({ kind: 'post.given', at: 190 * DAY, where: seat, by: they, who: ['p:named'], data: { post: `j:governor@${second.id}` as PostId, faceToFace: true } })));
    expect(JSON.stringify(look(s))).toBe(before);
    hear(s, YOU, kept[1]!);
    expect(at(s, second.id).holder).toEqual({ value: 'p:named', saidBy: 'p:rider', asOf: 190 * DAY, how: 'told' });
  });
  it('are still one person who has died, if both were one', () => {
    const { s, second } = begin(), old = second.holder!;
    second.voice = old;
    hear(s, YOU, store(s, fact({ kind: 'said', at: 170 * DAY, where: second.id, by: old, data: { claims: null } })));
    const before = JSON.stringify(look(s));
    expect(at(s, second.id).voice?.value).toBe(old);
    (s.slices.land.kept[second.id] ??= []).push(store(s, fact({ kind: 'person.died', at: 180 * DAY, where: second.id, who: [old], data: { of: 'age' } })));
    second.holder = second.voice = null;
    expect(JSON.stringify(look(s))).toBe(before);
  });
});

describe('the tallies', () => {
  it('are the steward\'s round word, and exact for a month after a count', () => {
    const { s, seat, second, they } = begin(), p = placeOf(s, seat);
    Object.assign(p.stock, { grain: 1374, silver: 187, hands: 402 });
    expect(look(s).stocks.grain).toEqual({ value: 1350, saidBy: null, asOf: 200 * DAY, how: 'told' });
    const post = (id: string, of: PowerId, where: PlaceId, job: string, who: PersonId | null): void => {
      s.slices.court.posts[`j:${id}`] = { id: `j:${id}`, of, at: [where], job, who, since: 0, givenBy: YOU, handedOver: 0, unpaid: 0 };
    };
    post('a', they, seat, 'steward', 'p:foreign');
    post('b', YOURS, seat, 'judge', 'p:judge');
    post('c', YOURS, seat, 'steward', null);
    post('d', YOURS, second.id, 'steward', 'p:elsewhere');
    post('e', YOURS, seat, 'steward', 'p:steward');
    const word = { saidBy: 'p:steward', asOf: 200 * DAY, how: 'told' };
    expect(look(s).stocks).toEqual({ grain: { value: 1350, ...word }, silver: { value: 190, ...word }, hands: { value: 400, ...word } });
    const did = (aim: 'count' | 'feed', by: PersonId, when: Minute) => hear(s, YOU, store(s, fact({ kind: 'order.done', at: when, where: seat, by, data: { aim } })));
    did('feed', 'p:clerk', 170 * DAY);
    expect(look(s).stocks.grain!.how).toBe('told');
    did('count', YOU, 170 * DAY);
    expect(look(s).stocks.grain).toEqual({ value: 1374, saidBy: null, asOf: 170 * DAY, how: 'counted' });
    did('count', 'p:clerk', 171 * DAY);
    expect(look(s).stocks.grain).toEqual({ value: 1374, saidBy: 'p:clerk', asOf: 171 * DAY, how: 'counted' });
    s.slices.time.now = 202 * DAY;
    expect(look(s).stocks.grain).toMatchObject({ value: 1350, how: 'told' });
  });
  it('stop at the last word from the seat while they are away', () => {
    const { s, seat, second } = begin(), p = placeOf(s, seat);
    Object.assign(p.stock, { grain: 1374, silver: 20, hands: 400 });
    rideOff(s, YOU, seat, 190 * DAY);
    const before = JSON.stringify(look(s));
    const raid = store(s, fact({ kind: 'stock.drawn', at: 195 * DAY, where: seat, data: { from: seat, stock: 'grain', n: 500, to: null } }));
    store(s, fact({ kind: 'stock.drawn', at: 196 * DAY, where: second.id, data: { from: second.id, stock: 'silver', n: 40, to: seat } }));
    store(s, fact({ kind: 'starved', at: 197 * DAY, where: seat, data: { households: 30 } }));
    p.households -= 30;
    Object.assign(p.stock, { grain: 874, silver: 60, hands: 370 });
    expect(JSON.stringify(look(s))).toBe(before);
    hear(s, YOU, raid);
    expect(look(s).stocks).toMatchObject({ grain: { value: 850, saidBy: null, asOf: 195 * DAY, how: 'told' }, silver: { value: 20 } });
    // What came in has gone out again, and more has spoiled than there was.
    p.stock.silver = 5;
    expect(look(s).stocks.silver!.value).toBe(0);
  });
  it('are nobody else\'s', () => {
    const { s, second } = begin();
    for (const who of [second.voice!, 'p:nobody'] as PersonId[]) expect(look(s, who).stocks).toEqual({ grain: null, silver: null, hands: null });
  });
});

it('shows the country within twelve days, what they have heard of beyond, and the roads between', () => {
  const { s, seat } = begin(), w = ways(s.slices.land), short = kitWith({}, { 'land.knownDays': 3 });
  const map = see(YOU, ctxOf(s, short)), far = w.ids.find((id) => daysBetween(w, seat, id) > 6)!;
  expect(map.places!.map((p) => p.id)).toEqual(w.ids.filter((id) => daysBetween(w, seat, id) <= 3));
  const ids = new Set(map.places!.map((p) => p.id));
  expect(map.roads).toEqual(s.slices.land.roads.filter((r) => ids.has(r.a) && ids.has(r.b)));
  const shows = (): boolean => see(YOU, ctxOf(s, short)).places!.some((p) => p.id === far);
  for (const [where, to] of [[seat, far], [far, seat]] as const) {
    s.slices.court.heard[YOU] = [];
    expect(shows()).toBe(false);
    hear(s, YOU, store(s, fact({ kind: 'moved-house', at: 190 * DAY, where, data: { to, households: 4 } })), { how: 'guessed' });
    expect(shows()).toBe(true);
  }
  s.slices.court.heard[YOU] = [];
  // Whoever rules knows the country round the seat, wherever their home is.
  s.slices.court.people[YOU]!.home = far;
  s.slices.time.bodies[YOU] = { at: seat, doing: null, paused: null, then: [] };
  expect(see(YOU, ctxOf(s, short)).places).toHaveLength(ids.size);
  s.slices.time.bodies[YOU]!.at = `${far}/market`;
  expect(shows()).toBe(true);
  expect(see('p:nobody', ctxOf(s, kit)).places).toEqual([]);
});

describe('households, wall and works', () => {
  const built = (s: State, p: Place, what: 'bank' | 'bridge' | 'stone-wall', when: Minute): FactId => store(s, fact({ kind: 'work.done', at: when, where: p.id, data: { what } }));
  it('of the seat: how many live there is told when the year ends, and the rest has to be seen', () => {
    const { s, seat, second } = begin(), p = placeOf(s, seat), vassal = second.holder!, told = { saidBy: null, how: 'told' };
    p.households = 453;
    store(s, fact({ kind: 'moved-house', at: 195 * DAY, where: second.id, data: { to: seat, households: 40 } }));
    store(s, fact({ kind: 'moved-house', at: 196 * DAY, where: seat, data: { to: second.id, households: 10 } }));
    store(s, fact({ kind: 'starved', at: 197 * DAY, where: seat, data: { households: 5 } }));
    expect(at(s, seat, vassal)).toMatchObject({ households: { value: 430, asOf: 0, ...told }, wall: null, works: null });
    expect(at(s, seat).households).toEqual({ value: 453, saidBy: null, asOf: 200 * DAY, how: 'saw' });
    // Children are born on the last day of the year, and no fact says so.
    s.slices.time.now = YEAR;
    p.households = 463;
    expect(at(s, seat, vassal).households).toEqual({ value: 460, asOf: YEAR, ...told });
    s.slices.time.now = 1033 * DAY;
    const fire = store(s, fact({ kind: 'place.burned', at: 1000 * DAY, where: seat, data: { households: 463 } }));
    store(s, fact({ kind: 'moved-house', at: 1000 * DAY, where: seat, data: { to: second.id, households: 417 } }));
    p.households = 0;
    expect(at(s, seat, vassal).households).toMatchObject({ value: 460, asOf: 2 * YEAR });
    hear(s, vassal, fire);
    expect(at(s, seat, vassal).households).toMatchObject({ value: 0, asOf: 1000 * DAY });
    s.slices.time.now = 3 * YEAR;
    p.households = 60;
    expect(at(s, seat, vassal).households).toMatchObject({ value: 60, asOf: 3 * YEAR });
  });
  it('elsewhere are what somebody told of a finished work or a fire', () => {
    const { s, second } = begin(), word = { saidBy: 'p:rider', how: 'told' };
    second.wall = 0;
    built(s, second, 'bridge', 120 * DAY);
    expect(at(s, second.id)).toMatchObject({ households: null, wall: null, works: null });
    hear(s, YOU, built(s, second, 'stone-wall', 130 * DAY));
    hear(s, YOU, built(s, second, 'bridge', 140 * DAY));
    expect(at(s, second.id)).toMatchObject({ households: null, wall: { value: 2, asOf: 130 * DAY, ...word }, works: { value: ['stone-wall', 'bridge'], asOf: 140 * DAY, ...word } });
    hear(s, YOU, store(s, fact({ kind: 'place.burned', at: 190 * DAY, where: second.id, data: { households: 300 } })));
    expect(at(s, second.id)).toMatchObject({ households: { value: 0, asOf: 190 * DAY, ...word }, wall: { value: 2 }, works: { value: [], asOf: 190 * DAY, ...word } });
  });
});

/** Two months of news from all over the country, true and untrue, for you and for the holder of some other place. */
function busy(seed: number, pieces: number): { s: State; seat: PlaceId; readers: PersonId[] } {
  const { s, seat, second } = begin(seed), dice = diceOf(seed), places = all(s), powers = Object.keys(s.slices.rivals.powers) as PowerId[];
  const readers = [YOU, second.holder!, ...powers.map((w) => s.slices.rivals.powers[w]!.head!).filter((p) => p !== YOU).slice(0, 2)];
  for (const [i, w] of powers.entries()) band(s, `b:${i}`, w, s.slices.rivals.powers[w]!.seat);
  for (let i = 0; i < pieces; i++) {
    const key = String(i), p = dice.pick(places, 'place', key), when = 100 * DAY + i * 700, of = dice.pick(powers, 'power', key), b: BandId = `b:${powers.indexOf(of)}`;
    const made = dice.pick<() => FactId>([
      () => turn(s, p, dice.chance(200, 'free', key) ? null : of, when),
      () => store(s, fact({ kind: 'tenth.paid', at: when, where: p.id, by: p.holder, who: [], data: { to: p.answersTo ?? of, sacks: 50, due: 50 } })),
      () => { s.slices.war.bands[b]!.at = p.id; return store(s, fact({ kind: 'band.arrived', at: when, where: p.id, by: 'p:captain', data: { band: b, of, men: 60 } })); },
      () => store(s, fact({ kind: 'said', at: when, where: p.id, by: p.voice, who: [p.holder!], data: { claims: null } })),
      () => store(s, fact({ kind: 'mustered', at: when, where: seat, by: YOU, who: places.slice(i % 40, (i % 40) + 8).map((x) => x.holder!) })),
    ], 'kind', key)();
    for (const who of readers) {
      const lie = s.facts[made]!.kind === 'place.left' && dice.chance(100, 'lie', key, who);
      hear(s, who, made, lie ? { as: { from: null, to: of } } : { how: dice.pick(['saw', 'told', 'counted'] as const, 'how', key, who) });
    }
  }
  return { s, seat, readers };
}

it.each([['stand at home', false], ['are on the road', true]])('never changes for those who %s when only the truth changes', (_, away) => {
  for (const seed of [3, 11, 29, 57, 101, 204, 390, 777]) {
    const { s, readers } = busy(seed, 90), dice = diceOf(seed), { powers } = s.slices.rivals, { people } = s.slices.court, { bands } = s.slices.war, { kept } = s.slices.land;
    if (away) for (const who of readers) rideOff(s, who, people[who]!.home, 189 * DAY);
    const before = readers.map((who) => JSON.stringify(look(s, who))), whose = look(s).places.map((p) => p.whose.value);
    // They see the place they stand in.
    const others = all(s).filter((p) => away || !readers.some((who) => people[who]!.home === p.id)), seats = new Set(Object.values(powers).map((w) => w.seat));
    const free = Object.values(bands).filter((b) => others.some((p) => p.id === b.at));
    for (let i = 0; i < 200; i++) {
      const key = String(i), when = 190 * DAY + i, p = dice.pick(others, 'where', key), q = dice.pick(others, 'other', key), b = dice.pick(free, 'band', key), n = dice.int(1, 90, 'n', key);
      const happens = (f: Partial<NewFact> & Pick<NewFact, 'kind'>, where = p.id): FactId => store(s, fact({ at: when, where, ...f } as Parameters<typeof fact>[0]));
      dice.pick<() => void>([
        () => { s.facts[turn(s, p, dice.chance(300, 'free', key) ? null : dice.pick(Object.keys(powers) as PowerId[], 'to', key), when)]!.seenBy = []; },
        () => { p.larder = n; p.wall = 2; p.works.push({ what: 'bridge', since: when, left: 0, inCharge: null }); happens({ kind: 'work.done', data: { what: 'bridge' } }); },
        () => { if (!seats.has(p.id)) { p.households = n; p.stock = { grain: n, silver: n, hands: n }; } },
        () => {
          if (p === q) return;
          for (const [to, by] of [[p, -n], [q, n]] as const) { to.households += by; to.stock.hands += by; }
          happens({ kind: 'moved-house', data: { to: q.id, households: n } });
        },
        () => { happens({ kind: 'place.burned', data: { households: p.households } }); p.stock.hands -= p.households; p.households = 0; p.works = []; },
        () => { p.stock.grain -= n; q.stock.grain += n; happens({ kind: 'stock.drawn', data: { from: p.id, stock: 'grain', n, to: q.id } }); },
        () => {
          happens({ kind: 'band.left', by: 'p:captain', data: { band: b.id, of: b.of, men: 60 } }, b.at as PlaceId);
          b.at = p.id;
          happens({ kind: 'band.arrived', by: 'p:captain', data: { band: b.id, of: b.of, men: 60 } });
        },
        () => {
          const gone = dice.chance(500, 'which', key) ? p.holder : p.voice;
          if (!gone || p.holder === null || p.voice === null || p.holder === p.voice || readers.includes(gone)) return;
          const ids = [happens({ kind: 'person.died', who: [gone], data: { of: 'age' } })];
          if (gone === p.voice) p.voice = `p:new-${key}`;
          else {
            p.holder = `p:new-${key}`;
            ids.push(happens({ kind: 'post.given', who: [p.holder], data: { post: `j:governor@${p.id}` as PostId, faceToFace: false } }));
          }
          kept[p.id] = [...(kept[p.id] ?? []), ...ids];
        },
      ], 'what', key)();
    }
    expect(readers.map((who) => JSON.stringify(look(s, who)))).toEqual(before);
    expect(look(s).places.map((p) => placeOf(s, p.id).answersTo)).not.toEqual(whose);
  }
});

it('is asked a thousand times in a few seconds at most, also on a busy machine', () => {
  const { s, readers } = busy(11, 120), c = ctxOf(s, kit);
  expect(s.slices.court.heard[YOU]).toHaveLength(120);
  for (let i = 0; i < 200; i++) see(YOU, c);
  const began = performance.now();
  for (let i = 0; i < 1000; i++) see(readers[i % readers.length]!, c);
  // Alone on a machine it is half a second.
  expect(performance.now() - began).toBeLessThan(5000);
});
