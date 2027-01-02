import { expect, it } from 'vitest';
import type { Fact, FactId, FactKind, PowerId } from '@holds/contracts';
import type { C } from '../../src/half.ts';
import { leagues, shareOf } from '../../src/league/pacts.ts';
import { menOf, rated, threats, type Threat } from '../../src/league/threat.ts';
import { DAY } from '../play.ts';
import { headOf, turns } from './country.ts';
import { Country } from './play.ts';

const GREY: PowerId = 'w:grey-stairs', WELL: PowerId = 'w:white-well', HOLLOW: PowerId = 'w:hollow-way', OXWAIT: PowerId = 'w:oxwait', well = headOf('white-well'), hollow = headOf('hollow-way'), sarn = headOf('sarn-ford');

const fears = (w: Country, who: PowerId): Threat[] => w.inside((c) => rated(c, c.mine.powers[who]!, c.view(c.mine.powers[who]!.head!)));
const size = (list: Threat[], of: PowerId): Threat => list.find((t) => t.of === of)!;
/** Something that happened, known to these people. */
function happened<K extends FactKind>(w: Country, kind: K, more: Partial<Fact>, ...know: Fact['seenBy']): FactId {
  const id: FactId = `f:test-${Object.keys(w.s.facts).length}`, f = { id, kind, at: w.now - DAY, where: null, by: null, who: [], act: null, charges: [], cause: [], seenBy: know, data: null, ...more } as Fact;
  w.s.facts[id] = f;
  for (const ref of [f.by, ...f.who, f.where, ...Object.values(f.data ?? {})]) if (typeof ref === 'string' && ref.includes(':')) (w.s.about[ref as 'p:x'] ??= []).push(id);
  return id;
}

it('nobody is feared for their size alone', () => {
  const w = new Country(), list = fears(w, WELL);
  expect(list[0]).toMatchObject({ of: GREY, parts: [2, 0, 0, 0] });
  expect(list.every((t) => t.size < 8)).toBe(true);
  expect(size(list, OXWAIT).parts[0]).toBe(0);
});

it('a ruler who unseats others and breaks words is, and the reasons are facts they know of', () => {
  const w = new Country();
  w.soon(turns(w.now + DAY, 'l:hollow-way', OXWAIT)).days(12);
  const lie = happened(w, 'vow.broken', { by: headOf('oxwait'), data: { vow: 'v:1' } }, hollow, headOf('low-ferry'));
  const ferry = fears(w, 'w:low-ferry'), of = size(ferry, OXWAIT);
  expect(of.parts).toEqual([3, 2, 1, 0]);
  expect(of.rests).toContain(lie);
  expect(of.rests.map((id) => w.fact(id).kind)).toContain('place.left');
  // Far away nobody has heard of the lie, and their men are no danger there.
  expect(size(fears(w, WELL), OXWAIT).parts[2]).toBe(0);
});

it('a false report makes a false enemy, and the one who did it is not suspected', () => {
  const w = new Country();
  w.soon(turns(w.now + DAY, 'l:ash-hill', OXWAIT)).days(1);
  const lost = w.made('place.left')[0]!;
  lost.seenBy = [];
  w.s.slices.court.heard[well] = [{ fact: lost.id, as: { from: WELL, to: GREY }, from: null, at: w.now, how: 'told' }];
  const list = fears(w, WELL);
  expect(size(list, GREY).parts[1]).toBe(1);
  expect(size(list, GREY).rests).toEqual([lost.id]);
  expect(size(list, OXWAIT).parts[1]).toBe(0);
  // Whoever has heard nothing suspects nobody.
  expect(size(fears(w, HOLLOW), GREY).parts[1]).toBe(0);
});

it('whoever drove out a ruler is remembered for it, whoever has the place today, and nobody is feared for taking what they were promised', () => {
  const w = new Country();
  w.soon(turns(w.now + DAY, 'l:hollow-way', OXWAIT)).days(2);
  expect(size(fears(w, 'w:low-ferry'), 'w:cold-kitchen').parts[1]).toBe(0);
  const given = new Country((who) => (who === sarn ? 'usual' : 'refuses')).calls(WELL, GREY, { at: 'l:red-ford' }).days(20), share = shareOf(leagues(given)[0]!.members[0]!)!;
  given.soon(turns(given.now + 1, share, WELL)).days(1).soon(turns(given.now + 1, share, 'w:sarn-ford')).days(1);
  expect(size(fears(given, WELL), 'w:sarn-ford')).toMatchObject({ rests: [] });
});

it('a muster adds nobody, and a league is no danger to those who sit in it', () => {
  const w = new Country((who) => (who === sarn || who === headOf('oxwait') ? 'usual' : 'refuses')), men = (of: PowerId): number => w.inside((c) => menOf(c, of, c.view(well), () => true)), before = men('w:sarn-ford');
  w.s.slices.war.bands['b:test'] = { id: 'b:test', of: 'w:sarn-ford', captain: 'p:holder-last-light', from: 'l:last-light', men: 80, mounted: false, at: 'l:last-light', homeBy: null, food: 0, unpaid: 0 };
  expect(men('w:sarn-ford')).toBe(before);
  delete w.s.slices.war.bands['b:test'];
  w.calls(WELL, GREY).days(30);
  expect(w.rows('league.made')[0]!.f.who).toHaveLength(2);
  expect(size(fears(w, 'w:sarn-ford'), OXWAIT).parts[3]).toBe(0);
  expect(size(fears(w, GREY), OXWAIT).parts[3]).toBe(2);
});

it('a threat begins at eight, and is counted twice where they listen most', () => {
  const w = new Country();
  const grey = headOf('grey-stairs');
  for (let i = 0; i < 3; i++) happened(w, 'vow.broken', { by: grey, data: { vow: `v:${i}` } }, well);
  expect(fears(w, WELL)[0]).toMatchObject({ of: GREY, parts: [2, 0, 3, 0], size: 5 });
  const hears = (fn: string): C => ({ ask: { mind: { manner: () => ({ fn }) }, court: { knows: () => null }, land: { travel: () => ({ minutes: DAY, via: [] }) } }, s: w.s }) as unknown as C;
  const list = (fn: string): Threat[] => threats(hears(fn), w.s.slices.rivals.powers[WELL]!, w.view(well));
  expect(list('L')).toMatchObject([{ of: GREY, size: 8 }]);
  expect(list('T')).toEqual([]);
});

it('whoever takes towns by storm frightens the neighbours, and not only those they were taken from', () => {
  const w = new Country(), fear = (): number => size(fears(w, 'w:low-ferry'), OXWAIT).parts[1];
  expect(fear()).toBe(0);
  // Whoever comes over by themselves frightens nobody.
  w.soon(turns(w.now + DAY, 'l:goose-green', OXWAIT)).days(130);
  expect(fear()).toBe(0);
  const gate = happened(w, 'gate.opened', { where: 'l:cold-kitchen' }, headOf('low-ferry'));
  w.soon(turns(w.now + DAY, 'l:goose-green', null)).days(2).soon(turns(w.now + DAY, 'l:goose-green', OXWAIT, [gate])).days(130);
  expect(fear()).toBe(1);
});
