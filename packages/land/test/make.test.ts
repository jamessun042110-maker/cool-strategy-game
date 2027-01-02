/** Land as the kernel meets it: alone with a fact, and in the whole world for a year. */
import type { Act, Due, FactId, NewFact, Outcome, PersonId, PlaceId, State } from '@holds/contracts';
import { diceOf, open, saveOf } from '@holds/whole';
import { anything } from '@holds/whole/robot';
import { expect, it } from 'vitest';
import { countryState, ctxOf, kitWith, store } from '../lab/state.ts';
import { make } from '../src/index.ts';
import { joined } from '../src/join.ts';
import { travel } from '../src/travel.ts';
import { begun, world } from './deal-world.ts';

const DAY = 1440, MONTH = 43200, YEAR = 518400, SETUP = { first: true, lastNight: [], rivals: 0 as const };
const fact = (f: Partial<NewFact> & { kind: NewFact['kind'] }): NewFact => ({ at: 0, where: null, by: null, who: [], act: null, data: null, charges: [], cause: [], seenBy: [], ...f }) as unknown as NewFact;

/** A country nothing has happened in, and Land's system on it. `hears` stores a fact and tells Land. */
function alone(seed = 1) {
  const s = countryState(seed), kit = kitWith(), { system } = make!(kit), c = ctxOf(s, kit);
  s.slices.time.now = 10 * DAY;
  const p = Object.values(s.slices.land.places).find((x) => x.answersTo !== null && x.holder !== x.voice && s.slices.rivals.powers[x.answersTo]!.seat !== x.id)!;
  const hears = (f: NewFact): { id: FactId; out: Outcome<'land'> } => { const id = store(s, { ...f, at: s.slices.time.now }); return { id, out: system.hear(s.facts[id]!, c) }; };
  const due = (d: Due): Outcome<'land'> => { s.slices.time.now = d.at; return system.due(d, c); };
  return { s, c, system, p, hears, due, kept: () => s.slices.land.kept[p.id] ?? [] };
}

it('moves the causes along when answers are joined', () => {
  const { c } = alone(), short = fact({ kind: 'fire' }), one = { mine: c.mine, facts: [short, fact({ kind: 'fire', cause: [0] })], dues: [], acts: [] } as unknown as Outcome<'land'>;
  expect(joined(c, one, one, { ...one, facts: [fact({ kind: 'fire', cause: [0, 'f:7'] })] as never }).facts.map((f) => f.cause)).toEqual([[], [0], [], [2], [4, 'f:7']]);
});

