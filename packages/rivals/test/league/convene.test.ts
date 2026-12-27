import { expect, it } from 'vitest';
import type { Fact, PersonId, PowerId } from '@holds/contracts';
import { headOf } from './country.ts';
import { Country } from './play.ts';

const GREY: PowerId = 'w:grey-stairs', OXWAIT: PowerId = 'w:oxwait', WELL: PowerId = 'w:white-well', FERRY: PowerId = 'w:low-ferry';
const well = headOf('white-well'), sarn = headOf('sarn-ford'), grey = headOf('grey-stairs'), ferry = headOf('low-ferry');
const offers = (w: Country, by: PersonId): Fact[] => w.made('asked').filter((f) => f.act!.verb === 'offer' && f.by === by);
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
  expect(commands(offers(new Country(() => 'stalls').calls(FERRY, OXWAIT).days(6), ferry))).toEqual([ferry]);
});

it('nobody writes twice to somebody who has already said yes', () => {
  const w = new Country((who) => (who === sarn ? 'usual' : 'stalls')).calls(WELL, GREY).days(12), before = offers(w, well).length;
  expect(offers(w, well).filter((f) => f.who.includes(sarn))).toHaveLength(1);
  w.calls(WELL, GREY).days(6);
  expect(offers(w, well).length).toBeGreaterThan(before);
  expect(offers(w, well).filter((f) => f.who.includes(sarn))).toHaveLength(1);
});
