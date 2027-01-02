import { expect, it } from 'vitest';
import type { Fact, PersonId, PlaceId, PowerId } from '@holds/contracts';
import { leagues, shareOf, under } from '../../src/league/pacts.ts';
import { headOf } from './country.ts';
import { Country } from './play.ts';

const GREY: PowerId = 'w:grey-stairs', OXWAIT: PowerId = 'w:oxwait', WELL: PowerId = 'w:white-well', FERRY: PowerId = 'w:low-ferry';
const well = headOf('white-well'), sarn = headOf('sarn-ford'), grey = headOf('grey-stairs'), ferry = headOf('low-ferry');
const offers = (w: Country, by: PersonId): Fact[] => w.made('asked').filter((f) => f.act!.verb === 'offer' && f.by === by);
const sent = (w: Country, who: PersonId, at: PlaceId): PersonId[] => w.inside((c) => under(c, who, at));
const commands = (list: Fact[]): PersonId[] => [...new Set(list.map((f) => f.act!.say!.means.people[0]!))];

it('begins with letters to those who live beside the same enemy, and each is offered something else', () => {
  const w = new Country(() => 'stalls');
  w.calls(WELL, GREY, { at: 'l:red-ford' }).days(6);
  const asked = offers(w, well);
  expect(asked.length).toBeGreaterThanOrEqual(2);
  expect(asked.map((f) => f.who[0])).toContain(sarn);
  expect(asked.map((f) => f.who[0])).not.toContain(grey);
  const shares = asked.flatMap((f) => f.act!.give.filter((g) => g.that === 'gets').map((g) => g.what));
  expect(new Set(shares).size).toBe(shares.length);
  expect(shares).not.toContain('l:red-ford');
  expect(w.rows('league.made')).toEqual([]);
});

it('whoever wants no place asks for help against somebody, and gives their own', () => {
  const list = offers(new Country(() => 'stalls').calls(FERRY, OXWAIT).days(6), ferry);
  expect(list.length).toBeGreaterThanOrEqual(2);
  for (const f of list) {
    expect(f.act).toMatchObject({ about: OXWAIT, say: { aim: 'guard' } });
    expect(f.act!.give).toEqual([{ that: 'stays', who: ferry, what: f.act!.want[0]!.who.replace('p:head-', 'w:').replace('p:', 'w:') }]);
    expect(f.act!.want).toEqual([{ that: 'stays', who: f.who[0], what: FERRY }]);
  }
});

it('a much stronger ally is offered the command, and otherwise whoever calls commands', () => {
  expect(commands(offers(new Country(() => 'stalls').calls(WELL, GREY).days(6), well))).toEqual([headOf('oxwait')]);
  expect(commands(offers(new Country(() => 'stalls').calls(OXWAIT, GREY).days(12), headOf('oxwait')))).toEqual([headOf('oxwait')]);
});

it('nobody is offered the command who lives too far from the prize to go there', () => {
  // Oxwait has more than twice the men of White Well. Red Ford lies eleven days from their gate, and Hollow Way is next to it.
  expect(commands(offers(new Country(() => 'stalls').calls(WELL, GREY, { at: 'l:red-ford' }).days(6), well))).toEqual([well]);
  expect(commands(offers(new Country(() => 'stalls').calls(WELL, 'w:hollow-way', { at: 'l:hollow-way' }).days(6), well))).toEqual([headOf('oxwait')]);
});

it('whoever commands sends for everybody who sits in it, and only against what it was made for', () => {
  const w = new Country((who) => (who === sarn || who === headOf('cold-kitchen') ? 'usual' : 'refuses')).calls(WELL, GREY, { at: 'l:red-ford' }).days(20), [l] = leagues(w);
  expect(l!.members.map((m) => m.with).sort()).toEqual([headOf('cold-kitchen'), sarn]);
  expect(sent(w, well, 'l:red-ford')).toEqual([headOf('cold-kitchen'), sarn]);
  expect(sent(w, well, shareOf(l!.members[0]!)!)).toEqual([headOf('cold-kitchen'), sarn]);
  expect(sent(w, well, 'l:grey-stairs')).toEqual([]);
  expect(sent(w, sarn, 'l:red-ford')).toEqual([]);
  w.s.slices.war.taken[sarn] = { by: GREY, since: w.now };
  expect(sent(w, well, 'l:red-ford')).toEqual([headOf('cold-kitchen')]);
});