it('names a new voice at the funeral, and keeps what changed with the place', () => {
  const { s, p, hears, due, kept } = alone(), old = p.voice!, kin: PersonId = 'p:kin', guest: PersonId = 'p:guest';
  for (const id of [guest, kin]) s.slices.court.people[id] = { ...s.slices.court.people[old]!, id, kin: id === kin ? [{ who: old, as: 'child' }] : [] };
  const { id, out } = hears(fact({ kind: 'person.died', where: p.id, who: [old], data: { of: 'age' } }));
  s.slices.court.people[old]!.dead = s.slices.time.now;
  expect([p.voice, out.dues.map((d) => [d.what, d.at / DAY]), kept()]).toEqual([null, [['voice', 20]], [id]]);
  due(out.dues[0]!);
  expect(p.voice).toBe(kin);
});
it('lets the holder speak for a place where nobody else is left', () => {
  const { s, p, hears, due } = alone(), old = p.voice!;
  const { out } = hears(fact({ kind: 'person.died', where: p.id, who: [old], data: { of: 'age' } }));
  s.slices.court.people[old]!.dead = s.slices.time.now;
  due(out.dues[0]!);
  expect(p.voice).toBe(p.holder);
});
it('gives a place without a holder to its governor, and empties the seat when the post is taken', () => {
  const { s, p, hears, kept } = alone(), post = `j:governor@${p.id}` as const, who: PersonId = 'p:new', head = s.slices.rivals.powers[p.answersTo!]!.head!;
  s.slices.court.people[who] = { ...s.slices.court.people[p.holder!]!, id: who };
  s.slices.court.posts[post] = { id: post, of: p.answersTo!, at: [p.id], job: 'governor', who, since: 0, givenBy: head, handedOver: 0, unpaid: 0 };
  const given_ = fact({ kind: 'post.given', where: p.id, by: head, who: [who], data: { post, faceToFace: true } }), before = p.holder;
  hears(given_);
  expect(p.holder).toBe(before);
  p.holder = null;
  const given = hears(given_);
  expect(p.holder).toBe(who);
  const taken = hears(fact({ kind: 'post.taken', where: p.id, by: head, who: [who], data: { post, judged: null } }));
  expect([p.holder, taken.out.dues.map((d) => d.what), kept()]).toEqual([null, ['seat'], [given.id, taken.id]]);
});
it('seats whoever is named to follow a ruler', () => {
  const { s, p, hears } = alone(), w = s.slices.rivals.powers[p.answersTo!]!, seat = s.slices.land.places[w.seat]!, heir: PersonId = 'p:heir';
  const { id, out } = hears(fact({ kind: 'person.died', where: seat.id, who: [w.head!], data: { of: 'age' } }));
  expect([seat.holder, out.dues.map((d) => d.what), s.slices.land.kept[seat.id]]).toEqual([null, ['seat'], [id]]);
  w.head = heir;
  hears(fact({ kind: 'ruler.named', where: seat.id, who: [heir], data: { of: w.id, after: null, custom: w.custom } }));
  expect(seat.holder).toBe(heir);
});
it('gives a place whose gate is open to whoever stands inside, and to nobody if nobody does', () => {
  const { s, p, hears } = alone(), from = p.answersTo!, to = Object.keys(s.slices.rivals.powers).find((w) => w !== from) as typeof from;
  expect(hears(fact({ kind: 'gate.opened', where: `${p.id}/gate` as PlaceId })).out.facts).toEqual([]);
  s.slices.war.bands['b:in'] = { id: 'b:in', of: to, captain: 'p:c', from: null, men: 90, mounted: false, at: p.id, homeBy: null, food: 0, unpaid: 0 };
  const { id, out } = hears(fact({ kind: 'gate.opened', where: `${p.id}/gate` as PlaceId }));
  expect([p.answersTo, out.facts.map((f) => [f.kind, f.data, f.cause])]).toEqual([to, [['place.left', { from, to }, [id]], ['place.joined', { from, to }, [id, 0]]]]);
});
it('leaves a beaten ruler nothing at the seat, and never gives a ruler’s own seat to the voice', () => {
  const { s, p, hears, due } = alone(), w = s.slices.rivals.powers[p.answersTo!]!, seat = s.slices.land.places[w.seat]!, to = Object.values(s.slices.rivals.powers).find((x) => x !== w)!;
  s.slices.war.bands['b:in'] = { id: 'b:in', of: to.id, captain: 'p:c', from: null, men: 90, mounted: false, at: seat.id, homeBy: null, food: 0, unpaid: 0 };
  const { out } = hears(fact({ kind: 'gate.opened', where: seat.id }));
  expect([seat.answersTo, seat.holder, out.dues.map((d) => d.what)]).toEqual([to.id, null, ['seat']]);
  due(out.dues[0]!);
  expect(seat.holder).toBe(seat.voice);
  // At the seat of a power that has a head, that head holds it and nobody else.
  const home = s.slices.land.places[to.seat]!;
  home.holder = null;
  due({ ...out.dues[0]!, data: { who: null, at: home.id, of: to.id } });
  expect(home.holder).toBe(to.head);
});
it('seats somebody too where a seat that still stands empty is stormed again, and whoever wins their own back sits in it', () => {
  const again = (back: boolean): unknown[] => {
    const { s, hears, due } = alone(), powers = Object.values(s.slices.rivals.powers), w = powers[0]!, seat = s.slices.land.places[w.seat]!, last = back ? w : powers[2]!;
    const storm = (of: typeof w): Due => {
      s.slices.war.bands = { 'b:in': { id: 'b:in', of: of.id, captain: 'p:c', from: null, men: 90, mounted: false, at: seat.id, homeBy: null, food: 0, unpaid: 0 } };
      return hears(fact({ kind: 'gate.opened', where: seat.id })).out.dues[0]!;
    };
    const dues = [storm(powers[1]!), storm(last)];
    due(dues[0]!);
    const before = seat.holder;
    due(dues[1]!);
    return [seat.answersTo === last.id, before, seat.holder === (back ? w.head : seat.voice), seat.holder !== null];
  };
  expect([again(false), again(true)]).toEqual([[true, null, true, true], [true, null, true, true]]);
});
it('leaves nobody and nothing in a place that was burned', () => {
  const { s, p, hears } = alone(), before = p.households, other = Object.values(s.slices.land.places);
  for (const q of other) q.larder = q.households * 40;
  const { out } = hears(fact({ kind: 'place.burned', where: p.id, data: { households: before } })), moved = out.facts[0]!;
  expect([p.households, p.larder, p.stock, p.works]).toEqual([0, 0, { grain: 0, silver: 0, hands: 0 }, []]);
  expect(moved.kind === 'moved-house' && moved.data.households).toBe(before - Math.ceil(before / 10));
});