it('nobody calls a second league against somebody after the first came to nothing, until they are struck', () => {
  const w = new Country((who) => (who === sarn ? 'usual' : 'stalls')).calls(WELL, GREY, { at: 'l:red-ford' }).days(110);
  expect(w.rows('league.ended').map((x) => x.is.how)).toEqual(['idle']);
  const before = offers(w, well).length, again = (): number => offers(w.calls(WELL, GREY, { at: 'l:red-ford' }).days(6), well).length;
  w.days(60);
  expect(again()).toBe(before);
  // Against somebody else it is another matter.
  expect(offers(w.calls(WELL, OXWAIT).days(6), well).length).toBeGreaterThan(before);
  const raid: Fact = { id: 'f:raid', kind: 'raid.done', at: w.now, where: 'l:five-elms', by: grey, who: [], act: null, charges: [], cause: [], seenBy: [well], data: { of: GREY, took: {} } }, then = offers(w, well).length;
  w.s.facts[raid.id] = raid;
  (w.s.about['l:five-elms'] ??= []).push(raid.id);
  expect(again()).toBeGreaterThan(then);
});

it('nobody writes twice to somebody who has already said yes', () => {
  const w = new Country((who) => (who === sarn ? 'usual' : 'stalls')).calls(WELL, GREY).days(12), before = offers(w, well).length;
  expect(offers(w, well).filter((f) => f.who.includes(sarn))).toHaveLength(1);
  w.calls(WELL, GREY).days(6);
  expect(offers(w, well).length).toBeGreaterThan(before);
  expect(offers(w, well).filter((f) => f.who.includes(sarn))).toHaveLength(1);
});

it('a second call fills the league up and promises nothing twice', () => {
  const late = new Set<PersonId>([sarn]);
  const w = new Country((who) => (late.has(who) ? 'usual' : 'refuses')).calls(WELL, GREY, { at: 'l:red-ford' }).days(20);
  for (const x of ['oxwait', 'cold-kitchen', 'low-ferry', 'far-gate', 'hollow-way']) late.add(headOf(x));
  w.calls(WELL, GREY).days(20).calls(WELL, GREY).days(20);
  const [l] = leagues(w), shares = l!.members.flatMap((m) => shareOf(m) ?? []);
  expect(l!.members.length).toBeGreaterThan(1);
  expect(l!.members.length).toBeLessThanOrEqual(4);
  expect(new Set(shares).size).toBe(shares.length);
  expect(new Set(l!.members.map((m) => m.act.say!.about))).toEqual(new Set(['l:red-ford']));
});

it('nobody asks somebody who raided them this year, and nobody calls against a friend', () => {
  const w = new Country(() => 'stalls'), raid: Fact = { id: 'f:raid', kind: 'raid.done', at: w.now, where: 'l:five-elms', by: 'p:holder-last-light', who: [], act: null, charges: [], cause: [], seenBy: [well], data: { of: 'w:sarn-ford', took: {} } };
  w.s.facts[raid.id] = raid;
  (w.s.about['l:five-elms'] ??= []).push(raid.id);
  expect(offers(w.calls(WELL, GREY).days(6), well).flatMap((f) => f.who)).not.toContain(sarn);
  const friends = new Country((who) => (who === sarn ? 'usual' : 'refuses')).calls(WELL, GREY).days(15).calls(WELL, 'w:sarn-ford').days(6);
  expect(offers(friends, well).filter((f) => f.act!.about === 'w:sarn-ford')).toEqual([]);
});