/** A robot does whatever is allowed. */
function play(seed: number, days: number): { s: State; acts: Act[]; k: ReturnType<typeof world> } {
  const k = world(), acts: Act[] = [];
  let s = begun(k, seed);
  while (s.slices.time.now < days * DAY && !s.slices.chronicle.end) {
    const p = k.play(s, anything.choose(k.view(s, 'p:you'), diceOf(1000 * seed + acts.length)));
    s = p.state;
    acts.push(p.act);
  }
  return { s, acts, k };
}
it.each([1, 2, 3])('goes through a year in world %i', (seed) => {
  const { s, acts, k } = play(seed, 365), { land, time, rivals } = s.slices, all = Object.values(s.facts), made = (kind: string): number => all.filter((f) => f!.kind === kind && f!.at >= 0).length;
  expect(time.now).toBeGreaterThanOrEqual(YEAR);
  // The calendar has gone on: one end of each month, one cut, the tenth in month 8, and the next month's dates stand in the queue.
  const waits = time.queue.flatMap((q) => ('due' in q.what && q.what.due.to === 'land' ? [q.what.due.what] : []));
  expect(waits.filter((w) => w === 'month')).toHaveLength(1);
  expect(waits.filter((w) => w === 'income')).toHaveLength(1);
  // Most places that answer to a seat somewhere else have paid, and there are such places in every country. Where the tenth is taken in the field, somebody has to come for it.
  const pay = new Set(all.flatMap((f) => (f!.at >= 0 && f!.kind === 'tenth.paid' ? [f!.where] : []))), owe = Object.values(land.places).filter((p) => p.answersTo && rivals.powers[p.answersTo]?.seat !== p.id && !land.usages.some((u) => u.id === 'field-tenth' && u.people === p.people));
  expect(owe.length).toBeGreaterThan(5);
  expect(owe.filter((p) => pay.has(p.id)).length * 4, `of ${owe.length}`).toBeGreaterThanOrEqual(owe.length * 3);
  expect(land.sky.at(-1)!.until).toBeGreaterThan(time.now);
  for (const p of Object.values(land.places)) {
    expect([p.larder, p.stock.grain, p.stock.silver, p.stock.hands, p.households].every((n) => Number.isInteger(n) && n >= 0), p.id).toBe(true);
    // The newest change that is kept is the truth.
    const last = (land.kept[p.id] ?? []).map((id) => s.facts[id]).filter((f) => f?.kind === 'place.left' || f?.kind === 'place.joined').at(-1);
    if (last?.kind === 'place.left' || last?.kind === 'place.joined') expect(last.data.to, p.id).toBe(p.answersTo);
    expect((land.kept[p.id] ?? []).every((id) => s.facts[id]), p.id).toBe(true);
  }
  // The same acts give the same world.
  expect(open(k, saveOf(k, { build: 'test', seed, setup: { ...SETUP, lastNight: [] }, acts }, s)).same).toBe(true);
  expect(rivals.powers['w:you']!.head).toBe('p:you');
}, 60000);

it('lets nobody live where nobody can get to', () => {
  const s = begun(world(), 4), ids = Object.keys(s.slices.land.places) as PlaceId[], from = s.slices.rivals.powers['w:you']!.seat;
  for (const how of ['foot', 'rider'] as const) for (const id of ids) expect(travel(from, id, how, 5 * MONTH, s), `${how} ${id}`).not.toBeNull();
});
